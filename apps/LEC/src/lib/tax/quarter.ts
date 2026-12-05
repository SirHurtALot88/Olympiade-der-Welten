/**
 * Umsatzsteuer je Quartal (Steuer-Reiter, Chris 05.12.2026).
 *
 * Ab 01.01.2027 Regelbesteuerung, alles mit 19 % (keine Differenzbesteuerung, Entscheidung 05.12.2026: Billbee kann §25a nur je
 * Bestellung, Lexware Office gar nicht; Ausbau frühestens 2028). Voranmeldung vierteljährlich, fällig am 10. nach Quartalsende
 * (fällt der auf Samstag, Sonntag oder einen bundesweiten Feiertag, am nächsten Werktag, § 108 Abs. 3 AO).
 *
 * Reine Rechnung ohne Datenbank, damit sie testbar ist; Laden in ./load.ts.
 */

export const REGEL_START = "2027-01-01";
export const RATE = 0.19;
/** Steueranteil in einem Bruttobetrag mit 19 %: 19/119. */
export const IN_GROSS = RATE / (1 + RATE);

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
export const isRegel = (id: QuarterId): boolean => quarterRange(id).to >= REGEL_START;

/** Eine Bestellung, wie die Steuer sie braucht (aus der Bestellansicht). */
export interface TaxOrder {
  day: string;
  /** Artikel brutto, ohne Versand. */
  revenue: number;
  /** Versand, den der Käufer zahlt (gehört zum Entgelt). */
  shipping: number;
  /** eBay-Gebühr und Anzeigen, brutto mit 19 % (Schätzung aus dem Kostenmodell). */
  ebayFees: number;
  country: string | null;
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
  vorsteuer: { kind: VoucherKind | "ebay-schaetzung"; label: string; amount: number }[];
  zahllast: number;
  /** Umsätze in Drittländer (mit 19 % gerechnet, steuerfrei nur mit Ausfuhrnachweis). */
  drittland: { orders: number; gross: number };
  /** EU-Privatkunden in diesem Quartal (Summe fürs Jahr in `euYear`). */
  eu: { orders: number; gross: number };
  months: MonthTax[];
}

export function computeQuarter(id: QuarterId, orders: TaxOrder[], vouchers: TaxVoucherInput[]): QuarterTax {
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
  for (const v of vs) {
    if (v.kind === "entnahme") {
      entnahmeBase += v.amount;
      entnahmeUst += v.amount * (v.rate / 100);
    } else byKind.set(v.kind, (byKind.get(v.kind) ?? 0) + vstOf(v));
  }
  // eBay-Gebühren: aus der echten Monatsrechnung, sonst aus den Bestellungen geschätzt.
  let ebayEstimate = 0;
  for (const o of os) if (!ebayVoucherMonths.has(o.day.slice(0, 7))) ebayEstimate += o.ebayFees * IN_GROSS;

  const gross = os.reduce((s, o) => s + o.revenue + o.shipping, 0);
  const salesNet = gross / (1 + RATE);
  const ust = gross * IN_GROSS + entnahmeUst;
  const vorsteuer = [
    ...VOUCHER_KINDS.filter((k) => k.kind !== "entnahme" && (byKind.get(k.kind) ?? 0) > 0).map((k) => ({ kind: k.kind, label: k.label, amount: r2(byKind.get(k.kind)!) })),
    ...(ebayEstimate > 0 ? [{ kind: "ebay-schaetzung" as const, label: "eBay-Gebühren (geschätzt aus den Bestellungen)", amount: r2(ebayEstimate) }] : []),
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
    drittland: sumOf(os.filter((o) => region(o) === "drittland")),
    eu: sumOf(os.filter((o) => region(o) === "eu")),
    months: months.map((m) => {
      const mo = os.filter((o) => o.day.startsWith(m));
      const mv = vs.filter((v) => v.day.startsWith(m));
      const g = mo.reduce((s, o) => s + o.revenue + o.shipping, 0);
      const est = ebayVoucherMonths.has(m) ? 0 : mo.reduce((s, o) => s + o.ebayFees * IN_GROSS, 0);
      const vst = mv.filter((v) => v.kind !== "entnahme").reduce((s, v) => s + vstOf(v), 0) + est;
      const eUst = mv.filter((v) => v.kind === "entnahme").reduce((s, v) => s + v.amount * (v.rate / 100), 0);
      return { month: m, orders: mo.length, gross: r2(g), ust: r2(g * IN_GROSS + eUst), vorsteuer: r2(vst), ebayEstimated: est > 0 };
    }),
  };
}

/** Lineare Hochrechnung aufs ganze Quartal (nach vergangenen Tagen), für die Rücklage im laufenden Quartal. */
export function projectQuarter(t: QuarterTax, today: string): { factor: number; zahllast: number } | null {
  const { from, to } = quarterRange(t.id);
  if (today < from || today >= to) return null;
  const total = (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000 + 1;
  const passed = (Date.parse(`${today}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000 + 1;
  const factor = total / Math.max(1, passed);
  return { factor, zahllast: r2(t.zahllast * factor) };
}

/** Offene Voranmeldungen: abgelaufene Regel-Quartale ohne „abgegeben“-Vermerk, mit Fälligkeit. */
export function openFilings(today: string, filed: Record<string, string>, dfv = false): { id: QuarterId; due: string; overdue: boolean }[] {
  const out: { id: QuarterId; due: string; overdue: boolean }[] = [];
  let id = quarterOfDay(REGEL_START);
  const current = quarterOfDay(today);
  while (id.year < current.year || (id.year === current.year && id.q < current.q)) {
    if (!filed[quarterKey(id)]) {
      const due = dueDay(id, dfv);
      out.push({ id, due, overdue: today > due });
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
  return { factor, zahllast: r2(t.zahllast * factor) };
}
