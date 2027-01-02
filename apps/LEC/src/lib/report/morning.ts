/**
 * Morgenbericht „LEC heute“ (Paket P3, Chris 05.12.2026): ein Bericht am Morgen statt vieler Einzelmeldungen aufs Handy.
 * Reine Rechnung ohne Datenbank. Laden in `load.ts`, Speichern in `store.ts`, Versand in `run.ts`.
 * Neue Bestellungen bleiben Einzelmeldungen (`src/lib/orders/notify.ts`).
 */
import { reportAgeHint } from "../dashboard/tasks";
import type { TaxReminder } from "../tax/reminders";
import { cleanHinweise, DEFAULT_HINWEISE, type HinweisSettings } from "./wachstum";

/** Renner: mindestens so viele Stück in 365 Tagen verkauft. */
export const RENNER_MIN_STUECK = 4;
/** Renner ausverkauft: Bestand höchstens so hoch. */
export const RENNER_MAX_BESTAND = 1;
/** Derselbe Renner meldet sich höchstens alle 7 Tage wieder. */
export const RENNER_PAUSE_TAGE = 7;
/** Der Kampagnenbericht wird auf der Seite „Anzeigen“ hochgeladen (früher Einstellungen). */
export const KAMPAGNE_HREF = "/anzeigen#traffic-bericht";
/** Der Hinweis „Kampagnenbericht neu hochladen“ höchstens einmal je Woche. */
export const KAMPAGNE_PAUSE_TAGE = 7;

export type EntryKind = "einkauf" | "renner" | "markt" | "steuer" | "kalender" | "kampagne" | "test" | "fehler" | "wachstum";

export const KIND_LABEL: Record<EntryKind, string> = {
  einkauf: "Einkauf",
  renner: "Renner ausverkauft",
  markt: "Marktwert mit auffälligem Trend",
  steuer: "Steuer",
  kalender: "Termine",
  kampagne: "Anzeigen",
  test: "Tests",
  fehler: "Hinweise von LEC",
  wachstum: "Wachstum und Einkauf",
};

/** Reihenfolge der Gruppen auf der Seite „Heute“. */
export const KIND_ORDER: EntryKind[] = ["fehler", "steuer", "kalender", "wachstum", "einkauf", "renner", "markt", "test", "kampagne"];

/**
 * Häkchen (Chris, 05.12.2026): Einmalige Einträge (Steuer, Termin, Test) bleiben offen, bis sie abgehakt sind
 * (höchstens bis `until`). Wiederkehrende (Renner, Marktwert, Kampagne) verschwinden nach dem Abhaken für eine Weile
 * und kommen wieder, wenn die Lage dann noch besteht.
 */
export const EINMALIG: EntryKind[] = ["steuer", "kalender", "test"];
/** Abgehakt: so viele Tage ausgeblendet (wiederkehrende Einträge). */
export const ERLEDIGT_TAGE: Partial<Record<EntryKind, number>> = { einkauf: 3, renner: 30, markt: 7, kampagne: 14, fehler: 1, wachstum: 30 };
/** Der Fehler beim automatischen Abruf: nach dem Abhaken nur 3 Tage Ruhe. */
const ERLEDIGT_TAGE_ABRUF = 3;
/** Nach einem Ausfall holt der Bericht verpasste Tage nach, höchstens so viele. */
export const NACHHOL_TAGE = 7;

/** Abgehakte Einträge: Schlüssel → Tag des Abhakens, Titel und Art (für die Liste „Erledigt“). */
export type DoneMap = Record<string, { day: string; title: string; kind: EntryKind }>;

export interface MorningEntry {
  kind: EntryKind;
  title: string;
  detail: string;
  href: string;
  /** Stabiler Schlüssel (Merker für „höchstens alle 7 Tage“ und für das Häkchen). */
  key: string;
  /** Einmalige Einträge: Tag, an dem der Eintrag zuerst kam, und letzter Tag, an dem er offen bleibt. */
  since?: string;
  until?: string;
  /** Frist: Fälligkeitstag; Steuer: Betrag (für die Zusammenfassung). */
  due?: string;
  amount?: number;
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
  /** Set-Code und Seltenheit für die Anzeige (Seite „Heute“). */
  setCode?: string | null;
  /** Marktwert, letzter EK und aktueller VK (eBay bzw. Billbee) für die Karte; null = unbekannt. */
  mw?: number | null;
  ek?: number | null;
  vk?: number | null;
  /** Verkäufe je Monat, 12 Werte, ältester Monat zuerst (letzter Wert = laufender Monat). */
  monate?: number[];
  /** Bildkennung (`?v=`) oder null ohne Bild. */
  bild?: string | null;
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
  /** Offene einmalige Einträge (noch nicht abgehakt), Schlüssel → Eintrag mit `since`/`until`. */
  offen: Record<string, MorningEntry>;
  /** Wachstums-Hinweise → Tag, an dem sie zuletzt im Bericht standen (Pause je Hinweis, `wachstum.ts`); fehlt = keiner. */
  hinweisShown?: Record<string, string>;
}

export const EMPTY_STATE: MorningState = { lastRunDay: null, rennerShown: {}, kampagneShown: null, offen: {} };

export interface MorningSettings {
  /** Berliner Stunde (0 bis 23), zu der der Bericht verschickt wird. */
  hour: number;
  /** An: Marktwert-Sprünge stehen im Morgenbericht statt als eigene Meldung. */
  marketAlertsInReport: boolean;
  /** Wachstums-Hinweise (Chris 02.01.2027): Monatsziel und je Hinweis an/aus. */
  hinweise: HinweisSettings;
}

export const DEFAULT_SETTINGS: MorningSettings = { hour: 8, marketAlertsInReport: true, hinweise: DEFAULT_HINWEISE };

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
  /** Wochenauswertung der Anzeigen; fehlt = keine Woche gespeichert. */
  adsWoche?: AdsWocheInput | null;
  /** Anzeigen-Zeile (Satzänderungen, auffälliger Traffic), schon als Text aus `anzeigenText`; null = keine Zeile. */
  anzeigen?: string | null;
  state: MorningState;
  /** Laufende und beendete Tests (Seite „Tests“); fehlt = keine. */
  tests?: TestEnde[];
  /** Tage, deren Termine gemeldet werden (seit dem letzten Lauf, einschließlich heute); fehlt = nur heute. */
  days?: string[];
  /** Abgehakte Einträge; fehlt = keine. */
  done?: DoneMap;
  /** Jetzt (ISO), für die genaue Prüfung von „Erstmal nicht nachbestellen“. */
  now?: string;
  /** Renner, die leer sind (Einkauf-Radar): Anzahl und gerundeter Gewinn, der je Woche entgeht; fehlt = kein Renner leer. */
  einkauf?: EinkaufStand | null;
  /** Artikel-IDs der leeren Renner im Einkauf-Radar: Liegt der Einkauf-Eintrag im Bericht, melden sich diese Artikel nicht noch einmal als Renner. */
  einkaufArtikelIds?: string[];
  /** Quellen, die nicht geladen werden konnten (der Rest des Berichts kommt trotzdem). */
  fehler?: string[];
  /** Steuerart der Bestellungen ab 2027 (Kontrollliste vor dem Rechnungslauf); fehlt = nichts offen. */
  steuerart?: { offen: number; fehler: number; abweichend: number } | null;
  /** Wareneingänge ohne bestätigten Topf (Pflicht ab 2027); fehlt oder 0 = nichts offen. */
  zugaenge?: { anzahl: number; neuestesId: string | null; unbestaetigt?: number; verkauft?: number } | null;
  /** Rechnungs-Abgleich gegen Billbee (Bestellnummern je Art); fehlt oder leer = nichts offen. */
  rechnungen?: { ohneRechnung: string[]; nichtInLexoffice: string[]; privatMitRechnung: string[]; nichtInBillbee?: string[] } | null;
  /** Monatsabschlüsse, die noch nicht zu sind (ab dem 1. des Folgemonats); fehlt = keiner. */
  abschluss?: { month: string; label: string; offen: number; gesamt: number; bis: string }[];
  /** Wachstums-Hinweise, schon fertig aus `wachstumEintraege` (mit Einstellungen und Pausen); fehlt = keine. */
  wachstum?: MorningEntry[];
}

/** Kurzfassung des Einkauf-Radars für den Morgenbericht (nur wenn mindestens ein Renner leer ist). */
export interface EinkaufStand {
  rennerLeer: number;
  /** Gewinn in €, der je Woche entgeht. */
  entgehtWoche: number;
}

/** Ein Test mit seinem Endtag (Berliner Tag), für den Eintrag „Test X ist fertig“. */
export interface TestEnde {
  id: string;
  name: string;
  kind: string;
  status: string;
  endDay: string;
}

/** Wochenauswertung der Anzeigen (Wochen-Tracking): Stichpunkte der zuletzt abgerufenen Woche. */
export interface AdsWocheInput {
  /** Montag der ausgewerteten Woche (YYYY-MM-DD). */
  weekStart: string;
  /** Kalenderwoche für die Überschrift. */
  kw: number;
  /** Berliner Tag, an dem die Woche abgerufen wurde: an diesem Tag steht der Eintrag im Bericht. */
  readyDay: string;
  bullets: string[];
}

/** Stand des automatischen Abrufs für den Bericht. */
export interface AutoAdsInput {
  connected: boolean;
  /** Es gab mindestens einen Versuch. */
  attempted: boolean;
  /** Fehlertext, wenn der letzte Versuch scheiterte, sonst null. */
  error: string | null;
}

/**
 * Vorgabe-Termine, solange noch kein eigener Kalender gespeichert ist (der Kalender ist auf der Seite „Heute“ pflegbar; beim ersten
 * Speichern wandern diese Vorgaben mit in den gespeicherten Kalender und lassen sich löschen).
 * Gebührenaktion endet am 31.03.2027; Halbjahres-Check § 25a am 14.06.2027; Auswertung Anzeigen-Test 30.12.2026.
 * (Bis 13.12.2026 hieß der Juni-Termin „Entscheidung mit Steuerberater“; die Entscheidung ist gefallen, § 25a gilt ab 01.01.2027.)
 */
export const DEFAULT_CALENDAR: CalendarItem[] = [
  { day: "2026-12-30", text: "Auswertung Anzeigen-Test (9 % Basis, seit 02.12.)" },
  { day: "2027-03-17", text: "Gebührenaktion endet am 31.03. – Preise für April prüfen" },
  { day: "2027-06-14", text: "Halbjahres-Check § 25a (Differenzbesteuerung)" },
];

/** Termin, der immer da sein soll (Chris: „14.06.2027 Wiedervorlage Differenzbesteuerung“, seit 13.12.2026 als Halbjahres-Check § 25a). */
export const PFLICHT_TERMIN: CalendarItem = DEFAULT_CALENDAR[2];

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
const dmy = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
const eurText = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Die Tage seit dem letzten Lauf bis heute (höchstens `NACHHOL_TAGE`), damit ein ausgefallener Bericht nichts verliert. */
export function catchUpDays(lastRunDay: string | null, today: string): string[] {
  const out: string[] = [today];
  if (!lastRunDay || lastRunDay >= today) return out;
  for (let d = addDays(today, -1); d > lastRunDay && out.length < NACHHOL_TAGE; d = addDays(d, -1)) out.unshift(d);
  return out;
}

/** Ist der Eintrag abgehakt (und das Abhaken noch wirksam)? */
export function isDone(e: Pick<MorningEntry, "key" | "kind">, done: DoneMap | undefined, today: string): boolean {
  const d = done?.[e.key];
  if (!d) return false;
  const tage = e.key === "kampagne-abruf" ? ERLEDIGT_TAGE_ABRUF : ERLEDIGT_TAGE[e.kind];
  return tage === undefined || daysBetween(d.day, today) < tage;
}
const pctText = (p: number) => `${p > 0 ? "+" : "−"}${Math.round(Math.abs(p) * 100)} %`;

export function cleanSettings(raw: unknown): MorningSettings {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const h = typeof r.hour === "number" ? r.hour : Number(r.hour);
  const hour = r.hour !== undefined && r.hour !== "" && Number.isInteger(h) && h >= 0 && h <= 23 ? h : DEFAULT_SETTINGS.hour;
  return { hour, marketAlertsInReport: r.marketAlertsInReport !== false, hinweise: cleanHinweise(r.hinweise) };
}

export const sortCalendar = (list: CalendarItem[]): CalendarItem[] => [...list].sort((a, b) => a.day.localeCompare(b.day) || a.text.localeCompare(b.text, "de"));

/** Termine aus dem gespeicherten JSON; ohne gültigen Wert die Voreinstellung. */
export function cleanCalendar(raw: unknown): CalendarItem[] {
  if (!Array.isArray(raw)) return DEFAULT_CALENDAR;
  return raw.flatMap((v) => {
    const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
    if (!(typeof o.day === "string" && DAY.test(o.day) && typeof o.text === "string" && o.text.trim())) return [];
    // Der alte Vorgabe-Text („… Entscheidung mit Steuerberater“) ist überholt; gespeicherte Kalender zeigen den neuen Text.
    if (o.day === PFLICHT_TERMIN.day && /Entscheidung mit Steuerberater/.test(o.text)) return [PFLICHT_TERMIN];
    return [{ day: o.day, text: o.text.trim() }];
  });
}

export function cleanState(raw: unknown): MorningState {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const shown: Record<string, string> = {};
  if (r.rennerShown && typeof r.rennerShown === "object") for (const [k, v] of Object.entries(r.rennerShown)) if (typeof v === "string" && DAY.test(v)) shown[k] = v;
  const offen: Record<string, MorningEntry> = {};
  if (r.offen && typeof r.offen === "object") {
    for (const [k, v] of Object.entries(r.offen)) {
      const e = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
      if (typeof e.kind === "string" && (EINMALIG as string[]).includes(e.kind) && typeof e.title === "string" && typeof e.detail === "string" && typeof e.href === "string" && typeof e.until === "string" && DAY.test(e.until)) {
        offen[k] = { kind: e.kind as EntryKind, key: k, title: e.title, detail: e.detail, href: e.href, until: e.until, since: typeof e.since === "string" ? e.since : undefined, due: typeof e.due === "string" ? e.due : undefined, amount: typeof e.amount === "number" ? e.amount : undefined };
      }
    }
  }
  const hinweisShown: Record<string, string> = {};
  if (r.hinweisShown && typeof r.hinweisShown === "object") for (const [k, v] of Object.entries(r.hinweisShown)) if (typeof v === "string" && DAY.test(v)) hinweisShown[k] = v;
  return {
    hinweisShown,
    lastRunDay: typeof r.lastRunDay === "string" && DAY.test(r.lastRunDay) ? r.lastRunDay : null,
    rennerShown: shown,
    kampagneShown: typeof r.kampagneShown === "string" && DAY.test(r.kampagneShown) ? r.kampagneShown : null,
    offen,
  };
}

/** Abgehakte Einträge aus dem gespeicherten JSON; Einträge über 90 Tage fallen weg. */
export function cleanDone(raw: unknown, today: string): DoneMap {
  const out: DoneMap = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw)) {
    const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
    if (typeof o.day === "string" && DAY.test(o.day) && daysBetween(o.day, today) <= 90 && typeof o.kind === "string" && o.kind in KIND_LABEL) {
      out[k] = { day: o.day, title: typeof o.title === "string" ? o.title : k, kind: o.kind as EntryKind };
    }
  }
  return out;
}

/** Reihenfolge der Renner (Chris, 09.12.2026): Bestand 0 zuerst, dann die mit den meisten Verkäufen in 365 Tagen, dann nach Name. */
export function rennerOrder(a: Pick<RennerArticle, "stock" | "units365" | "name">, b: Pick<RennerArticle, "stock" | "units365" | "name">): number {
  return Number(b.stock <= 0) - Number(a.stock <= 0) || b.units365 - a.units365 || a.name.localeCompare(b.name, "de");
}

/** Renner für die Seite: wie im Bericht (aktiv, sichtbar, ab 4 Stück, Bestand höchstens 1, nicht zurückgestellt, nicht gerade nachbestellt), aber ohne die 7-Tage-Pause. */
export function rennerFuerSeite(articles: RennerArticle[], nowMs: number): RennerArticle[] {
  return articles
    .filter((a) => a.active && !a.hidden && a.units365 >= RENNER_MIN_STUECK && a.stock <= RENNER_MAX_BESTAND)
    .filter((a) => !(a.snoozeUntil && Date.parse(a.snoozeUntil) > nowMs) && !a.reorderedAt)
    .sort(rennerOrder);
}

/** Renner ausverkauft: Bedingung und Pause je Artikel. */
export function rennerEntries(articles: RennerArticle[], shown: Record<string, string>, today: string, now?: string): MorningEntry[] {
  // Zurückgestellt: genau wie die Sortiment-Seite gegen den Zeitpunkt prüfen (nicht gegen den UTC-Tag).
  const nowMs = now ? Date.parse(now) : Date.parse(`${today}T12:00:00Z`);
  return articles
    .filter((a) => a.active && !a.hidden && a.units365 >= RENNER_MIN_STUECK && a.stock <= RENNER_MAX_BESTAND)
    .filter((a) => !(a.snoozeUntil && Date.parse(a.snoozeUntil) > nowMs) && !a.reorderedAt)
    .filter((a) => {
      const last = shown[a.id];
      return !last || daysBetween(last, today) >= RENNER_PAUSE_TAGE;
    })
    .sort(rennerOrder)
    .map((a) => ({
      kind: "renner" as const,
      key: `renner:${a.id}`,
      title: a.name,
      detail: `Bestand ${Math.max(0, a.stock)}, ${Math.round(a.units365)} Stück in 365 Tagen${a.lastSoldAt ? `, letzter Verkauf ${dmy(a.lastSoldAt)}` : ""}`,
      href: `/sortiment?artikel=${encodeURIComponent(a.id)}`,
    }));
}

/** „Test X ist fertig – Ergebnis ansehen“ am Tag nach dem Ende (laufend oder beendet; Prüfpunkte ohne Auswertung nie); bleibt 14 Tage offen. */
export function testEntries(tests: TestEnde[], today: string, days: string[] = [today]): MorningEntry[] {
  return tests
    .filter((t) => (t.status === "laufend" || t.status === "beendet") && t.kind !== "pruefpunkte" && days.includes(addDays(t.endDay, 1)))
    .map((t) => ({ kind: "test" as const, key: `test:${t.id}`, title: t.name, detail: "Test ist fertig – Ergebnis ansehen", href: `/tests#${t.id}`, until: addDays(t.endDay, 15) }));
}

export function buildMorningReport(input: MorningInput, today: string): MorningReport {
  const days = input.days && input.days.length ? input.days : [today];
  const fresh: MorningEntry[] = [];

  for (const t of input.tax) {
    if (t.kind === "frist") fresh.push({ kind: "steuer", key: `steuer:frist:${t.key}`, title: "Voranmeldung fällig", detail: t.text, href: "/steuer", due: t.due, amount: t.betrag, until: t.due ?? addDays(today, 3) });
    else fresh.push({ kind: "steuer", key: `steuer:ruecklage:${t.month ?? today.slice(0, 7)}`, title: "Rücklage", detail: t.text, href: "/steuer", amount: t.betrag, until: addDays(today, 10) });
  }
  for (const c of input.calendar) {
    if (days.includes(c.day)) fresh.push({ kind: "kalender", key: `kalender:${c.day}:${c.text}`, title: c.day === today ? "Termin heute" : `Termin am ${dmy(c.day)}`, detail: c.text, href: "/heute", until: addDays(c.day, 7) });
  }
  fresh.push(...(input.wachstum ?? []));
  if (input.einkauf && input.einkauf.rennerLeer > 0) {
    const k = input.einkauf;
    fresh.push({ kind: "einkauf", key: "einkauf:renner-leer", title: `Renner leer: ${k.rennerLeer}`, detail: `entgeht ca. ${Math.round(k.entgehtWoche)} € je Woche`, href: "/einkauf" });
  }
  // Ein Renner, der schon im Einkauf-Eintrag steckt, wird nicht noch einmal gemeldet (nur wenn der Einkauf-Eintrag selbst im Bericht steht).
  const imEinkauf = new Set(input.einkauf && input.einkauf.rennerLeer > 0 ? (input.einkaufArtikelIds ?? []) : []);
  fresh.push(...rennerEntries(input.articles.filter((a) => !imEinkauf.has(a.id)), input.state.rennerShown, today, input.now));
  for (const m of input.priceMoves) {
    fresh.push({ kind: "markt", key: `markt:${m.id}`, title: m.name, detail: `Trend ${pctText(m.pct)} gegen Ø 30 Tage`, href: `/sortiment?artikel=${encodeURIComponent(m.id)}` });
  }
  fresh.push(...testEntries(input.tests ?? [], today, days));
  const auto = input.autoAds;
  const hint = reportAgeHint(input.reportAt, new Date(`${today}T12:00:00Z`));
  const lastHint = input.state.kampagneShown;
  if (auto?.connected && auto.attempted && auto.error) {
    // Automatischer Abruf (P8b): scheitert er, steht das täglich im Bericht; läuft er, entfällt der Hinweis zum Hochladen.
    fresh.push({ kind: "kampagne", key: "kampagne-abruf", title: `Automatischer Abruf der Anzeigenzahlen fehlgeschlagen: ${auto.error}`, detail: "Bis es klappt, den Kampagnenbericht von Hand hochladen.", href: KAMPAGNE_HREF });
  } else if (auto?.connected && auto.attempted) {
    // nichts: Zahlen kommen von selbst
  } else if (hint && (!lastHint || daysBetween(lastHint, today) >= KAMPAGNE_PAUSE_TAGE)) {
    fresh.push({ kind: "kampagne", key: "kampagne", title: "Kampagnenbericht neu hochladen", detail: `${hint.text}. Die Anzeigensteuerung braucht frische Zahlen.`, href: KAMPAGNE_HREF });
  }
  const aw = input.adsWoche;
  if (aw && aw.bullets.length > 0 && days.includes(aw.readyDay)) {
    // Montag (bzw. der Tag, an dem die Woche nachts abgerufen wurde): die Auswertung der Vorwoche, ganz in den Stichpunkten.
    fresh.push({ kind: "kampagne", key: `ads-woche:${aw.weekStart}`, title: `Anzeigen: Auswertung KW ${aw.kw}`, detail: aw.bullets.join(" "), href: "/anzeigen/wochen" });
  }
  if (input.anzeigen) fresh.push({ kind: "kampagne", key: `ads-lage:${today}`, title: input.anzeigen, detail: "Anzeigensätze und Einblendungen, gesteuert nach den Regeln auf Anzeigen > Wochen.", href: "/anzeigen/wochen" });
  const sa = input.steuerart;
  if (sa && sa.offen + sa.fehler + sa.abweichend > 0) {
    const teile = [sa.offen ? `${sa.offen} offen` : "", sa.fehler ? `${sa.fehler} mit Fehler` : "", sa.abweichend ? `${sa.abweichend} abweichend` : ""].filter(Boolean).join(", ");
    fresh.push({ kind: "steuer", key: "steuer:steuerart", title: `Steuerart der Bestellungen prüfen: ${teile}`, detail: "Vor dem Rechnungslauf in Billbee: Kontrollliste auf der Steuerseite.", href: "/steuer#steuerart" });
  }
  const zg = input.zugaenge;
  if (zg && zg.anzahl > 0) {
    // Ohne `until`: der Eintrag gilt nur, solange er offen ist (kein Nachhalten im Merker). Schlüssel mit dem jüngsten offenen Los: kommt ein neuer Einkauf dazu, steht der Eintrag wieder da, auch wenn er schon abgehakt war.
    fresh.push({ kind: "steuer", key: `steuer:zugaenge:${zg.neuestesId ?? "x"}`, title: `Wareneingang ohne Einkaufspreis: ${zg.anzahl} ${zg.anzahl === 1 ? "Eingang" : "Eingänge"}`, detail: "Der Topf ist § 25a, aber ohne EK würde die ganze Einnahme besteuert. Auf der Steuerseite ansehen.", href: "/steuer#zugaenge" });
  }
  if (zg && (zg.unbestaetigt ?? 0) > 0) {
    fresh.push({ kind: "steuer", key: `steuer:unbestaetigt:${zg.unbestaetigt}:${zg.verkauft ?? 0}`, title: (zg.verkauft ?? 0) > 0 ? `Verkauft, aber Zugang unbestätigt: ${zg.verkauft} ${zg.verkauft === 1 ? "Artikel" : "Artikel"}` : `Unbestätigte Zugänge: ${zg.unbestaetigt} ${zg.unbestaetigt === 1 ? "Eintrag" : "Einträge"}`, detail: (zg.verkauft ?? 0) > 0 ? "Von diesen Artikeln wurde nach dem Bestandsanstieg schon verkauft (Steuer hängt an der Entscheidung, das Stück läuft bis dahin als § 25a mit dem eingetragenen EK). Echter Wareneingang oder kein Einkauf? Auf der Steuerseite entscheiden." : "Der Bestand ist gestiegen, ohne dass eine Lieferung erkennbar war. Echter Wareneingang oder kein Einkauf? Auf der Steuerseite entscheiden.", href: "/steuer#unbestaetigt" });
  }
  const rg = input.rechnungen;
  if (rg) {
    // Ohne `until`: der Eintrag gilt nur, solange etwas offen ist. Der Schlüssel enthält die Bestellnummern: ändert sich die Menge, steht er wieder da.
    const liste = (refs: string[]) => (refs.length > 8 ? `${refs.slice(0, 8).join(", ")} und ${refs.length - 8} weitere` : refs.join(", "));
    if (rg.ohneRechnung.length) fresh.push({ kind: "steuer", key: `steuer:rechnung:fehlt:${rg.ohneRechnung.join(",")}`, title: `Verschickt ohne Rechnung: ${rg.ohneRechnung.length} ${rg.ohneRechnung.length === 1 ? "Bestellung" : "Bestellungen"}`, detail: `In Billbee Rechnung schreiben (Bestellnr. ${liste(rg.ohneRechnung)}).`, href: "/bestellungen" });
    if (rg.nichtInLexoffice.length) fresh.push({ kind: "steuer", key: `steuer:rechnung:lexoffice:${rg.nichtInLexoffice.join(",")}`, title: `Rechnung nicht in Lexoffice markiert: ${rg.nichtInLexoffice.length}`, detail: `Billbee zeigt kein „Lexware Office“ bei Bestellnr. ${liste(rg.nichtInLexoffice)}. In Lexoffice nachsehen und übertragen, falls sie fehlen.`, href: "/bestellungen" });
    if (rg.privatMitRechnung.length) fresh.push({ kind: "steuer", key: `steuer:rechnung:privat:${rg.privatMitRechnung.join(",")}`, title: `Privatverkauf mit Rechnung: ${rg.privatMitRechnung.length}`, detail: `Bestellnr. ${liste(rg.privatMitRechnung)}: Privatverkäufe bekommen keine Rechnung, in Billbee stornieren.`, href: "/bestellungen" });
    if (rg.nichtInBillbee?.length) fresh.push({ kind: "steuer", key: `steuer:rechnung:billbee:${rg.nichtInBillbee.join(",")}`, title: `Bestellung seit über 2 Tagen nicht in Billbee: ${rg.nichtInBillbee.length}`, detail: `eBay-Bestellnr. ${liste(rg.nichtInBillbee)} fehlt in Billbee (oder dort unter anderer Nummer zusammengeführt). In Billbee nachsehen, Versand und Rechnung prüfen.`, href: "/bestellungen" });
  }
  for (const a of input.abschluss ?? []) {
    fresh.push({ kind: "steuer", key: `steuer:abschluss:${a.month}`, title: `Monatsabschluss ${a.label}: ${a.offen} von ${a.gesamt} offen`, detail: today > a.bis ? `vorgesehen bis ${dmy(a.bis)}, überfällig` : `bis ${dmy(a.bis)} abhaken`, href: "/steuer#abschluss", due: a.bis });
  }
  for (const f of input.fehler ?? []) fresh.push({ kind: "fehler", key: `fehler:${f}`, title: `${f} konnte nicht geladen werden`, detail: "Der Rest des Berichts ist vollständig; morgen versucht LEC es wieder.", href: "/heute" });

  // Einmalige Einträge behalten ihren ersten Tag; offene aus früheren Berichten bleiben bis zum Abhaken (höchstens bis `until`).
  const offen = input.state.offen ?? {};
  const entries: MorningEntry[] = [];
  const seen = new Set<string>();
  for (const e of fresh) {
    if (seen.has(e.key)) continue;
    seen.add(e.key);
    entries.push(EINMALIG.includes(e.kind) ? { ...e, since: offen[e.key]?.since ?? e.since ?? today } : e);
  }
  for (const e of Object.values(offen)) {
    if (seen.has(e.key) || !e.until || e.until < today) continue;
    seen.add(e.key);
    entries.push(e);
  }
  const open = entries.filter((e) => !isDone(e, input.done, today));
  return { entries: open, summary: summarize(open, today) };
}

/** Eine Zeile, zum Beispiel „2 Renner ausverkauft · 3 Marktwerte bewegt · Rücklage 140 €“. */
export function summarize(entries: MorningEntry[], today: string): string {
  const n = (k: EntryKind) => entries.filter((e) => e.kind === k).length;
  const parts: string[] = [];
  const kurs = entries.find((e) => e.key.startsWith("wachstum:kurs:"));
  if (kurs) parts.push(kurs.title.replace(/:.*$/, ""));
  const setGut = entries.filter((e) => e.key.startsWith("wachstum:set:"));
  if (setGut.length) parts.push(setGut.length === 1 ? setGut[0].title.replace(/:.*$/, "") : `${setGut.length} Sets laufen gut`);
  const schnell = entries.filter((e) => e.key.startsWith("wachstum:schnell:")).length;
  if (schnell) parts.push(`${schnell} ${schnell === 1 ? "Schnelldreher" : "Schnelldreher"} leer`);
  const termin = entries.filter((e) => e.key.startsWith("wachstum:display:"));
  if (termin.length) parts.push(`Displays bestellen: ${termin.map((e) => e.title.replace(/ erscheint.*$/, "")).join(", ")}`);
  const einkauf = entries.find((e) => e.kind === "einkauf");
  if (einkauf) parts.push(einkauf.title);
  const renner = n("renner");
  if (renner) parts.push(`${renner} Renner ausverkauft`);
  const markt = n("markt");
  if (markt) parts.push(`${markt} ${markt === 1 ? "Marktwert" : "Marktwerte"} mit auffälligem Trend`);
  const ruecklage = entries.filter((e) => e.key.startsWith("steuer:ruecklage:"));
  if (ruecklage.length) {
    const sum = ruecklage.reduce((a, e) => a + (e.amount ?? 0), 0);
    parts.push(ruecklage.some((e) => e.amount !== undefined) ? `Rücklage ${eurText(sum)}` : "Rücklage fällig");
  }
  const fristen = entries.filter((e) => e.key.startsWith("steuer:frist:") && e.due);
  if (fristen.length) {
    const f = fristen.reduce((a, b) => (a.due! <= b.due! ? a : b));
    const tage = daysBetween(today, f.due!);
    parts.push(`Voranmeldung ${tage <= 0 ? "heute fällig" : tage === 1 ? "morgen fällig" : `in ${tage} Tagen`}${f.amount !== undefined ? ` (etwa ${eurText(f.amount)})` : ""}`);
  }
  const termine = n("kalender");
  if (termine) parts.push(`${termine} ${termine === 1 ? "Termin" : "Termine"}`);
  const tests = n("test");
  if (tests) parts.push(`${tests} ${tests === 1 ? "Test" : "Tests"} fertig`);
  const lage = entries.find((e) => e.key.startsWith("ads-lage:"));
  if (lage) parts.push(lage.title);
  if (entries.some((e) => e.key === "kampagne-abruf")) parts.push("Anzeigen-Abruf fehlgeschlagen");
  else if (n("kampagne")) parts.push("Kampagnenbericht zu alt");
  if (entries.some((e) => e.key === "steuer:steuerart")) parts.push("Steuerart prüfen");
  if (entries.some((e) => e.key.startsWith("steuer:zugaenge:"))) parts.push("Wareneingang ohne EK");
  if (entries.some((e) => e.key.startsWith("steuer:rechnung:"))) parts.push("Rechnungen prüfen");
  if (entries.some((e) => e.key.startsWith("steuer:abschluss:"))) parts.push("Monatsabschluss offen");
  if (n("fehler")) parts.push("Daten teils nicht geladen");
  return parts.length ? parts.join(" · ") : "Heute nichts Neues";
}

/** Merker nach einem Versand: welche Renner und Hinweise heute gemeldet wurden. Alte Merker (über 60 Tage) fallen weg. */
export function applyReportToState(state: MorningState, report: MorningReport, today: string): MorningState {
  const shown: Record<string, string> = {};
  for (const [id, day] of Object.entries(state.rennerShown)) if (daysBetween(day, today) < 60) shown[id] = day;
  for (const e of report.entries) if (e.kind === "renner") shown[e.key.slice("renner:".length)] = today;
  const offen: Record<string, MorningEntry> = {};
  for (const e of report.entries) if (EINMALIG.includes(e.kind) && e.until && e.until >= today) offen[e.key] = e;
  const hinweisShown: Record<string, string> = {};
  for (const [k, day] of Object.entries(state.hinweisShown ?? {})) if (daysBetween(day, today) < 120) hinweisShown[k] = day;
  for (const e of report.entries) if (e.kind === "wachstum") hinweisShown[e.key] = today;
  return { hinweisShown, lastRunDay: today, rennerShown: shown, kampagneShown: report.entries.some((e) => e.key === "kampagne") ? today : state.kampagneShown, offen };
}
