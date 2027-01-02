import type { PrismaClient } from "@prisma/client";
import { dayKey, startOfBerlinDay } from "../orders/days";
import { aufzeichnungCsv, baueAufzeichnung, csvZeilen, type AufzeichnungBestellung, type AufzeichnungSumme, type AufzeichnungZeile } from "./aufzeichnung25a";
import { STICHTAG_GRUND, type StichtagGrund, type Zuteilung } from "./lots";
import { loadStichtagPlan, loadStichtagStand, STICHTAG_LISTE_KEY } from "./lotsDb";
import { quarterKey, quarterLabel, quarterRange, type QuarterId } from "./quarter";
import { steuerTag } from "./load";

/**
 * Datenbank-Seite der Dateien für Prüfer und Lexoffice (Review 13.12.2026, Punkt 4.1): § 25a-Aufzeichnung der Verkäufe je Quartal,
 * Wareneingänge je Quartal mit Topf, und die Stichtagsliste 31.12.2026 (eingefroren beim Festschreiben).
 */

export interface StichtagListenZeile {
  id: string;
  name: string;
  topf: "19" | "25a";
  grund: StichtagGrund;
  stueck: number;
  ek: number | null;
}

/** Verkäufe eines Quartals mit Topf-Zuteilung (nur Bestellungen ab 01.01.2027, die LEC den Losen zugeteilt hat; ohne stornierte). */
export async function loadAufzeichnung(prisma: PrismaClient, id: QuarterId): Promise<{ zeilen: AufzeichnungZeile[]; summe: AufzeichnungSumme; bestellungen: number }> {
  const { from, to } = quarterRange(id);
  // Bestellt bis zu 120 Tage vor Quartalsbeginn, aber erst im Quartal verschickt, gehört auch hinein (Steuertag = Lieferdatum).
  const ab = new Date(startOfBerlinDay(from).getTime() - 120 * 86_400_000);
  const bis = new Date(startOfBerlinDay(to).getTime() + 36 * 3_600_000);
  const taxes = await prisma.orderTax.findMany({ where: { placedAt: { gte: ab, lt: bis }, status: { not: "storniert" } } });
  if (taxes.length === 0) return { ...baueAufzeichnung([]), bestellungen: 0 };
  const orders = await prisma.shopOrder.findMany({
    where: { ref: { in: taxes.map((t) => t.ref) }, excluded: false },
    select: { ref: true, placedAt: true, shippedAt: true, shippingPaid: true, items: { select: { articleId: true, title: true, qty: true, unitPrice: true } } },
  });
  const byRef = new Map(orders.map((o) => [o.ref, o]));
  const list: AufzeichnungBestellung[] = [];
  for (const t of taxes) {
    const o = byRef.get(t.ref);
    if (!o) continue;
    const tag = steuerTag(o.placedAt.toISOString(), o.shippedAt?.toISOString() ?? null);
    if (tag < from || tag > to) continue;
    list.push({ ref: t.ref, tag, status: t.status, expected: t.expected, lots: JSON.parse(t.lots) as (Zuteilung & { articleId: string | null })[], items: o.items, versand: o.shippingPaid });
  }
  return { ...baueAufzeichnung(list), bestellungen: list.length };
}

export async function aufzeichnungDatei(prisma: PrismaClient, id: QuarterId): Promise<{ name: string; csv: string }> {
  const a = await loadAufzeichnung(prisma, id);
  return { name: `paragraf-25a-aufzeichnung-${quarterKey(id)}.csv`, csv: aufzeichnungCsv(a.zeilen, a.summe, `Summen ${quarterLabel(id)} (${a.bestellungen} Bestellungen)`) };
}

const HERKUNFT: Record<string, string> = { neu: "neuer Artikel", nachkauf: "Nachkauf", nachkauf_19: "Nachkauf mit USt-Rechnung", hand: "von Hand / privat gekauft", neu_ek: "neuer Artikel mit EK (privat gekauft)", stichtag: "Stichtag" };
const dmy = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;

/** Wareneingänge (Lose nach dem Stichtag) eines Quartals mit Topf und Bestätigung. */
export async function zugaengeDatei(prisma: PrismaClient, id: QuarterId): Promise<{ name: string; csv: string }> {
  const { from, to } = quarterRange(id);
  const rows = await prisma.stockLot.findMany({
    where: { herkunft: { not: "stichtag" }, menge: { gt: 0 }, am: { gte: startOfBerlinDay(from), lt: new Date(startOfBerlinDay(to).getTime() + 36 * 3_600_000) } },
    orderBy: { am: "asc" },
    select: { am: true, topf: true, herkunft: true, menge: true, ekBrutto: true, topfBestaetigt: true, article: { select: { nameRaw: true } } },
  });
  const inQ = rows.filter((r) => {
    const d = dayKey(r.am.toISOString());
    return d >= from && d <= to;
  });
  const csv = csvZeilen(
    ["Datum", "Artikel", "Herkunft", "Topf", "Topf bestätigt am", "Stück", "EK je Stück brutto", "EK gesamt brutto"],
    [
      ...inQ.map((r) => [dmy(dayKey(r.am.toISOString())), r.article.nameRaw, HERKUNFT[r.herkunft] ?? r.herkunft, r.topf === "25a" ? "§ 25a (ohne USt-Rechnung)" : "19 % (mit USt-Rechnung)", r.topfBestaetigt ? dmy(dayKey(r.topfBestaetigt.toISOString())) : "offen", String(r.menge), r.ekBrutto, r.ekBrutto == null ? null : Math.round(r.ekBrutto * r.menge * 100) / 100]),
      [],
      [`Wareneingänge ${quarterLabel(id)}: ${inQ.length} Lose, davon ${inQ.filter((r) => !r.topfBestaetigt).length} ohne bestätigten Topf`],
    ],
  );
  return { name: `wareneingang-toepfe-${quarterKey(id)}.csv`, csv };
}

export async function loadStichtagListe(prisma: PrismaClient): Promise<StichtagListenZeile[] | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: STICHTAG_LISTE_KEY } });
  if (!row) return null;
  try {
    const v = JSON.parse(row.value) as unknown;
    return Array.isArray(v) ? (v as StichtagListenZeile[]) : null;
  } catch {
    return null;
  }
}

/** Stichtagsliste 31.12.2026: nach dem Festschreiben die eingefrorene Liste, vorher die Vorschau (im Dateinamen als solche markiert). */
export async function stichtagDatei(prisma: PrismaClient): Promise<{ name: string; csv: string }> {
  const [stand, liste] = await Promise.all([loadStichtagStand(prisma), loadStichtagListe(prisma)]);
  let rows: StichtagListenZeile[];
  let vorschau = false;
  if (liste) rows = liste;
  else if (stand) {
    // Festgeschrieben vor dieser Liste: die Stichtag-Lose sind selbst unveränderlich (Topf, Menge, EK); der Grund ist dort nicht gespeichert.
    const lots = await prisma.stockLot.findMany({ where: { herkunft: "stichtag" }, select: { articleId: true, topf: true, menge: true, ekBrutto: true, article: { select: { nameRaw: true } } }, orderBy: { article: { nameRaw: "asc" } } });
    rows = lots.map((l) => ({ id: l.articleId, name: l.article.nameRaw, topf: l.topf === "25a" ? "25a" : "19", grund: "" as StichtagGrund, stueck: l.menge, ek: l.ekBrutto }));
  } else {
    vorschau = true;
    rows = (await loadStichtagPlan(prisma)).rows.map((r) => ({ id: r.id, name: r.name, topf: r.topf, grund: r.grund, stueck: r.stock, ek: r.ek }));
  }
  const summe = (t: "19" | "25a") => rows.filter((r) => r.topf === t);
  const ekWert = (rs: StichtagListenZeile[]) => Math.round(rs.reduce((s, r) => s + (r.ek ?? 0) * r.stueck, 0) * 100) / 100;
  const csv = csvZeilen(
    ["Artikel-ID", "Artikel", "Topf", "Grund", "Stück", "EK je Stück brutto", "EK gesamt brutto"],
    [
      ...rows.map((r) => [r.id, r.name, r.topf === "25a" ? "§ 25a" : "19 %", r.grund ? STICHTAG_GRUND[r.grund] : "", String(r.stueck), r.ek, r.ek == null ? null : Math.round(r.ek * r.stueck * 100) / 100]),
      [],
      ["Topf 19 %", `${summe("19").length} Artikel`, "", "", String(summe("19").reduce((s, r) => s + r.stueck, 0)), "", ekWert(summe("19"))],
      ["Topf § 25a", `${summe("25a").length} Artikel`, "", "", String(summe("25a").reduce((s, r) => s + r.stueck, 0)), "", ekWert(summe("25a"))],
      [vorschau ? "VORSCHAU mit dem heutigen Bestand, noch nicht festgeschrieben (Festschreiben am 01.01.2027)" : `Festgeschrieben am ${stand ? dmy(stand.at.slice(0, 10)) : "?"}, Bestand am 31.12.2026`],
    ],
  );
  return { name: vorschau ? "stichtag-31-12-2026-VORSCHAU.csv" : "stichtag-31-12-2026.csv", csv };
}
