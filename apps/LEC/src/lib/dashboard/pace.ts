/**
 * Verkaufstempo je Monat aus den ECHTEN Einzelverkaeufen (Datum + Menge), mit abklingender Gewichtung:
 * juengere Verkaeufe zaehlen mehr, aelteste noch mit. Das ist realistischer als ein starres 90-Tage-Fenster
 * (ein einzelner Verkauf ergab bei 10 Verkaeufen im Jahr "12 Monate Reichweite") und als der Jahresschnitt allein
 * (uebersieht anziehenden oder abflauenden Absatz).
 *
 * Schaetzer fuer konstante Rate ueber `spanDays`: rate/Tag = Σ menge·e^(−λ·alter) · λ / (1 − e^(−λ·span)),
 * λ = ln2 / Halbwertszeit. Bei gleichmaessigem Absatz kommt der Jahresschnitt heraus.
 */
export function weightedMonthlyPace(
  sales: { soldAt: Date; qty: number }[],
  now: Date,
  opts: { halfLifeDays?: number; spanDays?: number } = {}
): number {
  const half = opts.halfLifeDays ?? 180;
  const span = opts.spanDays ?? 365;
  const lambda = Math.LN2 / half;
  let sum = 0;
  for (const s of sales) {
    const age = (now.getTime() - s.soldAt.getTime()) / 86_400_000;
    if (age < 0 || age > span || !(s.qty > 0)) continue;
    sum += s.qty * Math.exp(-lambda * age);
  }
  const perDay = (sum * lambda) / (1 - Math.exp(-lambda * span));
  return perDay * 30.4375;
}

/**
 * Gemeinsames Verkaufstempo je Monat für „reicht X Monate“ (Artikelseite), Nachbestell-Menge und „bald leer“ (Einkauf): das gewichtete Tempo
 * (jüngere Verkäufe zählen mehr), hochgerechnet auf die Tage MIT Bestand. Waren die Karten zwischendurch ausverkauft, wurde in der Zeit
 * nichts verkauft, obwohl Nachfrage da war; das Jahr durch 365 zu teilen drückte das Tempo und verlängerte die Reichweite.
 * Die Hochrechnung ist auf höchstens das Doppelte gedeckelt (`maxHochrechnung`, Chris 15.12.: „20 Stk nachbestellen bei 3 VK in 90 T?“):
 * bei wenigen Bestandstagen (oder lückenhaften Bestandsbewegungen) machte der alte Faktor bis 12 aus 5 Verkäufen im Jahr 7 Stück je Monat.
 */
export const TEMPO_REGELN = {
  /** Höchstens so stark wird auf die Tage mit Bestand hochgerechnet (2 = Tempo höchstens doppelt so hoch wie über das ganze Jahr). */
  maxHochrechnung: 2,
} as const;

export function verkaufstempoMonat(
  sales: { soldAt: Date; qty: number }[],
  bestandTage: number,
  now: Date,
  opts: { spanDays?: number; maxHochrechnung?: number } = {}
): number {
  const span = opts.spanDays ?? 365;
  const maxFaktor = Math.max(1, opts.maxHochrechnung ?? TEMPO_REGELN.maxHochrechnung);
  const faktor = Math.min(maxFaktor, span / Math.max(Math.min(bestandTage, span), 1));
  return weightedMonthlyPace(sales, now, { spanDays: span }) * faktor;
}
