import type { PrismaClient } from "@prisma/client";
import { loadActiveCostSettings } from "../dashboard/queries";
import { buyShippingShare, computeShopVolume } from "../pricing/costEngine";
import { BESTAETIGT, NUR_BESTAETIGT, UNBESTAETIGT } from "./einkaufStatus";

/**
 * Einkaeufe aus dem Billbee-Abgleich erkennen (Chris, 21.11.): Chris traegt beim Einkaufen den neuen Einkaufspreis in Billbee ein.
 * Steigt der Bestand zwischen zwei Abgleichen, gilt der Zuwachs als Einkauf zum EK nach dem Abgleich -- aendert sich der EK nicht,
 * wurde zum selben Preis eingekauft. Daraus entstehen ein gewogener Durchschnittspreis und eine Entwicklung des echten Einkaufspreises.
 */
export const PURCHASE_SOURCE = "Billbee-Abgleich";
/** Zugang mit Schätz-EK aus „Gerade nachbestellt“ (Chris 20.12.2026): vorläufig, bis Billbee den echten EK liefert. */
export const SCHAETZUNG_SOURCE = "Schätzung";

export interface StockIncrease {
  articleId: string;
  before: number;
  after: number;
  /** EK je Stueck nach dem Abgleich (Billbee CostPrice). */
  ek: number;
  /**
   * Seit wann sind verkaufte Stueck noch NICHT im `before`-Bestand: der juengere von letztem API-Abgleich und letzter Bestandsbewegung des Artikels
   * (der kompakte Bestellabruf zieht den Bestand alle 10 Minuten nach, dann steckt jeder Verkauf davor schon in `before` und darf nicht doppelt zaehlen).
   * Fehlt das Feld, gilt `sinceAt` des Aufrufs.
   */
  since?: Date | null;
  /** EK stammt aus „Gerade nachbestellt“ (Schätzung von Chris), nicht aus Billbee. */
  schaetzung?: boolean;
  /** Im selben Abgleich hat sich der EK geändert: Lieferung erkennbar, der Zugang zählt sofort. */
  lieferung?: boolean;
}

export { BESTAETIGT, UNBESTAETIGT, NUR_BESTAETIGT };
/** Steht ein EK-Wechsel höchstens so lange vor dem Bestandsanstieg, gilt er als Lieferung (erst EK, dann Menge). */
export const LIEFERUNG_EK_FENSTER_MS = 6 * 3_600_000;

/** Der spaetere von zwei Zeitpunkten (null zaehlt nicht). */
export function laterOf(a: Date | null | undefined, b: Date | null | undefined): Date | null {
  if (!a) return b ?? null;
  if (!b) return a;
  return a.getTime() >= b.getTime() ? a : b;
}

/**
 * Einkaufs-Versand je erkanntem Stueck (R5): dieselbe Funktion wie im Sortiment und in den Bestellungen (`buyShippingShare`): mit
 * Kalkulation nach Volumen 904 Einkaufsbestellungen x 1,15 € / verkaufte Stueck (0,365 €), sonst 1,15 € x 50 %. Eine erkannte Bestandserhoehung ist
 * keine Cardmarket-Bestellung (der kompakte Abruf zerlegt eine Lieferung in mehrere Laeufe), darum je Stueck statt je Beleg; die Jahressumme
 * bleibt dieselbe wie in der Kostenrechnung (Chris: Porto rund 13 % der Einkaufssumme).
 */
export async function loadBuyShippingPerUnit(prisma: PrismaClient): Promise<number> {
  const [settings, windows] = await Promise.all([loadActiveCostSettings(prisma), prisma.saleWindow.findMany({ where: { window: "365" }, select: { qty: true, avgPrice: true } })]);
  const volume = computeShopVolume(windows, settings);
  return buyShippingShare({ shop: volume.units365d > 0 ? volume : null }, settings);
}

/**
 * Eingekaufte Stueck = Bestandszuwachs plus die zwischen den Abgleichen verkauften Stueck (der Bestand ging dazwischen schon runter).
 * null, wenn nichts eingekauft wurde.
 */
export function purchasedQty(before: number, after: number, soldSince: number): number | null {
  const delta = after - before;
  if (!(delta > 0)) return null;
  const qty = Math.round(delta + Math.max(0, soldSince));
  return qty > 0 ? qty : null;
}

/** Schreibt je erkanntem Zuwachs einen Einkauf. sinceAt = Zeitpunkt des vorigen Abgleichs (null = unbekannt, dann zaehlt nur der Zuwachs). */
export async function recordPurchases(prisma: PrismaClient, increases: StockIncrease[], sinceAt: Date | null, now: Date): Promise<number> {
  let written = 0;
  let perUnit: number | null = null;
  for (const inc of increases) {
    if (!(inc.ek > 0)) continue;
    let sold = 0;
    const since = inc.since !== undefined ? inc.since : sinceAt;
    if (since) {
      const agg = await prisma.sale.aggregate({ where: { articleId: inc.articleId, soldAt: { gt: since } }, _sum: { qty: true } });
      sold = agg._sum.qty ?? 0;
    }
    const qty = purchasedQty(inc.before, inc.after, sold);
    if (qty === null) continue;
    perUnit ??= await loadBuyShippingPerUnit(prisma);
    // Lieferung erkennbar: Schätz-EK aus „Gerade nachbestellt“, EK im selben Lauf geändert oder kurz vorher geändert. Sonst ist der Anstieg unbestätigt
    // (Storno, Korrektur, Rückbuchung …) und zählt erst nach Chris' Bestätigung als Einkauf.
    const lieferung = inc.schaetzung === true || inc.lieferung === true || (await prisma.ekChange.count({ where: { articleId: inc.articleId, at: { gte: new Date(now.getTime() - LIEFERUNG_EK_FENSTER_MS) } } })) > 0;
    await prisma.purchase.create({ data: { articleId: inc.articleId, date: now, qty, unitEk: inc.ek, buyShipping: Math.round(qty * perUnit * 100) / 100, source: inc.schaetzung ? SCHAETZUNG_SOURCE : PURCHASE_SOURCE, status: lieferung ? BESTAETIGT : UNBESTAETIGT, bestaetigtAm: lieferung ? now : null } });
    written++;
  }
  return written;
}

/** Zeitfenster, in dem ein frisch erkannter Einkauf bei einer EK-Änderung noch nachbewertet wird. */
export const NACHBEWERTUNG_MS = 2 * 3_600_000;

/**
 * Chris (14.12.2026): Beim Einkauf erhöht er Bestand UND EK in Billbee, nicht gleichzeitig. Sieht ein Abgleich den neuen Bestand vor dem neuen EK, wäre der
 * Zugang mit dem ALTEN EK gebucht. Ändert sich der EK kurz danach, bewertet diese Funktion die frisch erkannten, noch unbestätigten Zugänge dieses Artikels
 * mit dem NEUEN EK nach (Einkauf und, solange der Topf nicht bestätigt ist, das zugehörige Los). Nur Zugänge aus dem Billbee-Abgleich der letzten zwei
 * Stunden, deren EK dem bisherigen EK entspricht. Gibt die Zahl der nachbewerteten Einkäufe zurück.
 */
export async function revaluePurchasesOnEkChange(prisma: PrismaClient, articleId: string, oldEk: number | null, newEk: number, now: Date): Promise<number> {
  if (oldEk === null || !(newEk > 0) || Math.abs(oldEk - newEk) <= 0.004) return 0;
  const recent = await prisma.purchase.findMany({
    where: { articleId, OR: [{ source: PURCHASE_SOURCE, date: { gte: new Date(now.getTime() - NACHBEWERTUNG_MS) } }, { source: SCHAETZUNG_SOURCE }] },
    select: { id: true, unitEk: true, source: true },
  });
  // Schätz-Zugänge (Gerade nachbestellt) werden bei jeder EK-Änderung durch den echten Billbee-EK ersetzt, egal wie alt.
  const ids = recent.filter((p) => p.source === SCHAETZUNG_SOURCE || Math.abs(p.unitEk - oldEk) <= 0.004).map((p) => p.id);
  if (ids.length === 0) return 0;
  // Ein EK-Wechsel kurz nach dem Anstieg ist das Lieferungs-Signal: ein unbestätigter Zugang gilt damit als bestätigt.
  await prisma.purchase.updateMany({ where: { id: { in: ids } }, data: { unitEk: newEk, source: PURCHASE_SOURCE } });
  await prisma.purchase.updateMany({ where: { id: { in: ids }, status: UNBESTAETIGT }, data: { status: BESTAETIGT, bestaetigtAm: now } });
  await prisma.stockLot.updateMany({ where: { purchaseId: { in: ids }, topfBestaetigt: null }, data: { ekBrutto: newEk } });
  return ids.length;
}

/** So lange nach einem Zugang ohne EK wird er noch mit einem neu eingetragenen EK nachgebucht. */
export const NACHBUCHEN_OHNE_EK_MS = 6 * 3_600_000;

/**
 * Lücke beim Wareneingang schließen (Chris 29.12.2026: „du trackst jeden Wareneingang mit EK“): Sieht ein Abgleich die neue Menge, bevor in
 * Billbee der EK steht, und war vorher KEIN EK eingetragen, entstand bisher gar kein Einkauf. Kommt der erste EK höchstens 6 Stunden nach so
 * einem Zugang, wird der Zugang jetzt mit diesem EK nachgebucht (nur die zugegangenen Stück, das alte Stück bleibt ohne EK). Display-Ware ohne
 * EK zählt nie als Einkauf: ohne neuen EK passiert nichts, und ein schon vorhandener EK (Änderung x → y) bewertet nie nach (Chris 24.12.2026).
 * Gibt die Zahl der nachgebuchten Stück zurück.
 */
export async function nachbuchenOhneEk(prisma: PrismaClient, articleId: string, newEk: number, now: Date): Promise<number> {
  if (!(newEk > 0)) return 0;
  const ab = new Date(now.getTime() - NACHBUCHEN_OHNE_EK_MS);
  const moves = await prisma.stockMovement.findMany({ where: { articleId, at: { gte: ab }, ek: null }, orderBy: { at: "asc" }, select: { id: true, at: true, before: true, after: true } });
  const zu = moves.filter((m) => m.after > m.before);
  if (zu.length === 0) return 0;
  // Schon ein Einkauf in diesem Zeitraum: nichts doppelt buchen.
  if ((await prisma.purchase.count({ where: { articleId, date: { gte: new Date(zu[0].at.getTime() - 60_000) } } })) > 0) return 0;
  const qty = zu.reduce((s, m) => s + (m.after - m.before), 0);
  const perUnit = await loadBuyShippingPerUnit(prisma);
  await prisma.purchase.create({ data: { articleId, date: zu[zu.length - 1].at, qty, unitEk: newEk, buyShipping: Math.round(qty * perUnit * 100) / 100, source: PURCHASE_SOURCE, status: BESTAETIGT, bestaetigtAm: now } });
  await prisma.stockMovement.updateMany({ where: { id: { in: zu.map((m) => m.id) } }, data: { ek: newEk } });
  return qty;
}

export const FEHLBUCHUNG_QUELLE = "Fehlbuchung";

/**
 * Von Chris bestätigte Scheinzugänge (02.01.2027; die drei aus dem Dezember nach seinem „nein, nur kalkulatorisch nachgekauft“): LEC hatte einen Verkauf sofort abgezogen, Billbee hob den Bestand mit seinem alten Stand wieder an,
 * und der Anstieg wurde als Einkauf gebucht. Werden beim nächsten Bestandsabgleich einmalig neutralisiert (idempotent). Weitere Ids nur nach Chris' Ja.
 */
export const BESTAETIGTE_FEHLBUCHUNGEN: readonly string[] = ["cmydabf6d04rrlf0ch1x0sopj", "cmye4rmbd26bplf0cquupmsmy", "cmyagpmid00mtox0dnc7alu15", "cmy640h6n01ags50botizdb31", "cmy9xjh2k0025p20ckhkf10rt"];

/**
 * Scheinzugang neutralisieren, nicht löschen (Chris: in LEC wird nichts gelöscht): Menge und Versand auf 0, Herkunft „Fehlbuchung (… ursprünglich N Stück)“;
 * unverbrauchte, unbestätigte Lose des Einkaufs gehen auf 0. Menge 0 zählt in Einkaufssummen, FIFO-EK und Steuer-Wareneingang nicht mit.
 * Gibt true zurück, wenn etwas geändert wurde (schon neutralisiert oder Los schon verbraucht/bestätigt: false bzw. Lose bleiben).
 */
export async function neutralisiereFehlbuchung(prisma: PrismaClient, purchaseId: string): Promise<boolean> {
  const p = await prisma.purchase.findUnique({ where: { id: purchaseId } });
  if (!p || p.source.startsWith(FEHLBUCHUNG_QUELLE) || p.qty <= 0) return false;
  await prisma.$transaction(async (tx) => {
    await tx.purchase.update({ where: { id: purchaseId }, data: { qty: 0, buyShipping: 0, source: `${FEHLBUCHUNG_QUELLE} (Scheinzugang, ursprünglich ${p.qty} Stück zu ${p.unitEk.toFixed(2)} €)` } });
    await tx.stockLot.updateMany({ where: { purchaseId, topfBestaetigt: null, rest: { equals: p.qty }, menge: { equals: p.qty } }, data: { menge: 0, rest: 0 } });
  });
  return true;
}
