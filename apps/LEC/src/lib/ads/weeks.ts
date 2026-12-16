import { dayKey, startOfBerlinDay, weekStartKey } from "../orders/days";
import { RATE_START } from "./step";

/**
 * Wochen-Tracking der Anzeigen (Chris 12.12.2026): „diesen Artikel habe ich verändert, das war der durchschnittliche Anzeigensatz, höchster, niedrigster,
 * das gab es an Impressions ... immer wochenweise.“ Reine Rechnung ohne Datenbank und ohne Netz: Wochengrenzen (Montag bis Sonntag, Berliner Zeit),
 * Kennzahlen und der regelbasierte Auswertungstext. Laden in `weeksLoad.ts`, Abruf in `weekSync.ts`.
 */

const DAY_MS = 86_400_000;
/** So viele abgeschlossene Wochen werden höchstens nachgeholt. */
export const WEEKS_BACK = 4;
/** Einbruch der Impressions, ab dem die Auswertung warnt (nach einer Senkung). */
export const WEEK_IMPRESSION_DROP = 0.3;
/** Unter so vielen Impressions in der Vorwoche warnt die Auswertung nicht (zu wenig Zahlen). */
export const WEEK_MIN_IMPRESSIONS_ARTICLE = 100;
export const WEEK_MIN_IMPRESSIONS_GROUP = 500;

export const addDays = (key: string, n: number): string => new Date(Date.parse(`${key}T12:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

/** Montag der abgeschlossenen Vorwoche (Berliner Zeit) zu `now`. */
export function lastCompleteWeekStart(now: Date): string {
  return addDays(weekStartKey(dayKey(now.toISOString())), -7);
}

/** Die abgeschlossenen Wochen der letzten `max` Wochen, die noch nicht gespeichert sind (Montage als YYYY-MM-DD, älteste zuerst). */
export function missingWeekStarts(now: Date, have: Iterable<string>, max: number = WEEKS_BACK): string[] {
  const got = new Set(have);
  const last = lastCompleteWeekStart(now);
  const out: string[] = [];
  for (let i = max - 1; i >= 0; i--) {
    const w = addDays(last, -7 * i);
    if (!got.has(w)) out.push(w);
  }
  return out;
}

export interface WeekRange {
  /** Montag, 12:00 UTC (Konvention der eBay-Abrufe: Tageswerte als 12:00 UTC). */
  from: Date;
  /** Sonntag, 12:00 UTC. */
  to: Date;
  /** Montag 00:00 Berliner Zeit. */
  startsAt: Date;
  /** Folgender Montag 00:00 Berliner Zeit (exklusiv). */
  endsAt: Date;
}

export function weekRange(start: string): WeekRange {
  return {
    from: new Date(`${start}T12:00:00Z`),
    to: new Date(`${addDays(start, 6)}T12:00:00Z`),
    startsAt: startOfBerlinDay(start),
    endsAt: startOfBerlinDay(addDays(start, 7)),
  };
}

/** ISO-Kalenderwoche zum Montag. */
export function isoWeek(start: string): number {
  const d = new Date(`${start}T12:00:00Z`);
  const th = new Date(d.getTime() + 3 * DAY_MS); // Donnerstag der Woche
  const jan1 = Date.UTC(th.getUTCFullYear(), 0, 1);
  return Math.floor((th.getTime() - jan1) / (7 * DAY_MS)) + 1;
}

const dm = (k: string) => `${k.slice(8, 10)}.${k.slice(5, 7)}.`;
/** „KW 49 (30.11.–06.12.2026)“ */
export function weekLabel(start: string): string {
  const end = addDays(start, 6);
  return `KW ${isoWeek(start)} (${dm(start)}–${dm(end)}${end.slice(0, 4)})`;
}

export interface RateStep {
  rate: number;
  since: Date;
  reason: string | null;
}

/** Eingestellter Satz zu einem Zeitpunkt: neuester Eintrag bis dahin, sonst der Startsatz. `history` ältester zuerst. */
export function rateAt(history: RateStep[] | undefined, at: Date): number {
  let rate = RATE_START;
  for (const h of history ?? []) {
    if (h.since.getTime() <= at.getTime()) rate = h.rate;
    else break;
  }
  return rate;
}

/** Zeitgewichteter Mittelwert des eingestellten Satzes im Zeitraum [from, to) in Prozent (Satz zu jedem Zeitpunkt wie `rateAt`); ohne Dauer der Satz zu `from`. */
export function meanRate(history: RateStep[] | undefined, from: Date, to: Date): number {
  const a = from.getTime();
  const b = to.getTime();
  if (b <= a) return rateAt(history, from);
  const cuts = [a, ...(history ?? []).map((h) => h.since.getTime()).filter((t) => t > a && t < b), b];
  let sum = 0;
  for (let i = 0; i < cuts.length - 1; i++) sum += rateAt(history, new Date(cuts[i])) * (cuts[i + 1] - cuts[i]);
  return sum / (b - a);
}

export interface RateChange {
  articleId: string;
  from: number;
  to: number;
  reason: string | null;
  /** Berliner Tag der letzten Änderung in der Woche. */
  day: string;
}

/** Artikel mit Satzänderung in der Woche (netto: Satz am Wochenanfang gegen Satz am Wochenende; Hin-und-zurück zählt nicht). */
export function rateChangesInWeek(history: Map<string, RateStep[]>, range: Pick<WeekRange, "startsAt" | "endsAt">): RateChange[] {
  const out: RateChange[] = [];
  for (const [articleId, h] of history) {
    const inWeek = h.filter((e) => e.since.getTime() >= range.startsAt.getTime() && e.since.getTime() < range.endsAt.getTime());
    if (inWeek.length === 0) continue;
    const from = rateAt(h, new Date(range.startsAt.getTime() - 1));
    const to = rateAt(h, new Date(range.endsAt.getTime() - 1));
    if (from === to) continue;
    const last = inWeek[inWeek.length - 1];
    out.push({ articleId, from, to, reason: last.reason, day: dayKey(last.since.toISOString()) });
  }
  return out.sort((a, b) => a.articleId.localeCompare(b.articleId));
}

/** Zahlen einer Woche (Summe oder ein Angebot). */
export interface WeekStats {
  adImpressions: number;
  adClicks: number;
  adSold: number;
  organicSold: number;
  organicImpressions: number;
  adRevenue: number;
  adFees: number;
}

export const EMPTY_STATS: WeekStats = { adImpressions: 0, adClicks: 0, adSold: 0, organicSold: 0, organicImpressions: 0, adRevenue: 0, adFees: 0 };

const round2 = (n: number) => Math.round(n * 100) / 100;

export function addStats(a: WeekStats, b: WeekStats): WeekStats {
  return {
    adImpressions: a.adImpressions + b.adImpressions,
    adClicks: a.adClicks + b.adClicks,
    adSold: a.adSold + b.adSold,
    organicSold: a.organicSold + b.organicSold,
    organicImpressions: a.organicImpressions + b.organicImpressions,
    adRevenue: round2(a.adRevenue + b.adRevenue),
    adFees: round2(a.adFees + b.adFees),
  };
}

export const sumStats = (list: WeekStats[]): WeekStats => list.reduce(addStats, EMPTY_STATS);

/** Tatsächlicher Satz in Prozent: Gebühr ÷ Anzeigenumsatz; null ohne Umsatz. */
export const actualRate = (s: Pick<WeekStats, "adRevenue" | "adFees">): number | null => (s.adRevenue > 0 ? (s.adFees / s.adRevenue) * 100 : null);
/** Klickrate der Anzeigen in Prozent; null ohne Impressions. */
export const clickRate = (s: Pick<WeekStats, "adImpressions" | "adClicks">): number | null => (s.adImpressions > 0 ? (s.adClicks / s.adImpressions) * 100 : null);
/** Anzeigenumsatz ÷ Anzeigengebühr; null ohne Gebühr. */
export const roasOf = (s: Pick<WeekStats, "adRevenue" | "adFees">): number | null => (s.adFees > 0 ? s.adRevenue / s.adFees : null);
export const totalSold = (s: Pick<WeekStats, "adSold" | "organicSold">): number => s.adSold + s.organicSold;

/** Veränderung in Prozent gegen eine Vergleichszahl; null, wenn die Vergleichszahl 0 oder fehlt. */
export function pctChange(now: number, before: number | null | undefined): number | null {
  if (before === null || before === undefined || before === 0) return null;
  return ((now - before) / before) * 100;
}

/** Eingestellte Sätze der Angebote mit Anzeigen-Impressions: kleinster, größter und Mittel; null ohne Zeile. */
export function setRateStats(rows: { rate: number | null; adImpressions: number }[]): { min: number | null; max: number | null; avg: number | null } {
  const rates = rows.filter((r) => r.adImpressions > 0 && r.rate !== null).map((r) => r.rate as number);
  if (rates.length === 0) return { min: null, max: null, avg: null };
  return { min: Math.min(...rates), max: Math.max(...rates), avg: Math.round((rates.reduce((a, b) => a + b, 0) / rates.length) * 100) / 100 };
}

// ---------- Auswertungstext ----------

const nf = (n: number, d = 0) => n.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
const eur = (n: number) => `${nf(n, 2)} €`;
const sign = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "±");
const pctTxt = (p: number | null) => (p === null ? "" : ` (${sign(p)}${nf(Math.abs(p), 0)} %)`);
const ppTxt = (a: number | null, b: number | null) => (a === null || b === null ? "" : ` (Vorwoche ${nf(b, 1)} %)`);

/** Ein geänderter Artikel mit seinen Zahlen in der Vorwoche und in dieser Woche. */
export interface ChangeEffect {
  articleId: string;
  name: string;
  from: number;
  to: number;
  reason: string | null;
  before: WeekStats | null;
  after: WeekStats | null;
}

interface Group {
  items: ChangeEffect[];
  withData: ChangeEffect[];
  before: WeekStats;
  after: WeekStats;
}

function group(items: ChangeEffect[]): Group {
  const withData = items.filter((c) => c.before && c.after);
  return { items, withData, before: sumStats(withData.map((c) => c.before as WeekStats)), after: sumStats(withData.map((c) => c.after as WeekStats)) };
}

function groupLine(label: string, g: Group): string {
  const avgStep = g.items.reduce((a, c) => a + (c.to - c.from), 0) / g.items.length;
  const head = `${label} (${g.items.length} Artikel, Ø ${sign(avgStep)}${nf(Math.abs(avgStep), 1)} Punkte)`;
  if (g.withData.length === 0) return `${head}: keine Zahlen in beiden Wochen.`;
  const impP = pctChange(g.after.adImpressions, g.before.adImpressions);
  const part = `Impressions ${nf(g.before.adImpressions)} → ${nf(g.after.adImpressions)}${pctTxt(impP)}, verkauft ${nf(totalSold(g.before))} → ${nf(totalSold(g.after))}, Gebühr ${eur(g.before.adFees)} → ${eur(g.after.adFees)}`;
  return `${head}, nur ${g.withData.length} mit Zahlen in beiden Wochen: ${part}.`;
}

export interface ReviewInput {
  week: WeekStats;
  prev: WeekStats | null;
  /** Wochenbeginn (YYYY-MM-DD), nur für den Text. */
  weekStart: string;
  changes: ChangeEffect[];
}

/**
 * Wöchentliche Auswertung, regelbasiert (kein KI-Aufruf): 3 bis 6 Stichpunkte. Gesamtentwicklung, Wirkung der geänderten Artikel
 * (Vorwoche gegen diese Woche, getrennt nach gesenkt und angehoben) und Auffälligkeiten (Impressions-Einbruch über 30 % nach Senkung).
 */
export function buildWeekReview(input: ReviewInput): string[] {
  const { week, prev, changes } = input;
  const out: string[] = [];

  // 1. Gesamtentwicklung
  const rate = actualRate(week);
  const sold = totalSold(week);
  if (prev) {
    const rPrev = actualRate(prev);
    const feeP = pctChange(week.adFees, prev.adFees);
    out.push(
      `Umsatz über Anzeigen ${eur(week.adRevenue)}${pctTxt(pctChange(week.adRevenue, prev.adRevenue))}, verkauft ${nf(sold)} Stück${pctTxt(pctChange(sold, totalSold(prev)))}, ` +
        `Ø tatsächlicher Satz ${rate === null ? "–" : `${nf(rate, 1)} %`}${ppTxt(rate, rPrev)}, Anzeigengebühr ${eur(week.adFees)}${pctTxt(feeP)}.`,
    );
  } else {
    out.push(
      `Erste Woche im Tracking, noch kein Vergleich: Umsatz über Anzeigen ${eur(week.adRevenue)}, verkauft ${nf(sold)} Stück, ` +
        `Ø tatsächlicher Satz ${rate === null ? "–" : `${nf(rate, 1)} %`}, Anzeigengebühr ${eur(week.adFees)}.`,
    );
  }

  // 2. Geänderte Artikel
  const lowered = group(changes.filter((c) => c.to < c.from));
  const raised = group(changes.filter((c) => c.to > c.from));
  if (changes.length === 0) {
    out.push("Keine Satzänderung in dieser Woche: sie dient als Ausgangslage für das nächste Vorher/Nachher.");
  } else {
    if (lowered.items.length > 0) out.push(groupLine("Gesenkt", lowered));
    if (raised.items.length > 0) out.push(groupLine("Angehoben", raised));
  }

  // 3. Auffälligkeiten
  const alerts: string[] = [];
  const dropped = lowered.withData.filter((c) => {
    const b = c.before as WeekStats;
    const a = c.after as WeekStats;
    return b.adImpressions >= WEEK_MIN_IMPRESSIONS_ARTICLE && a.adImpressions < b.adImpressions * (1 - WEEK_IMPRESSION_DROP);
  });
  if (dropped.length > 0) {
    const names = dropped
      .slice(0, 3)
      .map((c) => `${c.name} (${nf(c.from, 1)} → ${nf(c.to, 1)} %, Impressions ${nf((c.before as WeekStats).adImpressions)} → ${nf((c.after as WeekStats).adImpressions)})`)
      .join("; ");
    alerts.push(`Impressions-Einbruch über 30 % nach Senkung bei ${dropped.length} Artikel${dropped.length === 1 ? "" : "n"}: ${names}${dropped.length > 3 ? " …" : ""}. Sweetspot unterschritten?`);
  } else if (lowered.withData.length > 0 && lowered.before.adImpressions >= WEEK_MIN_IMPRESSIONS_GROUP) {
    const p = pctChange(lowered.after.adImpressions, lowered.before.adImpressions);
    if (p !== null && p < -WEEK_IMPRESSION_DROP * 100) alerts.push(`Die Impressions der gesenkten Artikel zusammen fallen um ${nf(Math.abs(p))} %: Sweetspot unterschritten?`);
  }
  if (prev && changes.length === 0) {
    const p = pctChange(week.adImpressions, prev.adImpressions);
    if (p !== null && prev.adImpressions >= WEEK_MIN_IMPRESSIONS_GROUP && p < -WEEK_IMPRESSION_DROP * 100) alerts.push(`Anzeigen-Impressions insgesamt ${sign(p)}${nf(Math.abs(p))} % ohne Satzänderung: Saison oder Sichtbarkeit prüfen.`);
  }
  if (week.adSold > 0 && week.adFees === 0 && week.adRevenue === 0) alerts.push("Anzeigenverkäufe ohne Umsatz und Gebühr: Zahlen von eBay prüfen.");
  const raisedNoGain = raised.withData.length > 0 && raised.before.adImpressions >= WEEK_MIN_IMPRESSIONS_GROUP ? pctChange(raised.after.adImpressions, raised.before.adImpressions) : null;
  if (raisedNoGain !== null && raisedNoGain < 5) alerts.push(`Angehoben, aber die Impressions steigen kaum (${sign(raisedNoGain)}${nf(Math.abs(raisedNoGain))} %): höherer Satz bringt hier noch keine Sichtbarkeit.`);
  if (alerts.length === 0) alerts.push("Keine Auffälligkeiten.");
  out.push(...alerts);
  // Hinweis zur Teilwoche nur, wenn noch Platz ist (Auffälligkeiten gehen vor).
  if (changes.length > 0 && out.length < 6) out.push("Geändert wird mitten in der Woche: die volle Wirkung zeigt erst die Folgewoche.");

  return out.slice(0, 6);
}
