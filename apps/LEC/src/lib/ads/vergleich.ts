
/**
 * Anzeigen-Vergleich (Chris 12.12.2026): Mehrkosten oder Ersparnis des tatsächlich gelaufenen Anzeigensatzes gegen den Kalk-Satz und gegen den
 * Satz vor der LEC-Steuerung, dazu die Auswertung „Welcher Satz bringt was“. Reine Rechnung ohne Datenbank (Laden in `vergleichLoad.ts`).
 * Vorzeichen: positiv = Mehrkosten, negativ = Ersparnis. 1 Punkt Satzunterschied ≈ 1 % vom Anzeigenumsatz.
 */

/** Zahlen eines Angebots in einer Woche (eine `AdWeekRow`). */
export interface VergleichZeile {
  adImpressions: number;
  adClicks: number;
  adSold: number;
  organicSold: number;
  organicImpressions: number;
  adRevenue: number;
  adFees: number;
  /** Eingestellter Satz (Stand Wochenende) in Prozent. */
  rate: number | null;
  /** Angebotspreis in €. */
  price?: number | null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Kalk-Satz (`adFeeRate` der Kostensätze, ein Bruchteil wie 0,094) in Prozent (9,4). */
export const kalkProzent = (adFeeRate: number): number => Math.round(adFeeRate * 1000) / 10;

/** Tatsächlicher Satz in Prozent: Gebühr ÷ Anzeigenumsatz; ohne Umsatz der eingestellte Satz; null, wenn auch der fehlt. */
export function tatsaechlicherSatz(z: Pick<VergleichZeile, "adRevenue" | "adFees" | "rate">): number | null {
  if (z.adRevenue > 0) return (z.adFees / z.adRevenue) * 100;
  return z.rate;
}

/** (Satz − Referenzsatz) × Anzeigenumsatz, in €; null ohne Satz oder Referenz. Ohne Umsatz 0. */
export function deltaEuro(satz: number | null, referenz: number | null, adRevenue: number): number | null {
  if (satz === null || referenz === null || !Number.isFinite(satz) || !Number.isFinite(referenz)) return null;
  return round2(((satz - referenz) / 100) * adRevenue);
}

/**
 * Mehrkosten gegen den Kalk-Satz in €. Bei Umsatz 0 bleibt es bei 0 (es gibt keine Gebühr, also keine Mehrkosten); sonst ist
 * (Gebühr ÷ Umsatz − Kalk-Satz) × Umsatz = Gebühr − Kalk-Satz × Umsatz.
 */
export function deltaGegenKalk(z: Pick<VergleichZeile, "adRevenue" | "adFees" | "rate">, kalk: number): number | null {
  return deltaEuro(tatsaechlicherSatz(z), kalk, z.adRevenue);
}

/** Dasselbe gegen den Satz vor der LEC-Steuerung (`vorher`, Prozent); null, wenn der Artikel keinen Vorher-Satz hat. */
export function deltaGegenVorher(z: Pick<VergleichZeile, "adRevenue" | "adFees" | "rate">, vorher: number | null): number | null {
  return deltaEuro(tatsaechlicherSatz(z), vorher, z.adRevenue);
}

/** Ein Eintrag aus dem Satz-Verlauf (`AdRate`), ältester zuerst. */
export interface SatzEintrag {
  rate: number;
  prevRate: number | null;
  source: string;
}

/**
 * Satz vor der LEC-Steuerung eines Artikels: der letzte Satz vor der ersten Runden-/LEC-/Hand-Änderung (Quelle ungleich „start“); steht
 * die Änderung am Anfang des Verlaufs, ihr `prevRate`. Ohne so einen Anker: der tatsächliche Satz der ersten getrackten Woche (`ersteWoche`), sonst null.
 */
export function satzVorher(history: SatzEintrag[] | undefined, ersteWoche: number | null): number | null {
  const h = history ?? [];
  const i = h.findIndex((e) => e.source !== "start");
  if (i > 0) return h[i - 1].rate;
  if (i === 0 && h[0].prevRate !== null) return h[0].prevRate;
  return ersteWoche;
}

export interface Delta {
  kalk: number;
  vorher: number;
}

/** Summe der Mehrkosten/Ersparnis; fehlende Werte zählen 0. */
export function sumDelta(list: { kalk: number | null; vorher: number | null }[]): Delta {
  return { kalk: round2(list.reduce((a, d) => a + (d.kalk ?? 0), 0)), vorher: round2(list.reduce((a, d) => a + (d.vorher ?? 0), 0)) };
}

// ---------- Satz gegen Sichtbarkeit ----------

export interface Band {
  id: string;
  label: string;
  from: number;
  /** Obergrenze, ausschließlich (beim letzten Band einschließlich). */
  to: number;
}

export const SATZ_BAENDER: Band[] = [
  { id: "2-4", label: "2–4 %", from: 2, to: 4 },
  { id: "4-6", label: "4–6 %", from: 4, to: 6 },
  { id: "6-8", label: "6–8 %", from: 6, to: 8 },
  { id: "8-10", label: "8–10 %", from: 8, to: 10 },
  { id: "10-12", label: "10–12 %", from: 10, to: 12 },
  { id: "12-15", label: "12–15 %", from: 12, to: 15 },
];

/** Satzband zu einem eingestellten Satz; null außerhalb von 2 bis 15 %. Grenzen gehören zum oberen Band (4,0 → 4–6), 15,0 zum letzten. */
export function bandOf(rate: number | null): Band | null {
  if (rate === null || !Number.isFinite(rate)) return null;
  const last = SATZ_BAENDER[SATZ_BAENDER.length - 1];
  if (rate < SATZ_BAENDER[0].from || rate > last.to) return null;
  return SATZ_BAENDER.find((b) => rate >= b.from && rate < b.to) ?? last;
}

export interface Preisklasse {
  id: string;
  label: string;
  from: number;
  to: number;
}

export const PREISKLASSEN: Preisklasse[] = [
  { id: "u3", label: "unter 3 €", from: 0, to: 3 },
  { id: "3-6", label: "3–6 €", from: 3, to: 6 },
  { id: "6-12", label: "6–12 €", from: 6, to: 12 },
  { id: "12-25", label: "12–25 €", from: 12, to: 25 },
  { id: "25+", label: "ab 25 €", from: 25, to: Infinity },
];

/** Preisklasse zu einem Angebotspreis; null ohne Preis. 3,00 gehört zu „3–6“, 25,00 zu „ab 25“. */
export function preisklasseOf(price: number | null | undefined): Preisklasse | null {
  if (price === null || price === undefined || !Number.isFinite(price) || price < 0) return null;
  return PREISKLASSEN.find((k) => price >= k.from && price < k.to) ?? null;
}

export interface BandAuswertung {
  band: Band;
  /** Angebot-Wochen (Angebote mit Anzeigen-Impressions je Woche). */
  angebotWochen: number;
  avgImpressions: number | null;
  avgClicks: number | null;
  /** Klickrate in Prozent: Klicks ÷ Impressions. */
  klickrate: number | null;
  /** Ø verkaufte Stück (Anzeige plus organisch) je Angebot und Woche. */
  avgSold: number | null;
  /** Conversion in Prozent: Anzeigenverkäufe ÷ Anzeigenklicks. */
  conversion: number | null;
  /** Ø tatsächlicher Satz in Prozent: Σ Gebühr ÷ Σ Anzeigenumsatz. */
  tatsaechlich: number | null;
  /** Σ Gebühr ÷ Σ Anzeigenverkäufe in €. */
  gebuehrJeStueck: number | null;
}

const ratio = (a: number, b: number): number | null => (b > 0 ? a / b : null);

/**
 * Gruppiert Angebot-Wochen nach Satzband (eingestellter Satz der Woche). Nur Zeilen mit Anzeigen-Impressions zählen; `klasse` begrenzt auf eine
 * Preisklasse (Zeilen ohne Preis fallen dann heraus). Jedes Band erscheint, auch leer.
 */
export function auswertungNachSatz(rows: VergleichZeile[], klasse: string | null = null): BandAuswertung[] {
  const acc = new Map<string, { n: number; imp: number; clk: number; sold: number; adSold: number; rev: number; fees: number }>();
  for (const r of rows) {
    if (r.adImpressions <= 0) continue;
    if (klasse && preisklasseOf(r.price)?.id !== klasse) continue;
    const b = bandOf(r.rate);
    if (!b) continue;
    const a = acc.get(b.id) ?? { n: 0, imp: 0, clk: 0, sold: 0, adSold: 0, rev: 0, fees: 0 };
    a.n += 1;
    a.imp += r.adImpressions;
    a.clk += r.adClicks;
    a.sold += r.adSold + r.organicSold;
    a.adSold += r.adSold;
    a.rev += r.adRevenue;
    a.fees += r.adFees;
    acc.set(b.id, a);
  }
  return SATZ_BAENDER.map((band) => {
    const a = acc.get(band.id);
    if (!a) return { band, angebotWochen: 0, avgImpressions: null, avgClicks: null, klickrate: null, avgSold: null, conversion: null, tatsaechlich: null, gebuehrJeStueck: null };
    const pct = (x: number | null) => (x === null ? null : x * 100);
    return {
      band,
      angebotWochen: a.n,
      avgImpressions: a.imp / a.n,
      avgClicks: a.clk / a.n,
      klickrate: pct(ratio(a.clk, a.imp)),
      avgSold: a.sold / a.n,
      conversion: pct(ratio(a.adSold, a.clk)),
      tatsaechlich: pct(ratio(a.fees, a.rev)),
      gebuehrJeStueck: ratio(a.fees, a.adSold),
    };
  });
}

// ---------- Wochenliste je Artikel ----------

export interface VerlaufWoche {
  /** Montag, YYYY-MM-DD. */
  key: string;
  rate: number | null;
  tatsaechlich: number | null;
  adImpressions: number;
  organicImpressions: number;
  adClicks: number;
  klickrate: number | null;
  adSold: number;
  organicSold: number;
  adRevenue: number;
  adFees: number;
  deltaKalk: number | null;
  deltaVorher: number | null;
  /** Gesetzt bei der laufenden Woche: letzter Tag der Zahlen (YYYY-MM-DD). */
  laeuftBis?: string;
}

/** Eine Zeile der Wochenliste eines Artikels (mehrere Angebote desselben Artikels in einer Woche vorher summieren). */
export function verlaufWoche(key: string, z: VergleichZeile, kalk: number, vorher: number | null): VerlaufWoche {
  return {
    key,
    rate: z.rate,
    tatsaechlich: tatsaechlicherSatz(z),
    adImpressions: z.adImpressions,
    organicImpressions: z.organicImpressions,
    adClicks: z.adClicks,
    klickrate: z.adImpressions > 0 ? (z.adClicks / z.adImpressions) * 100 : null,
    adSold: z.adSold,
    organicSold: z.organicSold,
    adRevenue: z.adRevenue,
    adFees: z.adFees,
    deltaKalk: deltaGegenKalk(z, kalk),
    deltaVorher: deltaGegenVorher(z, vorher),
  };
}

/** Mehrere Zeilen desselben Artikels und derselben Woche zu einer: Zahlen summiert, Satz als Mittel nach Umsatz, sonst erster Satz. */
export function sumZeilen(list: VergleichZeile[]): VergleichZeile {
  const s = list.reduce(
    (a, z) => ({
      adImpressions: a.adImpressions + z.adImpressions,
      adClicks: a.adClicks + z.adClicks,
      adSold: a.adSold + z.adSold,
      organicSold: a.organicSold + z.organicSold,
      organicImpressions: a.organicImpressions + z.organicImpressions,
      adRevenue: round2(a.adRevenue + z.adRevenue),
      adFees: round2(a.adFees + z.adFees),
    }),
    { adImpressions: 0, adClicks: 0, adSold: 0, organicSold: 0, organicImpressions: 0, adRevenue: 0, adFees: 0 },
  );
  const rate = list.find((z) => z.rate !== null)?.rate ?? null;
  return { ...s, rate, price: list.find((z) => z.price != null)?.price ?? null };
}
