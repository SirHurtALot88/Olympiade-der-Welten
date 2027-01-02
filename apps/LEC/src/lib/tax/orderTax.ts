import { berlinTag } from "../zeit";
import { istPrivateBestellung } from "../sonstiges/privat";
import type { PrismaClient } from "@prisma/client";
import type { BillbeeClient } from "../billbee/client";
import { steuerartFuer, teileZu, VAT_MODE_DIFF, VAT_MODE_REGEL, type Zuteilung } from "./lots";
import { loadStichtagStand, loadUstGekauft } from "./lotsDb";
import { REGELBESTEUERUNG_AB } from "./regime";
import { erstattungInfo, istVoll } from "../orders/erstattung";

/**
 * Steuerart je Bestellung ab 01.01.2027 (Konzept DIFFERENZBESTEUERUNG_KONZEPT_08_12.md, Abschnitt 4): LEC teilt jede neue Bestellung
 * den Losen zu (zuerst Topf 19) und setzt in Billbee den Steuermodus der Bestellung: nur §-25a-Stücke → Differenzbesteuerung (4),
 * sonst Regelbesteuerung (0). B1 (08.12.2026) hat gezeigt, dass Billbee `VatMode` per PATCH ändern lässt.
 * Chris erstellt die Rechnungen von Hand einmal am Tag; die Kontrollliste zeigt vorher, was gesetzt, offen oder abweichend ist.
 *
 * Status: "offen" (noch nicht geschrieben), "gesetzt", "abweichend" (Billbee meldet einen anderen Modus), "fehler" (Schreiben gescheitert),
 * "ausland" (alte Einträge vom 01.01.2027; Drittland läuft seither wie Inland), "storniert" (Lose zurückgebucht).
 */

const AUTO_KEY = "steuer.vatmode.auto";
/** Schlagwörter am Billbee-Auftrag: Steuerart geprüft und gesetzt / bitte vor der Rechnung prüfen. */
export const TAG_OK = "Steuer-OK";
export const TAG_PRUEFEN = "Steuer-prüfen";
const berlinDay = berlinTag;
/** 01.01.2027, 0 Uhr Berliner Zeit. */
export const STEUERART_AB = new Date("2026-12-31T23:00:00.000Z");

export interface OrderTaxRun {
  skipped?: string;
  zugeteilt: number;
  gesetzt: number;
  fehler: number;
  storniert: number;
}

/** Schreibt LEC den Steuermodus selbst nach Billbee? Vorgabe ja; Notschalter in der Kontrollliste. */
export async function vatModeAuto(prisma: PrismaClient): Promise<boolean> {
  const row = await prisma.appSetting.findUnique({ where: { key: AUTO_KEY } });
  return row?.value !== "aus";
}

export async function setVatModeAuto(prisma: PrismaClient, on: boolean): Promise<void> {
  const value = on ? "an" : "aus";
  await prisma.appSetting.upsert({ where: { key: AUTO_KEY }, create: { key: AUTO_KEY, value }, update: { value } });
}

type Json = Record<string, unknown>;
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Neue Bestellungen ab 01.01.2027 den Losen zuteilen (einmal je Bestellung); stornierte zurückbuchen. */
async function zuteilen(prisma: PrismaClient): Promise<{ zugeteilt: number; storniert: number }> {
  const known = new Set((await prisma.orderTax.findMany({ select: { ref: true } })).map((o) => o.ref));
  const orders = await prisma.shopOrder.findMany({
    // Nur Bestellungen, die Billbee schon geliefert hat (mit Billbee-ID): eine vorläufig direkt aus eBay geholte Bestellung wartet, bis
    // Billbee sie mit seinen Positionen bestätigt, sonst würden die Lose nach der vorläufigen Fassung zugeteilt.
    where: { placedAt: { gte: STEUERART_AB }, billbeeId: { not: null } },
    orderBy: { placedAt: "asc" },
    select: { ref: true, billbeeId: true, placedAt: true, country: true, items: { select: { articleId: true, qty: true, title: true, article: { select: { isCard: true } } } } },
  });
  let zugeteilt = 0;
  for (const o of orders) {
    if (known.has(o.ref)) continue;
    // Privatverkäufe (Chris, 23.12.2026): keine Rechnung, kein Los, nicht in die Steuer.
    if (istPrivateBestellung(o.items.map((i) => ({ title: i.title, articleIsCard: i.article?.isCard ?? null })))) continue;
    // Unbestätigte Zugänge je Artikel (Nachkauf ohne erkennbare Lieferung) und ausdrücklich-19-%-Artikel vorab lesen, nicht innerhalb der Transaktion.
    const idsVorab = [...new Set(o.items.map((i) => i.articleId).filter((a): a is string => !!a))];
    const unbestaetigt = new Map<string, { qty: number; ek: number }>();
    for (const u of await prisma.purchase.findMany({ where: { articleId: { in: idsVorab }, status: "unbestaetigt", qty: { gt: 0 } }, orderBy: { date: "asc" }, select: { articleId: true, qty: true, unitEk: true } })) {
      const e = unbestaetigt.get(u.articleId);
      if (e) e.qty += u.qty;
      else unbestaetigt.set(u.articleId, { qty: u.qty, ek: u.unitEk });
    }
    const ust19 = unbestaetigt.size > 0 ? await loadUstGekauft(prisma) : new Set<string>();
    await prisma.$transaction(async (tx) => {
      const ids = [...new Set(o.items.map((i) => i.articleId).filter((a): a is string => !!a))];
      const lots = await tx.stockLot.findMany({ where: { articleId: { in: ids }, rest: { gt: 0 } } });
      const all: (Zuteilung & { articleId: string | null })[] = [];
      for (const it of o.items) {
        if (!it.articleId) {
          // Position ohne Artikel in LEC: kein Los, gilt als 19 % (lieber zu viel Steuer).
          all.push({ articleId: null, lotId: null, topf: "19", qty: Math.round(it.qty), ek: null });
          continue;
        }
        const mine = lots.filter((l) => l.articleId === it.articleId);
        const { zuteilung, rest } = teileZu(mine, it.qty);
        // Reichen die Lose nicht, aber es gibt einen unbestätigten Zugang mit EK (Nachkauf ohne erkennbare Lieferung), gilt das Stück nach der
        // gewohnten Regel als § 25a (Chris' Standard), außer der Artikel ist ausdrücklich 19 %. Nie still auf 19 % (Steuer und Steuerart in Billbee).
        const offenEintrag = zuteilung.find((z) => z.lotId === null);
        const pend = offenEintrag ? unbestaetigt.get(it.articleId) : undefined;
        if (offenEintrag && pend && pend.qty > 0 && pend.ek > 0 && !ust19.has(it.articleId)) {
          const take = Math.min(offenEintrag.qty, pend.qty);
          pend.qty -= take;
          offenEintrag.qty -= take;
          zuteilung.push({ lotId: null, topf: "25a", qty: take, ek: pend.ek });
          if (offenEintrag.qty <= 0) zuteilung.splice(zuteilung.indexOf(offenEintrag), 1);
        }
        // Eine Position mit Stücken aus beiden Töpfen (Chris 01.01.2027): Billbee gibt der Position nur einen Satz. Sobald ein 19er Stück dabei ist,
        // läuft die ganze Position mit 19 % (Regelbesteuerung nach § 25a Abs. 8, „zu viel gezahlt, nie zu wenig“); die Lose werden trotzdem je Stück abgebucht.
        if (zuteilung.some((z) => z.topf === "19")) for (const z of zuteilung) z.topf = "19";
        for (const l of mine) l.rest = rest.get(l.id) ?? l.rest;
        all.push(...zuteilung.map((z) => ({ ...z, articleId: it.articleId })));
      }
      for (const z of all) if (z.lotId) await tx.stockLot.update({ where: { id: z.lotId }, data: { rest: { decrement: z.qty } } });
      // Drittland (Chris 31.12.2026 und 01.01.2027): kein Ausfuhrnachweis, also steuerpflichtig wie im Inland. Reine § 25a-Ware bekommt die
      // Differenzbesteuerung, alles andere die Regelbesteuerung mit 19 %. LEC prüft solche Bestellungen wie alle anderen (Status „ausland“ gibt es nicht mehr).
      const expected = steuerartFuer(all);
      await tx.orderTax.create({
        data: { ref: o.ref, billbeeId: o.billbeeId, placedAt: o.placedAt, expected, status: "offen", lots: JSON.stringify(all) },
      });
    });
    zugeteilt++;
  }
  // Storniert: die Bestellung ist aus LEC verschwunden (persistShopOrders entfernt stornierte), die Lose bekommen ihre Stücke zurück.
  // Lebend zählt jede Bestellung in LEC, auch eine für die Rechnung zurückgeholte erstattete (ohne Billbee-ID).
  const live = new Set((await prisma.shopOrder.findMany({ where: { placedAt: { gte: STEUERART_AB } }, select: { ref: true } })).map((o) => o.ref));
  const gone = await prisma.orderTax.findMany({ where: { status: { not: "storniert" }, placedAt: { gte: STEUERART_AB } }, select: { ref: true, lots: true } });
  let storniert = 0;
  for (const g of gone) {
    if (live.has(g.ref)) continue;
    const lots = JSON.parse(g.lots) as Zuteilung[];
    await prisma.$transaction(async (tx) => {
      for (const z of lots) if (z.lotId) await tx.stockLot.updateMany({ where: { id: z.lotId }, data: { rest: { increment: z.qty } } });
      await tx.orderTax.update({ where: { ref: g.ref }, data: { status: "storniert", detail: "Bestellung storniert, Stücke zurück in die Töpfe" } });
    });
    storniert++;
  }
  storniert += await erstattungenAbgleichen(prisma, live);
  return { zugeteilt, storniert };
}

/**
 * Erstattungen (29.12.2026): voll erstattet und „Karte wieder da“ → die Stücke gehen in ihre Töpfe zurück (wie ein Storno). „Karte weg“ →
 * die Stücke bleiben abgebucht; wurden sie schon zurückgebucht (Bestellung war in Billbee storniert und verschwunden), werden sie wieder abgebucht.
 * Teilerstattungen ändern die Lose nicht (die Karten bleiben beim Käufer).
 */
async function erstattungenAbgleichen(prisma: PrismaClient, live: Set<string>): Promise<number> {
  const rows = await prisma.erstattung.findMany({ where: { erstattetAm: { gte: STEUERART_AB } } });
  if (rows.length === 0) return 0;
  const taxes = new Map((await prisma.orderTax.findMany({ where: { ref: { in: rows.map((r) => r.ref) } } })).map((t) => [t.ref, t]));
  let n = 0;
  for (const r of rows) {
    const t = taxes.get(r.ref);
    if (!t || !live.has(r.ref)) continue;
    const info = erstattungInfo(r);
    if (!istVoll(info)) continue;
    const lots = JSON.parse(t.lots) as Zuteilung[];
    if (info.grund === "zurueck" && t.status !== "storniert") {
      await prisma.$transaction(async (tx) => {
        for (const z of lots) if (z.lotId) await tx.stockLot.updateMany({ where: { id: z.lotId }, data: { rest: { increment: z.qty } } });
        await tx.orderTax.update({ where: { ref: r.ref }, data: { status: "storniert", detail: "Erstattet, Karte wieder da: Stücke zurück in die Töpfe" } });
      });
      n++;
    } else if (info.grund === "weg" && t.status === "storniert") {
      await prisma.$transaction(async (tx) => {
        for (const z of lots) if (z.lotId) await tx.stockLot.updateMany({ where: { id: z.lotId }, data: { rest: { decrement: z.qty } } });
        await tx.orderTax.update({ where: { ref: r.ref }, data: { status: "erstattet", detail: "Erstattet, Karte weg: Stücke bleiben abgebucht" } });
      });
      n++;
    } else if (info.grund === "weg" && t.status !== "erstattet" && t.status !== "storniert" && t.status !== "ausland") {
      await prisma.orderTax.update({ where: { ref: r.ref }, data: { status: "erstattet", detail: "Erstattet, Karte weg: Stücke bleiben abgebucht" } });
    }
  }
  return n;
}

/**
 * Satz je Position (Chris 01.01.2027: Display 19 %, private 0 %, eine Rechnung): Die Billbee-API kann den Satz der Positionen nicht setzen,
 * nur lesen. Die Antwort auf das PATCH enthält die Positionen; hier zählen die Stücke mit Steuerindex 1 (voll) und vergleichen mit den
 * Stücken aus Topf 19. Null = nicht prüfbar (keine Positionen in der Antwort), sonst Text bei Abweichung oder "" bei Übereinstimmung.
 */
export function pruefeSatzJePosition(lots: readonly Zuteilung[], orderItems: unknown): string | null {
  if (!Array.isArray(orderItems) || orderItems.length === 0) return null;
  const erwartet19 = lots.filter((z) => z.topf === "19").reduce((s, z) => s + z.qty, 0);
  let tatsaechlich19 = 0;
  let gesamt = 0;
  for (const it of orderItems as Json[]) {
    const q = typeof it.Quantity === "number" ? it.Quantity : Number(it.Quantity ?? 1) || 1;
    const idx = typeof it.TaxIndex === "number" ? it.TaxIndex : Number(it.TaxIndex ?? NaN);
    if (Number.isNaN(idx)) return null;
    gesamt += q;
    if (idx === 1) tatsaechlich19 += q;
  }
  if (tatsaechlich19 === erwartet19) return "";
  return `Satz je Position: Billbee hat ${tatsaechlich19} von ${gesamt} Stück mit 19 %, laut Töpfen sollten es ${erwartet19} sein (Artikel-Satz in Billbee prüfen, Karte „Satz in Billbee umstellen“)`;
}

/** Offene Bestellungen in Billbee auf den erwarteten Steuermodus setzen und das Ergebnis aus der Antwort prüfen. */
async function schreiben(prisma: PrismaClient, client: BillbeeClient): Promise<{ gesetzt: number; fehler: number }> {
  // Alte „ausland“-Einträge (bis 01.01.2027): Drittland läuft seither wie Inland, also neu prüfen und schreiben (Chris 01.01.2027).
  await prisma.orderTax.updateMany({ where: { status: "ausland" }, data: { status: "offen" } });
  const open = await prisma.orderTax.findMany({ where: { status: { in: ["offen", "fehler"] } }, orderBy: { placedAt: "asc" }, take: 100 });
  // Die Billbee-Nummer der Bestellung kann sich nach der Zuteilung ändern (gerundete Nummern wurden korrigiert): immer die aktuelle aus der Bestellung nehmen.
  const frisch = new Map((await prisma.shopOrder.findMany({ where: { ref: { in: open.map((o) => o.ref) } }, select: { ref: true, billbeeId: true } })).map((r) => [r.ref, r.billbeeId]));
  for (const o of open) {
    const neu = frisch.get(o.ref);
    if (neu && neu !== o.billbeeId) {
      await prisma.orderTax.update({ where: { ref: o.ref }, data: { billbeeId: neu } });
      o.billbeeId = neu;
    }
  }
  let gesetzt = 0;
  let fehler = 0;
  for (const o of open) {
    if (!o.billbeeId) {
      await prisma.orderTax.update({ where: { ref: o.ref }, data: { status: "fehler", detail: "Billbee-ID der Bestellung fehlt (kommt mit dem nächsten Abruf)" } });
      fehler++;
      continue;
    }
    try {
      // Sicherung (01.01.2027): Billbee-IDs haben 17 Stellen und können als Zahl gerundet worden sein. Vor dem Schreiben muss der Auftrag mit dieser ID
      // dieselbe Bestellnummer tragen wie unsere Bestellung, sonst würde die Steuerart an einem fremden Auftrag geändert.
      const vorher = (await client.get<Json>(`/orders/${encodeURIComponent(o.billbeeId)}`)) as Json;
      const vorherData = (vorher?.Data ?? vorher ?? {}) as Json;
      const nummer = vorherData.OrderNumber != null ? String(vorherData.OrderNumber) : null;
      if (nummer !== o.ref) {
        await prisma.orderTax.update({ where: { ref: o.ref }, data: { status: "fehler", detail: `Billbee-ID ${o.billbeeId} gehört zur Bestellung ${nummer ?? "?"}, nicht zu ${o.ref}: nichts geschrieben` } });
        fehler++;
        continue;
      }
      const res = await client.send<Json>("PATCH", `/orders/${encodeURIComponent(o.billbeeId)}`, { VatMode: o.expected });
      const data = (res?.Data ?? res ?? {}) as Json;
      const got = typeof data.VatMode === "number" ? data.VatMode : data.VatMode != null ? Number(data.VatMode) : null;
      const okMode = got === null || got === o.expected;
      const satz = okMode ? pruefeSatzJePosition(JSON.parse(o.lots) as Zuteilung[], data.OrderItems) : "";
      const ok = okMode && !satz;
      await prisma.orderTax.update({
        where: { ref: o.ref },
        data: { vatModeSet: got ?? o.expected, status: ok ? "gesetzt" : "abweichend", detail: ok ? null : okMode ? satz : `Billbee meldet Steuermodus ${got}` },
      });
      // Zeichen direkt in Billbee (Chris 01.01.2027): Schlagwort am Auftrag, damit man vor der Rechnung sieht, ob die Steuerart geprüft ist.
      await client.send("POST", `/orders/${encodeURIComponent(o.billbeeId)}/tags`, { Tags: [ok ? TAG_OK : TAG_PRUEFEN] }).catch(() => undefined);
      if (ok) gesetzt++;
      else fehler++;
    } catch (e) {
      await prisma.orderTax.update({ where: { ref: o.ref }, data: { status: "fehler", detail: msg(e).slice(0, 300) } });
      fehler++;
    }
  }
  return { gesetzt, fehler };
}

/**
 * Ein Lauf: zuteilen, dann (wenn der Notschalter nicht aus ist und Billbee eingerichtet) schreiben. Vor dem 01.01.2027 und vor dem
 * Festschreiben des Stichtags passiert nichts.
 */
export async function runOrderTax(prisma: PrismaClient, client: BillbeeClient | null, now: Date = new Date()): Promise<OrderTaxRun> {
  const empty = { zugeteilt: 0, gesetzt: 0, fehler: 0, storniert: 0 };
  if (berlinDay(now) < REGELBESTEUERUNG_AB) return { ...empty, skipped: "vor dem 01.01.2027" };
  if (!(await loadStichtagStand(prisma))) return { ...empty, skipped: "Stichtag noch nicht festgeschrieben" };
  const z = await zuteilen(prisma);
  if (!client) return { ...empty, ...z, skipped: "Billbee nicht eingerichtet" };
  if (!(await vatModeAuto(prisma))) return { ...empty, ...z, skipped: "Notschalter: LEC schreibt den Steuermodus nicht" };
  const w = await schreiben(prisma, client);
  return { ...z, ...w };
}

export interface KontrollZeile {
  ref: string;
  placedAt: string;
  expected: number;
  vatModeSet: number | null;
  status: string;
  detail: string | null;
  stueck19: number;
  stueck25a: number;
}

/**
 * Bestellungen, die LEC schon von eBay kennt, Billbee aber noch nicht geliefert hat (Chris 01.01.2027): Billbee holt sie erst nach einigen Minuten,
 * LEC setzt die Steuerart erst danach. In der Zwischenzeit darf keine Rechnung entstehen; die Kontrollliste zeigt sie als „wartet“.
 */
export async function wartendeBestellungen(prisma: PrismaClient): Promise<{ ref: string; placedAt: Date }[]> {
  const rows = await prisma.shopOrder.findMany({
    where: { placedAt: { gte: STEUERART_AB }, billbeeId: null },
    select: { ref: true, placedAt: true, items: { select: { title: true, article: { select: { isCard: true } } } } },
    orderBy: { placedAt: "desc" },
  });
  if (rows.length === 0) return [];
  const known = new Set((await prisma.orderTax.findMany({ where: { ref: { in: rows.map((r) => r.ref) } }, select: { ref: true } })).map((o) => o.ref));
  return rows.filter((r) => !known.has(r.ref) && !istPrivateBestellung(r.items.map((i) => ({ title: i.title, articleIsCard: i.article?.isCard ?? null })))).map((r) => ({ ref: r.ref, placedAt: r.placedAt }));
}

/** Kontrollliste vor dem Rechnungslauf: Bestellungen der letzten `days` Tage mit Status, ohne stornierte; wartende (Billbee fehlt noch) zuerst. */
export async function loadKontrollliste(prisma: PrismaClient, now: Date = new Date(), days = 14): Promise<KontrollZeile[]> {
  const rows = await prisma.orderTax.findMany({ where: { placedAt: { gte: new Date(now.getTime() - days * 86_400_000) }, status: { not: "storniert" } }, orderBy: { placedAt: "desc" } });
  const wartend: KontrollZeile[] = (await wartendeBestellungen(prisma)).map((w) => ({
    ref: w.ref,
    placedAt: w.placedAt.toISOString(),
    expected: VAT_MODE_REGEL,
    vatModeSet: null,
    status: "wartet",
    detail: "Billbee hat die Bestellung noch nicht geliefert: noch keine Rechnung erstellen",
    stueck19: 0,
    stueck25a: 0,
  }));
  const zeilen = rows.map((r) => {
    const lots = JSON.parse(r.lots) as Zuteilung[];
    const sum = (t: string) => lots.filter((z) => z.topf === t).reduce((s, z) => s + z.qty, 0);
    return { ref: r.ref, placedAt: r.placedAt.toISOString(), expected: r.expected, vatModeSet: r.vatModeSet, status: r.status, detail: r.detail, stueck19: sum("19"), stueck25a: sum("25a") };
  });
  return [...wartend, ...zeilen];
}

/** Kurzstand für den Morgenbericht: Bestellungen, deren Steuerart noch nicht sicher in Billbee steht (wartende zählen als offen). */
export async function loadSteuerartStand(prisma: PrismaClient): Promise<{ offen: number; fehler: number; abweichend: number }> {
  const [rows, wartend] = await Promise.all([
    prisma.orderTax.groupBy({ by: ["status"], where: { status: { in: ["offen", "fehler", "abweichend"] } }, _count: { _all: true } }),
    wartendeBestellungen(prisma),
  ]);
  const n = (s: string) => rows.find((r) => r.status === s)?._count._all ?? 0;
  return { offen: n("offen") + wartend.length, fehler: n("fehler"), abweichend: n("abweichend") };
}

export { VAT_MODE_DIFF, VAT_MODE_REGEL };
