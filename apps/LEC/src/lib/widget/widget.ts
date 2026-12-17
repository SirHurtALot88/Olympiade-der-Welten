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
  top: { name: string; entgehtWoche: number; id?: string | null; cardmarketUrl?: string | null }[];
}

/** Offene Bestellungen, die noch zu verschicken sind (Definition: `ladeVersandOffen` in load.ts). */
export interface WidgetVersandInput {
  offen: number;
  /** Bestelldatum (ISO) der ältesten offenen Bestellung; null ohne offene. */
  aeltestePlacedAt: string | null;
}

export interface WidgetInput {
  now: Date;
  heute: WidgetPeriodInput | null;
  woche: WidgetPeriodInput | null;
  monat: WidgetPeriodInput | null;
  plan: WidgetPlanInput | null;
  renner: WidgetRennerInput | null;
  /** Umsatz je Berliner Kalendertag (Schlüssel JJJJ-MM-TT, Umsatz inkl. Käufer-Versand wie `monat`); fehlender Tag = 0. null = nicht geladen. */
  tageUmsatz?: Record<string, number> | null;
  versand?: WidgetVersandInput | null;
  /** Umsatzstärkste Artikel im laufenden Monat, bereits sortiert (`topSellersThisMonthByRevenue`), Name wie im Einkauf. */
  topSeller?: { name: string; stueck: number; umsatz: number; id?: string | null }[] | null;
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
  /** link: Artikel in LEC (Sortiment mit geöffnetem Artikel, dort weiter zu Cardmarket); null ohne Artikel. */
  top: { name: string; entgehtWoche: number; entgehtWocheText: string; link: string | null; cardmarketUrl: string | null }[];
}

export interface WidgetTage {
  /** Plan des ganzen Monats ÷ Tage im Monat; null ohne Plan. */
  planJeTag: number | null;
  /** Größter Tageswert oder planJeTag (Bezugsgröße für die Balken). */
  max: number;
  werte: { tag: number; umsatz: number; zukunft: boolean }[];
  /** Je Tag Prozent von `max` (0 bis 100, gerundet), gleiche Reihenfolge wie `werte`. */
  balken: number[];
  /** planJeTag in Prozent von max; null ohne Plan. */
  planProzent: number | null;
}

export interface WidgetVersand {
  offen: number;
  /** Ganze Tage seit dem Bestelldatum der ältesten offenen Bestellung; null ohne offene. */
  aeltesteSeitTagen: number | null;
  /** „heute“, „seit gestern“, „seit 3 Tagen“, „–“. */
  aeltesteText: string;
}

export interface WidgetTopSeller {
  name: string;
  stueck: number;
  umsatz: number;
  /** Umsatz im Monat, „86 €“. */
  wertText: string;
  /** Wie `wertText`: die App bis Version 1.2 zeigt dieses Feld rechts in der Zeile an. */
  stueckText: string;
  /** Artikel in LEC, null ohne Artikel. */
  link: string | null;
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
  tage: WidgetTage | null;
  versand: WidgetVersand | null;
  topSeller: WidgetTopSeller[] | null;
  /** Überschrift der Top-Seller, „Top-Seller Dezember · Umsatz“ (App ab 1.3). */
  topSellerTitel: string;
  /** Absolute Pfade für Tipp-Ziele (KWGT setzt den Host davor). */
  links: { lec: string; bestellungen: string; einkauf: string; forecast: string };
  /** Teile, die nicht geladen werden konnten (dann ist der Teil null). */
  fehlerTeile: string[];
}

/** Artikel in LEC: Sortiment mit geöffnetem Artikel (dort „Bei Cardmarket prüfen“). */
export function artikelLink(id: string | null | undefined): string | null {
  return id ? `/sortiment?artikel=${encodeURIComponent(id)}` : null;
}

const cent = (n: number): number => Math.round(n * 100) / 100;
const eins = (n: number): number => Math.round(n * 10) / 10;
/** ASCII-Minus (Widget-Schriften kennen U+2212 nicht überall). */
const MINUS = "-";

const euroFmt = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });

/** Ganze Euro mit Tausenderpunkt: „1.234 €“, negativ mit ASCII-Minus. */
export function euroText(n: number): string {
  const r = Math.round(n);
  return `${r < 0 ? MINUS : ""}${euroFmt.format(Math.abs(r))} €`;
}

const centFmt = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Kleine Beträge (unter 10 €) mit Cent, sonst ganze Euro: „0,15 €“, „5,25 €“, „12 €“. Für entgangenen Gewinn je Woche. */
export function kleinEuroText(n: number): string {
  if (Math.abs(n) >= 10) return euroText(n);
  const r = cent(n);
  return `${r < 0 ? MINUS : ""}${centFmt.format(Math.abs(r))} €`;
}

/** Prozent ohne Nachkomma: „29 %“. */
export function prozentText(p: number): string {
  const r = Math.round(p);
  return `${r < 0 ? MINUS : ""}${Math.abs(r)} %`;
}

/** Prozent mit Vorzeichen: „+16 %“, „-4 %“, „±0 %“. */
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
const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const tagKurz = (key: string): string => `${key.slice(8, 10)}.${key.slice(5, 7)}.`;

/** Berliner Kalendertag (JJJJ-MM-TT) zu einem Zeitpunkt; dieselbe Rechnung wie `dayKey` in orders/days.ts. */
function berlinKey(d: Date): string {
  return berlinTag.format(d);
}

/** Erster Tag der letzten 7 Tage inklusive heute (wie `last7StartKey` in orders/days.ts). */
function montag(key: string): string {
  // Chris, 17.12.2026: „Woche“ = letzte 7 Tage inklusive heute (wie eBay), nicht Kalenderwoche.
  const x = new Date(`${key}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() - 6);
  return x.toISOString().slice(0, 10);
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
    .slice(0, 5)
    .map((z) => ({ name: z.name, entgehtWoche: cent(z.entgehtWoche), entgehtWocheText: kleinEuroText(z.entgehtWoche), link: artikelLink(z.id), cardmarketUrl: z.cardmarketUrl ?? null }));
  return { leer: r.leer, entgehtWoche: cent(r.entgehtWoche), entgehtWocheText: kleinEuroText(r.entgehtWoche), baldLeer: r.baldLeer, top };
}

export function tageImMonatVon(key: string): number {
  return new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0)).getUTCDate();
}

function tage(key: string, umsatz: Record<string, number> | null | undefined, p: WidgetPlanInput | null): WidgetTage | null {
  if (!umsatz) return null;
  const n = tageImMonatVon(key);
  const ym = key.slice(0, 7);
  const planJeTag = p && p.revenue > 0 ? cent(p.revenue / n) : null;
  const werte = Array.from({ length: n }, (_, i) => {
    const tag = i + 1;
    const k = `${ym}-${String(tag).padStart(2, "0")}`;
    const zukunft = k > key;
    return { tag, umsatz: zukunft ? 0 : cent(umsatz[k] ?? 0), zukunft };
  });
  const max = Math.max(planJeTag ?? 0, ...werte.map((w) => w.umsatz));
  const prozent = (v: number) => (max > 0 ? Math.min(100, Math.max(0, Math.round((v / max) * 100))) : 0);
  return { planJeTag, max, werte, balken: werte.map((w) => prozent(w.umsatz)), planProzent: planJeTag !== null ? prozent(planJeTag) : null };
}

function tageZwischen(vonKey: string, bisKey: string): number {
  return Math.max(0, Math.round((Date.parse(`${bisKey}T12:00:00Z`) - Date.parse(`${vonKey}T12:00:00Z`)) / 86_400_000));
}

function versand(key: string, v: WidgetVersandInput | null | undefined): WidgetVersand | null {
  if (!v) return null;
  if (v.offen <= 0 || !v.aeltestePlacedAt) return { offen: 0, aeltesteSeitTagen: null, aeltesteText: "–" };
  const t = tageZwischen(berlinKey(new Date(v.aeltestePlacedAt)), key);
  return { offen: v.offen, aeltesteSeitTagen: t, aeltesteText: t === 0 ? "heute" : t === 1 ? "seit gestern" : `seit ${t} Tagen` };
}

/**
 * Baut die Widget-Antwort.
 * Zeiträume wie auf der Bestellseite: „Woche“ = letzte 7 Tage inklusive heute, „Monat“ = ab dem 1. des laufenden Monats, jeweils bis jetzt (Berliner Zeit).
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
      woche: `Letzte 7 Tage, ${tagKurz(wk)} bis ${tagKurz(key)}`,
      monat: monatsAnfang === key ? tagKurz(key) : `${tagKurz(monatsAnfang)} bis ${tagKurz(key)}`,
    },
    heute: periode(input.heute),
    woche: periode(input.woche),
    monat,
    monatGegenPlan: plan(input.monat, input.plan),
    renner: renner(input.renner),
    tage: tage(key, input.tageUmsatz, input.plan),
    versand: versand(key, input.versand),
    topSeller: input.topSeller ? input.topSeller.map((z) => ({ name: z.name, stueck: z.stueck, umsatz: cent(z.umsatz), wertText: euroText(z.umsatz), stueckText: euroText(z.umsatz), link: artikelLink(z.id) })) : null,
    topSellerTitel: `Top-Seller ${MONATE[Number(key.slice(5, 7)) - 1]} · Umsatz`,
    links: { lec: "/", bestellungen: "/bestellungen", einkauf: "/einkauf", forecast: "/forecast" },
    fehlerTeile: input.fehler ?? [],
  };
}

/** Kurze mehrzeilige Textfassung für einfache Widget-Apps (`?f=text`). */
export function widgetAlsText(w: WidgetAntwort): string {
  const zeile = (name: string, p: WidgetPeriod | null) => (p ? `${name}: ${p.umsatzText} · DB II ${p.db2Text} (${p.quoteText})` : `${name}: –`);
  const out = [zeile("Heute", w.heute), zeile("7 Tage", w.woche), zeile("Monat", w.monat)];
  const pl = w.monatGegenPlan;
  if (pl) out.push(`Plan: ${pl.abweichungText} (Soll ${pl.planBisHeuteText}, Monat ${pl.planMonatText}, ${pl.anteilErreichtText} erreicht)`);
  const r = w.renner;
  if (r) {
    out.push(`Renner leer: ${r.leer} (entgeht ${r.entgehtWocheText}/Wo), bald leer: ${r.baldLeer}`);
    r.top.forEach((z, i) => out.push(`${i + 1}. ${z.name} ${z.entgehtWocheText}/Wo`));
  } else out.push("Renner leer: –");
  if (w.versand) out.push(w.versand.offen > 0 ? `Zu verschicken: ${w.versand.offen} (${w.versand.aeltesteText})` : "Zu verschicken: 0");
  if (w.topSeller && w.topSeller.length > 0) {
    out.push(`${w.topSellerTitel}:`);
    w.topSeller.forEach((z, i) => out.push(`${i + 1}. ${z.name} ${z.wertText}`));
  }
  out.push(`Stand ${w.standText}`);
  return out.join("\n");
}
