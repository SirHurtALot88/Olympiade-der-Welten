import type { PrismaClient } from "@prisma/client";
import { starsForProfit, type OrderLineRating, type OrderRating } from "./rating";
import { ustAnteil, umsatzsteuerAm } from "../tax/regime";

/**
 * eBay-Erstattungen (Chris 29.12.2026: „wie gehen wir mit Erstattungen um, die nicht angekommen sind? Die Artikel sind ja weg und der Umsatz
 * verloren“). Bisher zählte LEC eine erstattete Bestellung entweder voll weiter (Billbee hat sie nicht storniert) oder sie verschwand ganz
 * (in Billbee storniert), samt Einkauf und Porto, obwohl die Karte weg ist.
 *
 * Jetzt: Die Erstattung kommt aus der eBay-Finances-Schnittstelle (Typ REFUND) und mindert Umsatz, Gebühr und Umsatzsteuer der Bestellung.
 * Der Grund entscheidet über den Einkauf:
 * - "weg": die Karte kommt nicht zurück (nicht angekommen, Kulanz). Einkauf, Porto und die einbehaltene Gebühr bleiben als Verlust stehen.
 * - "zurueck": die Karte ist wieder da (Storno vor Versand, Rücksendung). Der Einkauf der erstatteten Positionen zählt nicht als Kosten.
 * Bestand bucht LEC nie: Billbee bleibt die Wahrheit (eine zurückgekommene Karte trägt Chris dort wieder ein).
 * Reine Rechnung hier, Abruf und Speichern in `erstattungDb.ts`.
 */

export type ErstattungGrund = "weg" | "zurueck";
export const ERSTATTUNG_GRUENDE: readonly ErstattungGrund[] = ["weg", "zurueck"];

export interface ErstattungPosition {
  titel: string;
  betrag: number;
  /** Die Position ist voll erstattet. */
  voll: boolean;
}

/** Was eine Bestellung über ihre Erstattung wissen muss (aus der Tabelle `Erstattung`). */
export interface ErstattungInfo {
  ref: string;
  /** Vom Verkäufer abgezogen (Erstattung minus gutgeschriebene Gebühr). */
  netto: number;
  /** An den Käufer zurück. */
  brutto: number;
  gesamt: number | null;
  erstattetAm: string;
  versandt: boolean;
  storniert: boolean;
  positionen: ErstattungPosition[];
  /** Gilt für die Rechnung: gewählter Grund, sonst der Vorschlag. */
  grund: ErstattungGrund;
  /** Chris muss den Grund noch wählen (Vorschlag gilt so lange). */
  offen: boolean;
  quelle: "auto" | "chris" | null;
  zurueckgeholt: boolean;
}

/** Ist die Bestellung voll erstattet (auf 2 Cent)? Ohne bekannte Bestellsumme: nur, wenn jede erstattete Position voll ist und es welche gibt. */
export function istVoll(e: Pick<ErstattungInfo, "brutto" | "gesamt" | "positionen">): boolean {
  if (e.gesamt != null) return e.brutto >= e.gesamt - 0.02;
  return e.positionen.length > 0 && e.positionen.every((p) => p.voll);
}

/**
 * Vorschlag und ob er sicher ist (dann setzt LEC den Grund selbst):
 * - nicht versandt oder storniert → Karte ist noch da ("zurueck"), sicher.
 * - Teilerstattung ohne voll erstattete Position → Kulanz, die Karte bleibt beim Käufer ("weg"), sicher.
 * - sonst (eine Position voll erstattet, nach dem Versand) → Vorschlag "weg" (nicht angekommen ist der häufigste Fall), Chris entscheidet,
 *   weil es auch eine Rücksendung sein kann.
 */
export function grundVorschlag(e: { versandt: boolean; storniert: boolean; brutto: number; gesamt: number | null; positionen: ErstattungPosition[] }): { grund: ErstattungGrund; sicher: boolean } {
  if (!e.versandt) return { grund: "zurueck", sicher: true };
  const vollePosition = istVoll(e) || e.positionen.some((p) => p.voll);
  if (!vollePosition) return { grund: "weg", sicher: true };
  return { grund: "weg", sicher: false };
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Rechnet die Bestellung nach der Erstattung (reine Funktion). Umsatz und Käuferversand sinken um den erstatteten Betrag (erst die Artikel,
 * der Rest vom Versand), die eBay-Gebühr um die Gutschrift (Erstattung minus abgezogener Betrag), die Umsatzsteuer anteilig. Bei "zurueck"
 * fällt der Einkauf der erstatteten Positionen weg (bei voller Erstattung der ganze), bei einer nie versandten Bestellung auch Porto und
 * Verpackung. Bei "weg" bleiben Einkauf und Porto: das ist der Verlust.
 */
export function wendeErstattungAn(
  rating: OrderRating,
  items: { title: string; qty: number; unitPrice: number }[],
  e: ErstattungInfo,
  placedAt: Date
): OrderRating {
  const umsatzAlt = rating.revenue;
  const versandAlt = rating.shippingIncome;
  const brutto = Math.max(0, e.brutto);
  const revRefund = Math.min(umsatzAlt, brutto);
  const shipRefund = Math.min(versandAlt, Math.max(0, brutto - revRefund));
  const revenue = r2(umsatzAlt - revRefund);
  const shippingIncome = r2(versandAlt - shipRefund);
  const totalNeu = revenue + shippingIncome;
  const u = umsatzsteuerAm(placedAt);
  // Mit Steuertopf (§ 25a-Anteil, ab 2027): Umsatzsteuer anteilig zum erstatteten Betrag gekürzt, statt pauschal 19/119 auf alles.
  const totalAlt = umsatzAlt + versandAlt;
  const ust = u ? (rating.topf !== null && totalAlt > 0 ? r2(rating.ust * (totalNeu / totalAlt)) : r2(totalNeu * ustAnteil(u))) : 0;
  // Gebührengutschrift: was der Käufer bekam minus was eBay dem Verkäufer abzog (ab 2027 netto wie die Gebühren in LEC).
  const gutschriftBrutto = Math.max(0, brutto - Math.max(0, e.netto));
  const gutschrift = u ? gutschriftBrutto / (1 + u.satz) : gutschriftBrutto;
  const fee = r2(Math.max(0, rating.fee - gutschrift));
  const restGutschrift = Math.max(0, gutschrift - rating.fee);
  // Storno vor Versand: eBay schreibt auch die Anzeigengebühr gut, es gab kein Porto und keine Verpackung.
  const nieVersandt = !e.versandt;
  const adFee = nieVersandt && istVoll(e) ? 0 : r2(Math.max(0, rating.adFee - restGutschrift));
  const postage = nieVersandt ? 0 : rating.postage;
  const packaging = nieVersandt ? 0 : rating.packaging;
  const shippingPackaging = r2(postage + packaging);

  // Anteil der Positionen, deren Karte zurück ist: bei voller Erstattung alle, sonst die voll erstatteten Positionen (nach Titel).
  const voll = istVoll(e);
  const vollTitel = new Set(e.positionen.filter((p) => p.voll).map((p) => p.titel.trim().toLowerCase()));
  const zurueck = (i: { title: string }) => e.grund === "zurueck" && (voll || vollTitel.has(i.title.trim().toLowerCase()));
  const ekAnteil = (idx: number) => (zurueck(items[idx]) ? 0 : 1);
  const lineEk = rating.lines ? rating.lines.map((l, idx) => r2(l.ek * ekAnteil(idx))) : null;
  const ek = lineEk ? r2(lineEk.reduce((s, v) => s + v, 0)) : e.grund === "zurueck" && voll ? 0 : rating.ek;
  const stueckZurueck = items.reduce((s, i, idx) => s + (ekAnteil(idx) === 0 ? i.qty : 0), 0);
  const buyShipping = rating.units > 0 ? r2(rating.buyShipping * (1 - stueckZurueck / rating.units)) : rating.buyShipping;

  const base = { ...rating, revenue, shippingIncome, ust, fee, adFee, postage, packaging, shippingPackaging, ek, buyShipping };
  const grundText = e.grund === "zurueck" ? "Karte wieder da, Einkauf zählt nicht" : "Karte weg, Einkauf und Porto sind Verlust";
  const hint = `Erstattet: ${r2(brutto).toFixed(2).replace(".", ",")} € an den Käufer (${grundText}${e.offen ? ", Grund noch wählen" : ""}).`;
  if (rating.profit === null || !rating.lines) return { ...base, hint };

  const profit = r2(totalNeu - ust - ek - fee - adFee - shippingPackaging - buyShipping);
  // Positionen: Umsatz anteilig gekürzt, Kosten nach altem Umsatzanteil verteilt; Summe = Rechnung.
  const kostenNeu = fee + adFee + ust + shippingPackaging + buyShipping - shippingIncome;
  const faktor = umsatzAlt > 0 ? revenue / umsatzAlt : 0;
  let vergeben = 0;
  const lines: OrderLineRating[] = rating.lines.map((l, idx, all) => {
    const rev = r2(l.revenue * faktor);
    const anteil = umsatzAlt > 0 ? l.revenue / umsatzAlt : 1 / all.length;
    const c = idx === all.length - 1 ? r2(kostenNeu - vergeben) : r2(kostenNeu * anteil);
    vergeben += c;
    const lek = lineEk ? lineEk[idx] : l.ek;
    return { revenue: rev, ek: lek, cost: c, profit: r2(rev - lek - c), ust: l.ust !== undefined ? r2(l.ust * (ust > 0 && rating.ust > 0 ? ust / rating.ust : 0)) : undefined };
  });
  const netFactor = u ? 1 / (1 + u.satz) : 1;
  return {
    ...base,
    lines,
    profit,
    loss: profit < 0,
    stars: starsForProfit(profit),
    marginPct: totalNeu > 0 ? profit / (totalNeu * netFactor) : null,
    hint,
  };
}

/** Tabellenzeile → Info für die Rechnung. */
export function erstattungInfo(row: {
  ref: string;
  netto: number;
  brutto: number;
  gesamt: number | null;
  erstattetAm: Date;
  versandt: boolean;
  storniert: boolean;
  positionen: string;
  grund: string | null;
  vorschlag: string;
  quelle: string | null;
  zurueckgeholt: boolean;
}): ErstattungInfo {
  let positionen: ErstattungPosition[] = [];
  try {
    positionen = JSON.parse(row.positionen) as ErstattungPosition[];
  } catch {
    positionen = [];
  }
  const gewaehlt = row.grund === "weg" || row.grund === "zurueck" ? row.grund : null;
  const vorschlag: ErstattungGrund = row.vorschlag === "zurueck" ? "zurueck" : "weg";
  return {
    ref: row.ref,
    netto: row.netto,
    brutto: row.brutto,
    gesamt: row.gesamt,
    erstattetAm: row.erstattetAm.toISOString(),
    versandt: row.versandt,
    storniert: row.storniert,
    positionen,
    grund: gewaehlt ?? vorschlag,
    offen: gewaehlt === null,
    quelle: row.quelle === "auto" || row.quelle === "chris" ? row.quelle : null,
    zurueckgeholt: row.zurueckgeholt,
  };
}

/** Alle Erstattungen je Bestellnummer (für die Rechnung der Bestellungen). */
export async function ladeErstattungen(prisma: PrismaClient): Promise<Map<string, ErstattungInfo>> {
  const rows = await prisma.erstattung.findMany();
  return new Map(rows.map((r) => [r.ref, erstattungInfo(r)]));
}
