/**
 * Umsatzsteuer je Quartal (Steuer-Reiter, Chris 05.12.2026).
 *
 * Ab 01.01.2027 Regelbesteuerung. Diese Rechnung nimmt noch 19 % auf alles an; Chris hat am 08.12.2026 entschieden, ab 2027 die
 * Differenzbesteuerung mit zwei Töpfen zu nutzen (docs/enterich-cards/DIFFERENZBESTEUERUNG_KONZEPT_08_12.md, Umbau steht aus). Voranmeldung vierteljährlich, fällig am 10. nach Quartalsende
 * (fällt der auf Samstag, Sonntag oder einen bundesweiten Feiertag, am nächsten Werktag, § 108 Abs. 3 AO).
 *
 * Reine Rechnung ohne Datenbank, damit sie testbar ist; Laden in ./load.ts.
 */

import { REGELBESTEUERUNG_AB, UST_IN_BRUTTO, UST_SATZ } from "./regime";
import type { UstRegel } from "./zahlung";

export interface QuarterId {
  year: number;
  /** 1 bis 4 */
  q: number;
}

export const quarterKey = ({ year, q }: QuarterId): string => `${year}-Q${q}`;
export const quarterLabel = ({ year, q }: QuarterId): string => `${q}. Quartal ${year}`;

export function parseQuarter(raw: string | undefined | null): QuarterId | null {
  const m = /^(\d{4})-Q?([1-4])$/.exec((raw ?? "").trim());
  return m ? { year: Number(m[1]), q: Number(m[2]) } : null;
}

/** Quartal eines Tages JJJJ-MM-TT. */
export function quarterOfDay(day: string): QuarterId {
  return { year: Number(day.slice(0, 4)), q: Math.floor((Number(day.slice(5, 7)) - 1) / 3) + 1 };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Erster und letzter Tag des Quartals (JJJJ-MM-TT). */
export function quarterRange({ year, q }: QuarterId): { from: string; to: string } {
  const m0 = (q - 1) * 3 + 1;
  const last = new Date(Date.UTC(year, m0 + 2, 0)).getUTCDate();
  return { from: `${year}-${pad(m0)}-01`, to: `${year}-${pad(m0 + 2)}-${pad(last)}` };
}

export function prevQuarter({ year, q }: QuarterId): QuarterId {
  return q === 1 ? { year: year - 1, q: 4 } : { year, q: q - 1 };
}

export function nextQuarter({ year, q }: QuarterId): QuarterId {
  return q === 4 ? { year: year + 1, q: 1 } : { year, q: q + 1 };
}

/** Monate des Quartals als JJJJ-MM. */
export function quarterMonths({ year, q }: QuarterId): string[] {
  return [0, 1, 2].map((i) => `${year}-${pad((q - 1) * 3 + 1 + i)}`);
}

/** Ostersonntag (Gauß, gregorianisch) als JJJJ-MM-TT. */
function easter(year: number): string {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${pad(month)}-${pad(day)}`;
}

const addDays = (day: string, n: number): string => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Bundesweite Feiertage, die auf einen 10. bis etwa 14. fallen können (Neujahr nicht nötig, Fälligkeiten liegen im April, Juli, Oktober, Januar). */
function holidays(year: number): Set<string> {
  const e = easter(year);
  return new Set([`${year}-01-01`, addDays(e, -2), addDays(e, 1), `${year}-05-01`, addDays(e, 39), addDays(e, 50), `${year}-10-03`, `${year}-12-25`, `${year}-12-26`]);
}

/** Nächster Werktag ab einem Tag (Samstag, Sonntag und bundesweite Feiertage werden übersprungen, § 108 Abs. 3 AO). */
export function nextWorkday(day: string): string {
  let d = day;
  for (;;) {
    const wd = new Date(`${d}T12:00:00Z`).getUTCDay();
    if (wd !== 0 && wd !== 6 && !holidays(Number(d.slice(0, 4))).has(d)) return d;
    d = addDays(d, 1);
  }
}

/**
 * Fälligkeit der Voranmeldung: 10. des Monats nach Quartalsende, verschoben auf den nächsten Werktag.
 * Mit Dauerfristverlängerung (dfv, für Quartalszahler ohne Sondervorauszahlung) einen Monat später.
 */
export function dueDay(id: QuarterId, dfv = false): string {
  const next = nextQuarter(id);
  const idx = next.year * 12 + (next.q - 1) * 3 + (dfv ? 1 : 0);
  return nextWorkday(`${Math.floor(idx / 12)}-${pad((idx % 12) + 1)}-10`);
}

/** Liegt das Quartal ganz oder teilweise in der Regelbesteuerung? Davor ist alles nur ein Probelauf. */
export const isRegel = (id: QuarterId): boolean => quarterRange(id).to >= REGELBESTEUERUNG_AB;

/** Eine Bestellung, wie die Steuer sie braucht (aus der Bestellansicht). */
export interface TaxOrder {
  /** Steuertag (Berliner Tag): Lieferdatum, wo Billbee eines liefert, sonst das Bestelldatum (Stichtag 01.01.2027, Plan 1.7). */
  day: string;
  /** Artikel brutto, ohne Versand. */
  revenue: number;
  /** Versand, den der Käufer zahlt (gehört zum Entgelt). */
  shipping: number;
  /** eBay-Gebühr und Anzeigen aus dem Kostenmodell: bis 2026 brutto mit 19 %, ab 2027 netto (siehe `ebayVst`). */
  ebayFees: number;
  /**
   * Vorsteuer auf diese Gebühren, schon richtig gerechnet (ab 2027: netto × 19 %, davor brutto × 19/119). Fehlt sie,
   * gilt `ebayFees` als Bruttobetrag (nur für Tests und Altaufrufe).
   */
  ebayVst?: number;
  country: string | null;
  /** Bestellnummer (für die Zuordnung zu den Töpfen). */
  ref?: string;
  /**
   * Anteil der Bestellung nach Differenzbesteuerung (§ 25a): Verkaufspreis und Einkaufspreis dieser Stücke (brutto). Fehlt er, läuft die ganze
   * Bestellung mit 19 % auf den vollen Preis. Steuer auf diesen Anteil: 19/119 der Gesamtdifferenz des Zeitraums, nie negativ (bisherige Regel,
   * Einzel- oder Gesamtdifferenz ist beim Steuerberater offen).
   */
  diff?: TaxOrderDiff;
}

export interface TaxOrderDiff {
  vk: number;
  ek: number;
  /** Stück ohne Einkaufspreis (als EK 0 gerechnet, also vorsichtig mit vollem Preis). */
  ohneEk: number;
}

/** Umsatzsteuer und Bemessung einer Bestellmenge nach Töpfen: 19 % auf den Regelteil, 19/119 auf die Gesamtdifferenz des § 25a-Teils. */
export function umsatzsteuerNachToepfen(list: readonly TaxOrder[]): { ust: number; netto: number; regelBrutto: number; diffVk: number; diffEk: number; gesamtdifferenz: number; ohneEk: number } {
  let regelBrutto = 0;
  let diffVk = 0;
  let diffEk = 0;
  let ohneEk = 0;
  for (const o of list) {
    const g = o.revenue + o.shipping;
    if (o.diff) {
      const vk = Math.min(o.diff.vk, g);
      diffVk += vk;
      diffEk += o.diff.ek;
      ohneEk += o.diff.ohneEk;
      regelBrutto += g - vk;
    } else regelBrutto += g;
  }
  const gesamtdifferenz = diffVk - diffEk;
  const basis = regelBrutto + Math.max(0, gesamtdifferenz);
  return { ust: basis * UST_IN_BRUTTO, netto: basis / (1 + UST_SATZ), regelBrutto, diffVk, diffEk, gesamtdifferenz, ohneEk };
}

/** Vorsteuer auf die geschätzten eBay-Gebühren einer Bestellung: `fees` netto (Regelbesteuerung) oder brutto (Probelauf). */
export const ebayVorsteuer = (fees: number, netto: boolean): number => (netto ? fees * UST_SATZ : fees * UST_IN_BRUTTO);

/** Vorsteuer, die ohne eBay-Monatsrechnung für das Shop-Abo (Jahresbetrag brutto) je Monat anfällt. */
export const shopAboVstMonat = (jahresBrutto: number): number => (Math.max(0, jahresBrutto) / 12) * UST_IN_BRUTTO;

const ebayVstOf = (o: TaxOrder): number => o.ebayVst ?? o.ebayFees * UST_IN_BRUTTO;

/** Obergrenze des Aufschlags auf die geschätzte eBay-Vorsteuer (vorsichtig: lieber zu wenig Vorsteuer als zu viel). */
export const EBAY_VST_FAKTOR_MAX = 1.5;

/**
 * Aufschlag auf die geschätzte eBay-Vorsteuer aus echten Monatsrechnungen (Chris 02.01.2027: die Schätzung aus den Bestellungen liegt unter der echten Rechnung,
 * weil Anzeigen, Auslandsgebühren u. a. im Kostenmodell knapp gerechnet sind). Je Monat mit Rechnung: Vorsteuer der Rechnung gegen die Schätzung
 * (Gebühren der Bestellungen plus Abo). Vorsichtig: der kleinste Wert der Monate, mindestens 1, höchstens `EBAY_VST_FAKTOR_MAX`. Ohne Rechnung 1.
 */
export function ebayVstFaktor(monate: readonly { beleg: number; schaetzung: number }[]): number {
  const w = monate.filter((m) => m.beleg > 0 && m.schaetzung > 0).map((m) => m.beleg / m.schaetzung);
  if (w.length === 0) return 1;
  return Math.min(EBAY_VST_FAKTOR_MAX, Math.max(1, Math.min(...w)));
}

export type VoucherKind = "display" | "haendler" | "ebay" | "verpackung" | "sonstiges" | "entnahme";

export const VOUCHER_KINDS: { kind: VoucherKind; label: string; hint: string }[] = [
  { kind: "display", label: "Display", hint: "Display vom Händler mit Rechnung (Brutto, 19 %)" },
  { kind: "haendler", label: "Händlerkarten", hint: "Einzelkarten vom regelbesteuerten Händler mit Rechnung (Brutto)" },
  { kind: "ebay", label: "eBay-Rechnung", hint: "Monatsrechnung von eBay (Gebühren und Anzeigen, Brutto). Ersetzt die Schätzung aus den Bestellungen für diesen Monat." },
  { kind: "verpackung", label: "Verpackung", hint: "Hüllen, Toploader, Umschläge mit Rechnung (Brutto)" },
  { kind: "sonstiges", label: "Sonstiges", hint: "Andere Eingangsrechnungen mit Umsatzsteuer (Brutto)" },
  { kind: "entnahme", label: "Entnahme", hint: "Karten aus dem Display in die eigene Sammlung: Netto-Einkaufswert jetzt (z. B. Cardmarket-Preis ÷ 1,19), darauf 19 %" },
];

export interface TaxVoucherInput {
  day: string;
  kind: string;
  amount: number;
  /** Steuersatz in Prozent. */
  rate: number;
  /** Rechnung fehlt noch: Kauf gebucht, Vorsteuer erst mit der Rechnung (steht bis dahin als „offen“ daneben). */
  rechnungFehlt?: boolean;
}

/** Länder außerhalb der EU: Lieferungen dorthin sind nur mit Ausfuhrnachweis steuerfrei. LEC rechnet sie sicherheitshalber mit 19 %. */
const NON_EU = new Set(["CH", "GB", "NO", "LI", "US", "CA", "AU", "JP", "IS", "TR", "RS", "UA"]);
const EU = new Set(["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"]);

export type Region = "de" | "eu" | "drittland";
export function regionOf(country: string | null): Region {
  const c = (country ?? "").trim().toUpperCase();
  if (!c || c === "DE" || /^(deutschland|germany)$/i.test(c)) return "de";
  if (EU.has(c)) return "eu";
  if (NON_EU.has(c)) return "drittland";
  return c.length === 2 ? "drittland" : "de";
}

/** EU-weite Lieferschwelle für Fernverkäufe an Privatkunden (§ 3c UStG): darüber gilt die Steuer des Ziellands (OSS). */
export const EU_THRESHOLD = 10_000;

/**
 * Lieferschwelle (§ 3c UStG): 10.000 € Entgelt NETTO, gilt für das Vorjahr UND das laufende Jahr. Brutto-Beträge aus den Bestellungen werden ab 2027
 * durch 1,19 geteilt (2026 gab es als Kleinunternehmer keine Umsatzsteuer im Preis, brutto = netto).
 */
export function euSchwelle(grossYear: number, grossPrevYear: number, year: number): { netto: number; nettoVorjahr: number; ueber: boolean; vorjahrUeber: boolean } {
  const netto = (g: number, y: number) => r2(y >= REGELBESTEUERUNG_AB_JAHR ? g / (1 + UST_SATZ) : g);
  const n = netto(grossYear, year);
  const nv = netto(grossPrevYear, year - 1);
  return { netto: n, nettoVorjahr: nv, ueber: n > EU_THRESHOLD, vorjahrUeber: nv > EU_THRESHOLD };
}
const REGELBESTEUERUNG_AB_JAHR = Number(REGELBESTEUERUNG_AB.slice(0, 4));

const r2 = (n: number) => Math.round(n * 100) / 100;

export interface MonthTax {
  month: string;
  orders: number;
  gross: number;
  ust: number;
  vorsteuer: number;
  ebayEstimated: boolean;
}

export interface QuarterTax {
  id: QuarterId;
  regel: boolean;
  /** Bruttoumsatz inklusive Käufer-Versand. */
  gross: number;
  orders: number;
  /** Kz 81: Bemessungsgrundlage 19 % (Umsätze netto plus Entnahmen), auf volle Euro abgerundet wie in ELSTER. */
  kz81: number;
  /** Umsatzsteuer auf Kz 81 (aus den Centbeträgen, nicht aus der abgerundeten Kz). */
  ust: number;
  /** Davon aus Entnahmen. */
  entnahmeBase: number;
  /** Kz 66: abziehbare Vorsteuer. */
  kz66: number;
  vorsteuer: { kind: VoucherKind | "ebay-schaetzung" | "abo-schaetzung"; label: string; amount: number }[];
  zahllast: number;
  /** Umsatzsteuer aus Umsätzen (ohne Entnahmen): wächst mit dem Umsatz. */
  ustUmsatz: number;
  /** Umsatzsteuer auf Entnahmen (einmalig). */
  entnahmeUst: number;
  /** Geschätzte Vorsteuer auf eBay-Gebühren aus den Bestellungen: wächst mit dem Umsatz. */
  ebayVst: number;
  /** Vorsteuer aus Belegen (alle Arten, auch eBay-Monatsrechnungen): einmalig, wird nicht hochgerechnet. */
  belegVst: number;
  /** Geschätzte Vorsteuer aufs Shop-Abo für die Monate bis heute ohne eBay-Rechnung. */
  aboVst: number;
  /** Dasselbe für alle drei Monate des Quartals (fest, für die Hochrechnung). */
  aboVstQuartal: number;
  /** Aufteilung nach Töpfen (Differenzbesteuerung ab 2027): Regelteil brutto, § 25a-Teil VK/EK brutto, Stück ohne EK. */
  toepfe: { regelBrutto: number; diffVk: number; diffEk: number; gesamtdifferenz: number; ohneEk: number };
  /** Vorsteuer aus Belegen, deren Rechnung noch fehlt: zählt nicht in Kz 66 und Rücklage, steht nur daneben. */
  vorsteuerOffen: number;
  /** Anzahl Belege ohne Rechnung. */
  belegeOhneRechnung: number;
  /** Umsätze in Drittländer (mit 19 % gerechnet, steuerfrei nur mit Ausfuhrnachweis). */
  drittland: { orders: number; gross: number };
  /** EU-Privatkunden in diesem Quartal (Summe fürs Jahr in `euYear`). */
  eu: { orders: number; gross: number };
  months: MonthTax[];
}

export interface QuarterOptions {
  /** Shop-Abo, Jahresbetrag brutto (Einstellungen, 1.140 €): ohne eBay-Rechnung eines Monats fällt dessen Vorsteuer als Schätzung an. */
  shopAboJahr?: number;
  /** Heute (JJJJ-MM-TT): Monate, die noch nicht begonnen haben, zählen für das Abo nicht. Ohne Angabe zählen alle drei Monate. */
  today?: string;
  /** Aufschlag auf die geschätzte eBay-Vorsteuer der Monate ohne Rechnung (siehe `ebayVstFaktor`), Vorgabe 1. */
  ebayVstFaktor?: number;
}

export function computeQuarter(id: QuarterId, orders: TaxOrder[], vouchers: TaxVoucherInput[], opts: QuarterOptions = {}): QuarterTax {
  const { from, to } = quarterRange(id);
  const inQ = (d: string) => d >= from && d <= to;
  const os = orders.filter((o) => inQ(o.day));
  const vs = vouchers.filter((v) => inQ(v.day));
  const months = quarterMonths(id);
  const ebayVoucherMonths = new Set(vs.filter((v) => v.kind === "ebay").map((v) => v.day.slice(0, 7)));

  const vstOf = (v: TaxVoucherInput) => (v.amount * (v.rate / 100)) / (1 + v.rate / 100);
  const byKind = new Map<string, number>();
  let entnahmeBase = 0;
  let entnahmeUst = 0;
  let vorsteuerOffen = 0;
  let ohneRechnung = 0;
  const offenIm = new Map<string, number>();
  for (const v of vs) {
    if (v.rechnungFehlt && v.kind !== "entnahme") {
      vorsteuerOffen += vstOf(v);
      ohneRechnung += 1;
      offenIm.set(v.day.slice(0, 7), (offenIm.get(v.day.slice(0, 7)) ?? 0) + vstOf(v));
      continue;
    }
    if (v.kind === "entnahme") {
      entnahmeBase += v.amount;
      entnahmeUst += v.amount * (v.rate / 100);
    } else byKind.set(v.kind, (byKind.get(v.kind) ?? 0) + vstOf(v));
  }
  // eBay-Gebühren: aus der echten Monatsrechnung, sonst aus den Bestellungen geschätzt (R1: ab 2027 netto × 19 %).
  const ef = opts.ebayVstFaktor ?? 1;
  let ebayEstimate = 0;
  for (const o of os) if (!ebayVoucherMonths.has(o.day.slice(0, 7))) ebayEstimate += ebayVstOf(o) * ef;
  // Shop-Abo: dieselbe Logik, ein Monat mit eBay-Rechnung braucht keine Schätzung (die Rechnung enthält das Abo).
  const aboMonat = shopAboVstMonat(opts.shopAboJahr ?? 0);
  const aboMonths = months.filter((m) => !ebayVoucherMonths.has(m));
  const aboVstQuartal = aboMonat * aboMonths.length;
  const aboVst = aboMonat * aboMonths.filter((m) => `${m}-01` <= (opts.today ?? "9999-12-31")).length;

  const gross = os.reduce((s, o) => s + o.revenue + o.shipping, 0);
  const nachTopf = umsatzsteuerNachToepfen(os);
  const salesNet = nachTopf.netto;
  const ustUmsatz = nachTopf.ust;
  const ust = ustUmsatz + entnahmeUst;
  const belegVst = [...byKind.values()].reduce((s, v) => s + v, 0);
  const vorsteuer = [
    ...VOUCHER_KINDS.filter((k) => k.kind !== "entnahme" && (byKind.get(k.kind) ?? 0) > 0).map((k) => ({ kind: k.kind, label: k.label, amount: r2(byKind.get(k.kind)!) })),
    ...(ebayEstimate > 0 ? [{ kind: "ebay-schaetzung" as const, label: "eBay-Gebühren (geschätzt aus den Bestellungen)", amount: r2(ebayEstimate) }] : []),
    ...(aboVst > 0 ? [{ kind: "abo-schaetzung" as const, label: "eBay-Shop-Abo (geschätzt, ohne eBay-Rechnung)", amount: r2(aboVst) }] : []),
  ];
  const kz66 = r2(vorsteuer.reduce((s, v) => s + v.amount, 0));
  const region = (o: TaxOrder) => regionOf(o.country);
  const sumOf = (list: TaxOrder[]) => ({ orders: list.length, gross: r2(list.reduce((s, o) => s + o.revenue + o.shipping, 0)) });

  return {
    id,
    regel: isRegel(id),
    gross: r2(gross),
    orders: os.length,
    kz81: Math.floor(salesNet + entnahmeBase),
    ust: r2(ust),
    entnahmeBase: r2(entnahmeBase),
    kz66,
    vorsteuer,
    zahllast: r2(ust - kz66),
    ustUmsatz: r2(ustUmsatz),
    entnahmeUst: r2(entnahmeUst),
    ebayVst: r2(ebayEstimate),
    belegVst: r2(belegVst),
    aboVst: r2(aboVst),
    aboVstQuartal: r2(aboVstQuartal),
    vorsteuerOffen: r2(vorsteuerOffen),
    belegeOhneRechnung: ohneRechnung,
    toepfe: { regelBrutto: r2(nachTopf.regelBrutto), diffVk: r2(nachTopf.diffVk), diffEk: r2(nachTopf.diffEk), gesamtdifferenz: r2(nachTopf.gesamtdifferenz), ohneEk: nachTopf.ohneEk },
    drittland: sumOf(os.filter((o) => region(o) === "drittland")),
    eu: sumOf(os.filter((o) => region(o) === "eu")),
    months: months.map((m) => {
      const mo = os.filter((o) => o.day.startsWith(m));
      const mv = vs.filter((v) => v.day.startsWith(m) && !(v.rechnungFehlt && v.kind !== "entnahme"));
      const g = mo.reduce((s, o) => s + o.revenue + o.shipping, 0);
      const est = ebayVoucherMonths.has(m) ? 0 : mo.reduce((s, o) => s + ebayVstOf(o) * ef, 0);
      const abo = ebayVoucherMonths.has(m) || `${m}-01` > (opts.today ?? "9999-12-31") ? 0 : aboMonat;
      const vst = mv.filter((v) => v.kind !== "entnahme").reduce((s, v) => s + vstOf(v), 0) + est + abo;
      const eUst = mv.filter((v) => v.kind === "entnahme").reduce((s, v) => s + v.amount * (v.rate / 100), 0);
      return { month: m, orders: mo.length, gross: r2(g), ust: r2(umsatzsteuerNachToepfen(mo).ust + eUst), vorsteuer: r2(vst), ebayEstimated: est + abo > 0 };
    }),
  };
}

/**
 * Zahllast aufs ganze Quartal bei einem Hochrechnungsfaktor (R2): hochgerechnet wird nur, was mit dem Umsatz wächst
 * (Umsatzsteuer, geschätzte eBay-Vorsteuer). Einmalige Belege (Displays, Händler, Verpackung), Entnahmen und das Shop-Abo bleiben, wie gebucht.
 * Beispiel: 10 von 90 Tagen, 80 € Umsatz je Tag, ein Display 1.190 € brutto: (127,73 × 9) − 190 = 959,57 € statt −560,43 €.
 */
export function hochgerechneteZahllast(t: QuarterTax, factor: number): number {
  return r2((t.ustUmsatz - t.ebayVst) * factor + t.entnahmeUst - t.belegVst - t.aboVstQuartal);
}

/** Lineare Hochrechnung aufs ganze Quartal (nach vergangenen Tagen), für die Rücklage im laufenden Quartal. */
export function projectQuarter(t: QuarterTax, today: string): { factor: number; zahllast: number } | null {
  const { from, to } = quarterRange(t.id);
  if (today < from || today >= to) return null;
  const total = (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000 + 1;
  const passed = (Date.parse(`${today}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000 + 1;
  const factor = total / Math.max(1, passed);
  return { factor, zahllast: hochgerechneteZahllast(t, factor) };
}

const MONTH_NAMES = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

/** Eine Voranmeldung: je Quartal ("2027-Q1") oder je Monat ("2027-M01"), je nach Turnus. */
export interface Filing {
  key: string;
  label: string;
  /** Quartal, in dem der Zeitraum liegt (bei monatlicher Voranmeldung das des Monats). */
  id: QuarterId;
  due: string;
}

const asRegel = (r: UstRegel | boolean): UstRegel => (typeof r === "boolean" ? { modus: "quartal", dfv: r } : r);

/** Fälligkeit einer Monats-Voranmeldung: 10. des Folgemonats (mit Dauerfristverlängerung des übernächsten), auf den nächsten Werktag. */
export function monthDueDay(month: string, dfv = false): string {
  const idx = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + 1 + (dfv ? 1 : 0);
  return nextWorkday(`${Math.floor(idx / 12)}-${pad((idx % 12) + 1)}-10`);
}

/** Letzter Tag des Zeitraums einer Voranmeldung ("2027-Q1" oder "2027-M01"). */
export function filingEnd(key: string): string {
  const q = parseQuarter(key.includes("-Q") ? key : null);
  if (q) return quarterRange(q).to;
  const y = Number(key.slice(0, 4));
  const m = Number(key.slice(6, 8));
  return `${y}-${pad(m)}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`;
}

/** Die Voranmeldungen, die zu einem Quartal gehören: eine bei quartalsweisem, drei bei monatlichem Turnus (R5). */
export function quarterFilings(id: QuarterId, regel: UstRegel | boolean = false): Filing[] {
  const r = asRegel(regel);
  if (r.modus === "quartal") return [{ key: quarterKey(id), label: quarterLabel(id), id, due: dueDay(id, r.dfv) }];
  return quarterMonths(id).map((m) => ({ key: `${m.slice(0, 4)}-M${m.slice(5, 7)}`, label: `${MONTH_NAMES[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`, id, due: monthDueDay(m, r.dfv) }));
}

/** Offene Voranmeldungen: abgelaufene Zeiträume der Regelbesteuerung ohne „abgegeben“-Vermerk, mit Fälligkeit (je nach Turnus Quartale oder Monate). */
export function openFilings(today: string, filed: Record<string, string>, regel: UstRegel | boolean = false): (Filing & { overdue: boolean })[] {
  const out: (Filing & { overdue: boolean })[] = [];
  let id = quarterOfDay(REGELBESTEUERUNG_AB);
  const current = quarterOfDay(today);
  while (id.year < current.year || (id.year === current.year && id.q <= current.q)) {
    for (const f of quarterFilings(id, regel)) {
      if (filingEnd(f.key) >= today || filed[f.key]) continue;
      out.push({ ...f, overdue: today > f.due });
    }
    id = nextQuarter(id);
  }
  return out;
}

/** Rücklage-Satz: so viel vom Bruttoumsatz (inklusive Käufer-Versand) soll auf die Seite, damit die Zahllast gedeckt ist (Chris, 05.12.2026). */
export const RUECKLAGE_SATZ = 0.08;

/** Soll-Rücklage: Satz vom Bruttoumsatz seit Quartalsbeginn. */
export const sollRuecklage = (gross: number): number => r2(Math.max(0, gross) * RUECKLAGE_SATZ);

/**
 * Hochrechnung der Zahllast aufs ganze Quartal nach dem Monatsmuster des Forecasts (Umsatz je Monat des Quartals):
 * Anteil des Quartalsumsatzes, der laut Muster bis heute fällig ist (volle Monate plus der anteilige laufende Monat), gegen den bisherigen Stand.
 * Liefert null außerhalb des laufenden Quartals oder ohne Muster (dann gilt `projectQuarter`).
 */
export function projectQuarterMuster(t: QuarterTax, today: string, monthU: number[]): { factor: number; zahllast: number } | null {
  const { from, to } = quarterRange(t.id);
  if (today < from || today >= to || monthU.length !== 3) return null;
  const total = monthU.reduce((s, u) => s + Math.max(0, u), 0);
  if (!(total > 0)) return null;
  const cur = quarterMonths(t.id).findIndex((m) => today.startsWith(m));
  if (cur < 0) return null;
  const dim = new Date(Date.UTC(t.id.year, (t.id.q - 1) * 3 + cur + 1, 0)).getUTCDate();
  let done = 0;
  for (let i = 0; i < cur; i++) done += Math.max(0, monthU[i]);
  done += Math.max(0, monthU[cur]) * (Number(today.slice(8, 10)) / dim);
  if (!(done > 0)) return null;
  const factor = total / done;
  return { factor, zahllast: hochgerechneteZahllast(t, factor) };
}
