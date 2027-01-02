/** Kennzahlen für den Kopf der Seite „eBay Verkäufe“: ein Monat auf einen Blick, Treppe vom Umsatz bis zum Gewinn, Urteil in einem Satz. Reine Rechnung. */
import { berechneZeile, rechne, tageImMonat, type UstQuoten, type VerkaufTabelle, type VerkaufZeile } from "./tabelle";

const z0 = (v: string | null) => rechne(v) ?? 0;
/** Bis zu diesem Tag (ausschließlich) gilt der laufende Monat als Zwischenstand. */
export const ZWISCHENSTAND_BIS_TAG = 8;

export interface PlanAusschnitt {
  /** Plan-Umsatz und Plan-Wareneinkauf des ganzen Monats (Forecast bzw. Budget) */
  revenue: number;
  purchase: number;
}

export interface MonatsBlick {
  monat: string;
  /** Der Monat läuft noch (Hochrechnung sinnvoll). */
  laufend: boolean;
  /** Umsatz wie bei eBay angezeigt (brutto) */
  umsatz: number | null;
  vormonat: number | null;
  vorjahr: number | null;
  /** Umsatz auf den ganzen Monat hochgerechnet (nur laufend, ab dem 3. Tag) */
  hochrechnung: number | null;
  tageBisher: number;
  tageImMonat: number;
  /** Gewinn nach allen eingetragenen Kosten */
  gewinn: number | null;
  /** Anfang des laufenden Monats: Gewinn und Quoten sind noch nicht aussagekräftig. */
  zwischenstand: boolean;
  /** Gewinn in Prozent vom Umsatz nach Kosten */
  marge: number | null;
  einkauf: number;
  einkaufQuote: number | null;
  plan: PlanAusschnitt | null;
  /** Einkauf, der im Monat noch drin ist (Plan − bisher); negativ = drüber */
  einkaufFrei: number | null;
  ampel: "gut" | "achtung" | "schlecht" | null;
  urteil: string;
}

const eur = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;
const pct = (n: number) => `${Math.round(n * 100).toLocaleString("de-DE")} %`;

export function vormonatVon(monat: string): string {
  const [y, m] = monat.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}
export const vorjahrVon = (monat: string): string => `${Number(monat.slice(0, 4)) - 1}${monat.slice(4)}`;

/** Welcher Monat zuerst gezeigt wird: der laufende mit Umsatz, sonst der jüngste mit Umsatz. */
export function standardMonat(t: VerkaufTabelle, heute: string): string {
  const mitUmsatz = t.zeilen.filter((z) => rechne(z.b) !== null && rechne(z.b) !== 0);
  const lauf = mitUmsatz.find((z) => z.monat === heute.slice(0, 7));
  return (lauf ?? mitUmsatz[mitUmsatz.length - 1] ?? t.zeilen[t.zeilen.length - 1]).monat;
}

export function monatsBlick(t: VerkaufTabelle, monat: string, heute: string, quoten?: UstQuoten, plan?: PlanAusschnitt | null): MonatsBlick | null {
  const i = t.zeilen.findIndex((z) => z.monat === monat);
  if (i < 0) return null;
  const z = t.zeilen[i];
  const r = berechneZeile(z, i > 0 ? t.zeilen[i - 1] : null, heute, quoten);
  const umsatzVon = (m: string): number | null => {
    const x = t.zeilen.find((q) => q.monat === m);
    const v = x ? rechne(x.b) : null;
    return v === null || v === 0 ? null : v;
  };
  const umsatz = rechne(z.b) === null || rechne(z.b) === 0 ? null : z0(z.b);
  const laufend = monat === heute.slice(0, 7);
  // Die Werte stehen bis gestern (automatischer Eintrag), also zählt der laufende Monat bis zum Vortag.
  const tageBisher = laufend ? Math.max(0, Number(heute.slice(8, 10)) - 1) : tageImMonat(monat);
  const tage = tageImMonat(monat);
  const hochrechnung = laufend && umsatz !== null && tageBisher >= 3 ? (umsatz / tageBisher) * tage : null;
  const einkauf = z0(z.q);
  const planM = plan && plan.revenue > 0 ? plan : null;
  const einkaufFrei = planM ? planM.purchase - einkauf : null;
  const bezug = hochrechnung ?? umsatz;
  // Zu Monatsbeginn steht der Einkauf des ganzen Monats schon gegen wenige Tage Umsatz: Quote und Marge sagen dann nichts.
  const zwischenstand = laufend && tageBisher < ZWISCHENSTAND_BIS_TAG;
  const quote = umsatz !== null && umsatz > 0 && !zwischenstand ? einkauf / umsatz : null;
  const planQuote = planM ? planM.purchase / planM.revenue : null;
  let ampel: MonatsBlick["ampel"] = null;
  if (einkaufFrei !== null && planM) ampel = einkaufFrei < 0 ? "schlecht" : einkaufFrei < planM.purchase * 0.15 ? "achtung" : "gut";
  const teile: string[] = [];
  if (umsatz === null) teile.push("Für diesen Monat ist noch kein Umsatz eingetragen.");
  else {
    const vm = umsatzVon(vormonat(monat));
    if (bezug !== null && vm !== null && !laufend) teile.push(`Umsatz ${bezug >= vm ? "über" : "unter"} dem Vormonat (${bezug >= vm ? "+" : "−"}${pct(Math.abs(bezug - vm) / vm)}).`);
    if (hochrechnung !== null) {
      teile.push(`Hochgerechnet ${eur(hochrechnung)}${vm !== null ? `, Vormonat ${eur(vm)}` : ""}.`);
    }
    if (zwischenstand) teile.push(`Zwischenstand bis Tag ${tageBisher}: Einkauf und Fixkosten des ganzen Monats stehen schon drin, der Umsatz erst bis Tag ${tageBisher}. Aussagekräftig ab etwa Tag ${ZWISCHENSTAND_BIS_TAG}.`);
    else if (r.u !== 0 || einkauf > 0) teile.push(`Es bleiben ${eur(r.u)} übrig.`);
    if (einkaufFrei !== null) teile.push(einkaufFrei >= 0 ? `Im Plan sind noch ${eur(einkaufFrei)} Einkauf frei.` : `Der Einkauf liegt ${eur(-einkaufFrei)} über dem Plan.`);
    else if (quote !== null && planQuote === null) teile.push(`Einkauf ${pct(quote)} vom Umsatz.`);
  }
  return {
    monat,
    laufend,
    umsatz,
    vormonat: umsatzVon(vormonatVon(monat)),
    vorjahr: umsatzVon(vorjahrVon(monat)),
    hochrechnung,
    tageBisher,
    tageImMonat: tage,
    gewinn: umsatz === null && einkauf === 0 ? null : r.u,
    marge: zwischenstand || r.e <= 0 ? null : r.w,
    zwischenstand,
    einkauf,
    einkaufQuote: quote,
    plan: planM,
    einkaufFrei,
    ampel,
    urteil: teile.join(" "),
  };
}
function vormonat(m: string): string {
  return vormonatVon(m);
}

export interface TreppenStufe {
  key: string;
  label: string;
  /** Betrag der Stufe (immer ≥ 0 für Abzüge) */
  wert: number;
  art: "start" | "abzug" | "zwischen" | "ende";
  hinweis?: string;
}

/** Treppe vom Umsatz (wie eBay zeigt) bis zum Gewinn, alle Beträge wie in der Tabelle gerechnet. */
export function treppe(z: VerkaufZeile, vorher: VerkaufZeile | null, heute: string, quoten?: UstQuoten): TreppenStufe[] {
  const r = berechneZeile(z, vorher, heute, quoten);
  const brutto = z0(z.b);
  const kostenNetto = r.e === 0 && brutto === 0 ? 0 : brutto - r.ust - r.e;
  const s: TreppenStufe[] = [{ key: "b", label: "Umsatz eBay", wert: brutto, art: "start" }];
  if (r.ust > 0) s.push({ key: "ust", label: "Umsatzsteuer", wert: r.ust, art: "abzug", hinweis: "gehört dem Finanzamt" });
  s.push({ key: "c", label: "eBay-Kosten", wert: kostenNetto, art: "abzug", hinweis: r.ust > 0 ? "ohne Umsatzsteuer gerechnet" : undefined });
  s.push({ key: "e", label: "Nach Verkaufskosten", wert: r.e, art: "zwischen" });
  for (const [key, label, v] of [["p", "EK eBay etc.", z.p], ["q", "Einkauf Cardmarket", z.q], ["r", "Briefmarken und Büro", z.r], ["s", "Fixkosten", z.s], ["t", "Sonstiges", z.t]] as const) {
    if (z0(v) !== 0) s.push({ key, label, wert: z0(v), art: "abzug" });
  }
  s.push({ key: "u", label: "Gewinn", wert: r.u, art: "ende" });
  return s;
}
