/**
 * Handy-Widget (Android, z. B. KWGT oder HTTP Shortcuts): reine Aufbereitung der Kennzahlen zu einer kleinen JSON-Antwort.
 * Es gehen nur Summen raus -- keine Steuer, kein Finanzamt, keine Käufer, Bestellnummern oder Adressen.
 * Die Zahlen kommen aus denselben Funktionen wie die Seiten (siehe `load.ts`); hier wird nur gerundet und formatiert.
 */

/** Summen eines Zeitraums, wie `sumOrders` (src/lib/orders/days.ts) sie liefert; nur die Felder, die das Widget braucht. */
export interface WidgetPeriodInput {
  /** Umsatz inklusive Versand, den der Käufer zahlt (Bestellseite). */
  revenue: number;
  /** DB II; null, wenn keine Bestellung einen Gewinn hat. */
  profit: number | null;
  /** DB-II-Quote (DB II / Umsatz nach Umsatzsteuer der Bestellungen mit Gewinn); null ohne Umsatz. */
  margin: number | null;
  count: number;
  /** Mindestens ein Gewinn ist mit geschätztem EK gerechnet. */
  estimated: boolean;
}

export interface WidgetPlanInput {
  /** Plan-Umsatz des ganzen Monats. */
  revenue: number;
  /** Anteil des Monats bis heute (Tag ÷ Tage im Monat). */
  share: number;
  day: number;
  daysInMonth: number;
  source: "budget" | "forecast";
}

export interface WidgetRennerInput {
  leer: number;
  entgehtWoche: number;
  baldLeer: number;
  /** Zeilen der Liste „Renner leer“, bereits nach Entgang sortiert (wie im Einkauf). */
  top: { name: string; entgehtWoche: number }[];
}

export interface WidgetInput {
  now: Date;
  heute: WidgetPeriodInput | null;
  woche: WidgetPeriodInput | null;
  monat: WidgetPeriodInput | null;
  plan: WidgetPlanInput | null;
  renner: WidgetRennerInput | null;
  /** Je Teil der Name eines fehlgeschlagenen Ladevorgangs (nur zur Diagnose, ohne Details). */
  fehler?: string[];
}

export interface WidgetPeriod {
  bestellungen: number;
  umsatz: number;
  umsatzText: string;
  /** DB II; null = offen (keine Bestellung mit EK). */
  db2: number | null;
  db2Text: string;
  /** DB-II-Quote in Prozent (eine Nachkommastelle); null ohne Umsatz. */
  quote: number | null;
  quoteText: string;
  /** Mindestens ein Wert beruht auf geschätztem EK. */
  geschaetzt: boolean;
}

export interface WidgetPlan {
  umsatzIst: number;
  umsatzIstText: string;
  planBisHeute: number;
  planBisHeuteText: string;
  /** (Ist − Plan bis heute) ÷ Plan bis heute in Prozent, auf eine Nachkommastelle; null ohne Plan. */
  abweichungProzent: number | null;
  abweichungText: string;
  planMonat: number;
  planMonatText: string;
  /** Ist ÷ Plan des ganzen Monats in Prozent. */
  anteilErreichtProzent: number | null;
  anteilErreichtText: string;
  quelle: "budget" | "forecast";
  tag: number;
  tageImMonat: number;
}

export interface WidgetRenner {
  leer: number;
  entgehtWoche: number;
  entgehtWocheText: string;
  baldLeer: number;
  top: { name: string; entgehtWoche: number; entgehtWocheText: string }[];
}

export interface WidgetAntwort {
  stand: string;
  standText: string;
  zeitraum: { heute: string; woche: string; monat: string };
  heute: WidgetPeriod | null;
  woche: WidgetPeriod | null;
  monat: WidgetPeriod | null;
  monatGegenPlan: WidgetPlan | null;
  renner: WidgetRenner | null;
  /** Teile, die nicht geladen werden konnten (dann ist der Teil null). */
  fehlerTeile: string[];
}

const cent = (n: number): number => Math.round(n * 100) / 100;
const eins = (n: number): number => Math.round(n * 10) / 10;
const MINUS = "−";

const euroFmt = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });

/** Ganze Euro mit Tausenderpunkt: „1.234 €“, negativ mit echtem Minus. */
export function euroText(n: number): string {
  const r = Math.round(n);
  return `${r < 0 ? MINUS : ""}${euroFmt.format(Math.abs(r))} €`;
}

/** Prozent ohne Nachkomma: „29 %“. */
export function prozentText(p: number): string {
  const r = Math.round(p);
  return `${r < 0 ? MINUS : ""}${Math.abs(r)} %`;
}

/** Prozent mit Vorzeichen: „+16 %“, „−4 %“, „±0 %“. */
export function prozentMitVorzeichen(p: number): string {
  const r = Math.round(p);
  if (r === 0) return "±0 %";
  return `${r > 0 ? "+" : MINUS}${Math.abs(r)} %`;
}

const berlinStand = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** „06.12. 08:14“ in Berliner Zeit. */
export function standText(now: Date): string {
  const p = Object.fromEntries(berlinStand.formatToParts(now).map((x) => [x.type, x.value]));
  return `${p.day}.${p.month}. ${p.hour}:${p.minute}`;
}

const berlinTag = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" });
const tagKurz = (key: string): string => `${key.slice(8, 10)}.${key.slice(5, 7)}.`;

/** Berliner Kalendertag (JJJJ-MM-TT) zu einem Zeitpunkt; dieselbe Rechnung wie `dayKey` in orders/days.ts. */
function berlinKey(d: Date): string {
  return berlinTag.format(d);
}

/** Montag der Kalenderwoche zu einem Tagesschlüssel (wie `weekStartKey` in orders/days.ts). */
function montag(key: string): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

function periode(p: WidgetPeriodInput | null): WidgetPeriod | null {
  if (!p) return null;
  const quote = p.profit !== null && p.margin !== null ? eins(p.margin * 100) : null;
  return {
    bestellungen: p.count,
    umsatz: cent(p.revenue),
    umsatzText: euroText(p.revenue),
    db2: p.profit !== null ? cent(p.profit) : null,
    db2Text: p.profit !== null ? euroText(p.profit) : "–",
    quote,
    quoteText: quote !== null ? prozentText(quote) : "–",
    geschaetzt: p.estimated,
  };
}

function plan(ist: WidgetPeriodInput | null, p: WidgetPlanInput | null): WidgetPlan | null {
  if (!p || !ist || !(p.revenue > 0)) return null;
  const bisHeute = p.revenue * p.share;
  const abw = bisHeute > 0 ? ((ist.revenue - bisHeute) / bisHeute) * 100 : null;
  const anteil = (ist.revenue / p.revenue) * 100;
  return {
    umsatzIst: cent(ist.revenue),
    umsatzIstText: euroText(ist.revenue),
    planBisHeute: cent(bisHeute),
    planBisHeuteText: euroText(bisHeute),
    abweichungProzent: abw !== null ? eins(abw) : null,
    abweichungText: abw !== null ? prozentMitVorzeichen(abw) : "–",
    planMonat: cent(p.revenue),
    planMonatText: euroText(p.revenue),
    anteilErreichtProzent: eins(anteil),
    anteilErreichtText: prozentText(anteil),
    quelle: p.source,
    tag: p.day,
    tageImMonat: p.daysInMonth,
  };
}

function renner(r: WidgetRennerInput | null): WidgetRenner | null {
  if (!r) return null;
  const top = [...r.top]
    .sort((a, b) => b.entgehtWoche - a.entgehtWoche || a.name.localeCompare(b.name, "de"))
    .slice(0, 3)
    .map((z) => ({ name: z.name, entgehtWoche: cent(z.entgehtWoche), entgehtWocheText: euroText(z.entgehtWoche) }));
  return { leer: r.leer, entgehtWoche: cent(r.entgehtWoche), entgehtWocheText: euroText(r.entgehtWoche), baldLeer: r.baldLeer, top };
}

/**
 * Baut die Widget-Antwort.
 * Zeiträume wie auf der Bestellseite: „Woche“ = Kalenderwoche ab Montag (`weekStartKey`), „Monat“ = ab dem 1. des laufenden Monats, jeweils bis jetzt (Berliner Zeit).
 */
export function baueWidget(input: WidgetInput): WidgetAntwort {
  const key = berlinKey(input.now);
  const wk = montag(key);
  const monatsAnfang = `${key.slice(0, 7)}-01`;
  const monat = periode(input.monat);
  return {
    stand: input.now.toISOString(),
    standText: standText(input.now),
    zeitraum: {
      heute: tagKurz(key),
      woche: wk === key ? `Kalenderwoche ab Mo ${tagKurz(wk)}` : `Kalenderwoche, Mo ${tagKurz(wk)} bis ${tagKurz(key)}`,
      monat: monatsAnfang === key ? tagKurz(key) : `${tagKurz(monatsAnfang)} bis ${tagKurz(key)}`,
    },
    heute: periode(input.heute),
    woche: periode(input.woche),
    monat,
    monatGegenPlan: plan(input.monat, input.plan),
    renner: renner(input.renner),
    fehlerTeile: input.fehler ?? [],
  };
}

/** Kurze mehrzeilige Textfassung für einfache Widget-Apps (`?f=text`). */
export function widgetAlsText(w: WidgetAntwort): string {
  const zeile = (name: string, p: WidgetPeriod | null) => (p ? `${name}: ${p.umsatzText} · DB II ${p.db2Text} (${p.quoteText})` : `${name}: –`);
  const out = [zeile("Heute", w.heute), zeile("Woche", w.woche), zeile("Monat", w.monat)];
  const pl = w.monatGegenPlan;
  if (pl) out.push(`Plan: ${pl.abweichungText} (Soll ${pl.planBisHeuteText}, Monat ${pl.planMonatText}, ${pl.anteilErreichtText} erreicht)`);
  const r = w.renner;
  if (r) {
    out.push(`Renner leer: ${r.leer} (entgeht ${r.entgehtWocheText}/Wo), bald leer: ${r.baldLeer}`);
    r.top.forEach((z, i) => out.push(`${i + 1}. ${z.name} ${z.entgehtWocheText}/Wo`));
  } else out.push("Renner leer: –");
  out.push(`Stand ${w.standText}`);
  return out.join("\n");
}
