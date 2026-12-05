/**
 * Morgenbericht „LEC heute“ (Paket P3, Chris 05.12.2026): ein Bericht am Morgen statt vieler Einzelmeldungen aufs Handy.
 * Reine Rechnung ohne Datenbank. Laden in `load.ts`, Speichern in `store.ts`, Versand in `run.ts`.
 * Neue Bestellungen bleiben Einzelmeldungen (`src/lib/orders/notify.ts`).
 */
import { reportAgeHint } from "../dashboard/tasks";
import type { TaxReminder } from "../tax/reminders";

/** Renner: mindestens so viele Stück in 365 Tagen verkauft. */
export const RENNER_MIN_STUECK = 4;
/** Renner ausverkauft: Bestand höchstens so hoch. */
export const RENNER_MAX_BESTAND = 1;
/** Derselbe Renner meldet sich höchstens alle 7 Tage wieder. */
export const RENNER_PAUSE_TAGE = 7;
/** Der Hinweis „Kampagnenbericht neu hochladen“ höchstens einmal je Woche. */
export const KAMPAGNE_PAUSE_TAGE = 7;

export type EntryKind = "renner" | "markt" | "steuer" | "kalender" | "kampagne" | "test";

export const KIND_LABEL: Record<EntryKind, string> = {
  renner: "Renner ausverkauft",
  markt: "Marktwert bewegt",
  steuer: "Steuer",
  kalender: "Termine",
  kampagne: "Anzeigen",
  test: "Tests",
};

export interface MorningEntry {
  kind: EntryKind;
  title: string;
  detail: string;
  href: string;
  /** Stabiler Schlüssel (Merker für „höchstens alle 7 Tage“). */
  key: string;
}

export interface MorningReport {
  entries: MorningEntry[];
  summary: string;
}

export interface RennerArticle {
  id: string;
  name: string;
  active: boolean;
  hidden: boolean;
  stock: number;
  /** Verkaufte Stück in den letzten 365 Tagen (aus `Sale`). */
  units365: number;
  /** Tag des letzten Verkaufs (JJJJ-MM-TT) oder null. */
  lastSoldAt: string | null;
  /** „Erstmal nicht nachbestellen“ bis (ISO) oder null. */
  snoozeUntil: string | null;
  /** „Gerade nachbestellt“ seit (ISO) oder null. */
  reorderedAt: string | null;
}

export interface CalendarItem {
  day: string;
  text: string;
}

export interface MorningState {
  /** Berliner Tag des letzten Laufs (kein Doppelversand nach Neustart). */
  lastRunDay: string | null;
  /** Renner-Artikel → Tag, an dem sie zuletzt im Bericht standen. */
  rennerShown: Record<string, string>;
  /** Tag, an dem der Hinweis zum Kampagnenbericht zuletzt im Bericht stand. */
  kampagneShown: string | null;
}

export const EMPTY_STATE: MorningState = { lastRunDay: null, rennerShown: {}, kampagneShown: null };

export interface MorningSettings {
  /** Berliner Stunde (0 bis 23), zu der der Bericht verschickt wird. */
  hour: number;
  /** An: Marktwert-Sprünge stehen im Morgenbericht statt als eigene Meldung. */
  marketAlertsInReport: boolean;
}

export const DEFAULT_SETTINGS: MorningSettings = { hour: 8, marketAlertsInReport: true };

export interface MorningInput {
  articles: RennerArticle[];
  /** Marktwert-Bewegungen (schon mit Schwelle und 7-Tage-Sperre aus `pickPriceMoves`); leer, wenn die Einstellung aus ist. */
  priceMoves: { id: string; name: string; pct: number }[];
  tax: TaxReminder[];
  calendar: CalendarItem[];
  /** Ende des letzten Kampagnenberichts (ISO-Datum) oder null. */
  reportAt: string | null;
  /** Automatischer Abruf der Anzeigenzahlen über die eBay-Schnittstelle (P8b); fehlt oder `connected: false` = nur der Hinweis zum Hochladen. */
  autoAds?: AutoAdsInput | null;
  state: MorningState;
  /** Laufende und beendete Tests (Seite „Tests“); fehlt = keine. */
  tests?: TestEnde[];
}

/** Ein Test mit seinem Endtag (Berliner Tag), für den Eintrag „Test X ist fertig“. */
export interface TestEnde {
  id: string;
  name: string;
  kind: string;
  status: string;
  endDay: string;
}

/** Stand des automatischen Abrufs für den Bericht. */
export interface AutoAdsInput {
  connected: boolean;
  /** Es gab mindestens einen Versuch. */
  attempted: boolean;
  /** Fehlertext, wenn der letzte Versuch scheiterte, sonst null. */
  error: string | null;
}

/** Feste Termine, solange Chris keine eigenen einträgt (Gebührenaktion endet am 31.03.2027). */
export const DEFAULT_CALENDAR: CalendarItem[] = [{ day: "2027-03-17", text: "Gebührenaktion endet am 31.03. – Preise für April prüfen" }];

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
const dmy = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
const eurText = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;
const pctText = (p: number) => `${p > 0 ? "+" : "−"}${Math.round(Math.abs(p) * 100)} %`;

export function cleanSettings(raw: unknown): MorningSettings {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const h = typeof r.hour === "number" ? r.hour : Number(r.hour);
  const hour = r.hour !== undefined && r.hour !== "" && Number.isInteger(h) && h >= 0 && h <= 23 ? h : DEFAULT_SETTINGS.hour;
  return { hour, marketAlertsInReport: r.marketAlertsInReport !== false };
}

/** Termine aus dem gespeicherten JSON; ohne gültigen Wert die Voreinstellung. */
export function cleanCalendar(raw: unknown): CalendarItem[] {
  if (!Array.isArray(raw)) return DEFAULT_CALENDAR;
  return raw.flatMap((v) => {
    const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
    return typeof o.day === "string" && DAY.test(o.day) && typeof o.text === "string" && o.text.trim() ? [{ day: o.day, text: o.text.trim() }] : [];
  });
}

export function cleanState(raw: unknown): MorningState {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const shown: Record<string, string> = {};
  if (r.rennerShown && typeof r.rennerShown === "object") for (const [k, v] of Object.entries(r.rennerShown)) if (typeof v === "string" && DAY.test(v)) shown[k] = v;
  return {
    lastRunDay: typeof r.lastRunDay === "string" && DAY.test(r.lastRunDay) ? r.lastRunDay : null,
    rennerShown: shown,
    kampagneShown: typeof r.kampagneShown === "string" && DAY.test(r.kampagneShown) ? r.kampagneShown : null,
  };
}

/** Renner ausverkauft: Bedingung und Pause je Artikel. */
export function rennerEntries(articles: RennerArticle[], shown: Record<string, string>, today: string): MorningEntry[] {
  return articles
    .filter((a) => a.active && !a.hidden && a.units365 >= RENNER_MIN_STUECK && a.stock <= RENNER_MAX_BESTAND)
    .filter((a) => !(a.snoozeUntil && a.snoozeUntil.slice(0, 10) > today) && !a.reorderedAt)
    .filter((a) => {
      const last = shown[a.id];
      return !last || daysBetween(last, today) >= RENNER_PAUSE_TAGE;
    })
    .sort((a, b) => b.units365 - a.units365 || a.name.localeCompare(b.name, "de"))
    .map((a) => ({
      kind: "renner" as const,
      key: `renner:${a.id}`,
      title: a.name,
      detail: `Bestand ${Math.max(0, a.stock)}, ${Math.round(a.units365)} Stück in 365 Tagen${a.lastSoldAt ? `, letzter Verkauf ${dmy(a.lastSoldAt)}` : ""}`,
      href: `/sortiment?artikel=${encodeURIComponent(a.id)}`,
    }));
}

/** „Test X ist fertig – Ergebnis ansehen“ am Tag nach dem Ende (laufend oder beendet; Prüfpunkte ohne Auswertung nie). */
export function testEntries(tests: TestEnde[], today: string): MorningEntry[] {
  return tests
    .filter((t) => (t.status === "laufend" || t.status === "beendet") && t.kind !== "pruefpunkte" && daysBetween(t.endDay, today) === 1)
    .map((t) => ({ kind: "test" as const, key: `test:${t.id}`, title: t.name, detail: `Test ${t.name} ist fertig – Ergebnis ansehen`, href: `/tests#${t.id}` }));
}

export function buildMorningReport(input: MorningInput, today: string): MorningReport {
  const entries: MorningEntry[] = [];

  for (const t of input.tax) {
    entries.push({ kind: "steuer", key: t.kind === "frist" ? `steuer:${t.key}:${t.tage}` : "steuer:ruecklage", title: t.kind === "frist" ? "Voranmeldung fällig" : "Rücklage", detail: t.text, href: "/steuer" });
  }
  for (const c of input.calendar) {
    if (c.day === today) entries.push({ kind: "kalender", key: `kalender:${c.day}`, title: "Termin heute", detail: c.text, href: "/heute" });
  }
  entries.push(...rennerEntries(input.articles, input.state.rennerShown, today));
  for (const m of input.priceMoves) {
    entries.push({ kind: "markt", key: `markt:${m.id}`, title: m.name, detail: `Trend ${pctText(m.pct)} gegen Ø 30 Tage`, href: `/sortiment?artikel=${encodeURIComponent(m.id)}` });
  }
  entries.push(...testEntries(input.tests ?? [], today));
  const auto = input.autoAds;
  const hint = reportAgeHint(input.reportAt, new Date(`${today}T12:00:00Z`));
  const lastHint = input.state.kampagneShown;
  if (auto?.connected && auto.attempted && auto.error) {
    // Automatischer Abruf (P8b): scheitert er, steht das täglich im Bericht; läuft er, entfällt der Hinweis zum Hochladen.
    entries.push({ kind: "kampagne", key: "kampagne-abruf", title: `Automatischer Abruf der Anzeigenzahlen fehlgeschlagen: ${auto.error}`, detail: "Bis es klappt, den Kampagnenbericht von Hand hochladen.", href: "/einstellungen" });
  } else if (auto?.connected && auto.attempted) {
    // nichts: Zahlen kommen von selbst
  } else if (hint && (!lastHint || daysBetween(lastHint, today) >= KAMPAGNE_PAUSE_TAGE)) {
    entries.push({ kind: "kampagne", key: "kampagne", title: "Kampagnenbericht neu hochladen", detail: `${hint.text}. Die Anzeigensteuerung braucht frische Zahlen.`, href: hint.href });
  }

  return { entries, summary: summarize(entries, input.tax) };
}

/** Eine Zeile, zum Beispiel „2 Renner ausverkauft · 3 Marktwerte bewegt · Rücklage 140 €“. */
export function summarize(entries: MorningEntry[], tax: TaxReminder[]): string {
  const n = (k: EntryKind) => entries.filter((e) => e.kind === k).length;
  const parts: string[] = [];
  const renner = n("renner");
  if (renner) parts.push(`${renner} Renner ausverkauft`);
  const markt = n("markt");
  if (markt) parts.push(`${markt} ${markt === 1 ? "Marktwert" : "Marktwerte"} bewegt`);
  const ruecklage = tax.find((t) => t.kind === "ruecklage");
  if (ruecklage) parts.push(ruecklage.betrag !== undefined ? `Rücklage ${eurText(ruecklage.betrag)}` : "Rücklage fällig");
  const fristen = tax.filter((t) => t.kind === "frist");
  if (fristen.length) {
    const f = fristen.reduce((a, b) => ((a.tage ?? 99) <= (b.tage ?? 99) ? a : b));
    parts.push(`Voranmeldung in ${f.tage} Tagen${f.betrag !== undefined ? ` (etwa ${eurText(f.betrag)})` : ""}`);
  }
  const termine = n("kalender");
  if (termine) parts.push(`${termine} ${termine === 1 ? "Termin" : "Termine"}`);
  const tests = n("test");
  if (tests) parts.push(`${tests} ${tests === 1 ? "Test" : "Tests"} fertig`);
  if (entries.some((e) => e.key === "kampagne-abruf")) parts.push("Anzeigen-Abruf fehlgeschlagen");
  else if (n("kampagne")) parts.push("Kampagnenbericht zu alt");
  return parts.length ? parts.join(" · ") : "Heute nichts Neues";
}

/** Merker nach einem Versand: welche Renner und Hinweise heute gemeldet wurden. Alte Merker (über 60 Tage) fallen weg. */
export function applyReportToState(state: MorningState, report: MorningReport, today: string): MorningState {
  const shown: Record<string, string> = {};
  for (const [id, day] of Object.entries(state.rennerShown)) if (daysBetween(day, today) < 60) shown[id] = day;
  for (const e of report.entries) if (e.kind === "renner") shown[e.key.slice("renner:".length)] = today;
  return { lastRunDay: today, rennerShown: shown, kampagneShown: report.entries.some((e) => e.key === "kampagne") ? today : state.kampagneShown };
}
