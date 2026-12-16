/**
 * Seite „Tests“ (Paket P9, Chris 05.12.2026): reine Regeln ohne Datenbank für die Test-Typen, den Lebenslauf eines Tests, die Belastbarkeit
 * einer Auswertung, den Auslandsporto-Vergleich und den Titel-Vorschlag „… Deutsch“. Laden und Speichern in `testsStore.ts`.
 */
import { EBAY_TITLE_MAX, hasDeutschWord } from "../traffic/titleCheck";
import { startOfBerlinDay } from "../orders/days";
import { seededRandom, splitByLot } from "./split";

export type TestKind = "ehrlichkeit" | "kleinpreis" | "deutsch" | "auslandsporto" | "pruefpunkte" | "sichtbarkeit" | "spartest";
export type TestStatus = "angelegt" | "laufend" | "beendet" | "verworfen";
export type TestAktion = "umgestellt" | "beenden" | "verwerfen";

export const KIND_NAME: Record<TestKind, string> = {
  ehrlichkeit: "Ehrlichkeitsprobe Anzeigen",
  kleinpreis: "Kleinpreis 4,99 → 5,99",
  deutsch: "„Deutsch“ im Titel",
  auslandsporto: "Auslandsporto",
  pruefpunkte: "Prüfpunkte einmalig",
  sichtbarkeit: "Sichtbarkeitstest Anzeigensatz",
  spartest: "Renner-Spartest Anzeigensatz",
};

/** Laufzeit in Wochen je Test-Typ. */
export const KIND_WEEKS: Record<TestKind, number> = { ehrlichkeit: 4, kleinpreis: 6, deutsch: 6, auslandsporto: 8, pruefpunkte: 52, sichtbarkeit: 5, spartest: 1 };

export const STATUS_NAME: Record<TestStatus, string> = { angelegt: "wartet auf Umstellung", laufend: "läuft", beendet: "beendet", verworfen: "verworfen" };

const DAY_MS = 86_400_000;

/** Belastbarkeit (Chris, 05.12.): mindestens 4 Wochen und je Gruppe mindestens 20 Verkäufe, sonst „noch nicht belastbar“. */
export const BELASTBAR_MIN_TAGE = 28;
export const BELASTBAR_MIN_VERKAEUFE = 20;

export interface Belastbarkeit {
  belastbar: boolean;
  /** Kurzer Hinweis für die Anzeige. */
  text: string;
}

export function belastbarkeit(tage: number, verkaeufeA: number, verkaeufeB: number): Belastbarkeit {
  const probleme: string[] = [];
  if (tage < BELASTBAR_MIN_TAGE) probleme.push(`erst ${Math.floor(tage)} von mindestens ${BELASTBAR_MIN_TAGE} Tagen (4 Wochen)`);
  const wenig = (n: number) => n < BELASTBAR_MIN_VERKAEUFE;
  if (wenig(verkaeufeA) || wenig(verkaeufeB)) probleme.push(`Verkäufe ${Math.round(verkaeufeA)} und ${Math.round(verkaeufeB)}, je Gruppe mindestens ${BELASTBAR_MIN_VERKAEUFE} nötig`);
  return probleme.length
    ? { belastbar: false, text: `Noch nicht belastbar: ${probleme.join("; ")}.` }
    : { belastbar: true, text: `Belastbar: ${Math.floor(tage)} Tage, ${Math.round(verkaeufeA)} und ${Math.round(verkaeufeB)} Verkäufe.` };
}

/** Lebenslauf: angelegt → umgestellt → läuft → beendet (oder verworfen). Wirft mit deutschem Text, wenn der Schritt nicht erlaubt ist. */
export function naechsterStatus(status: TestStatus, aktion: TestAktion): TestStatus {
  if (aktion === "umgestellt") {
    if (status !== "angelegt") throw new Error(status === "laufend" ? "Der Test läuft schon." : "Der Test ist schon abgeschlossen.");
    return "laufend";
  }
  if (aktion === "beenden") {
    if (status === "angelegt") throw new Error("Der Test läuft noch nicht (erst „umgestellt“ eintragen oder verwerfen).");
    if (status !== "laufend") throw new Error("Der Test ist schon abgeschlossen.");
    return "beendet";
  }
  if (status === "beendet" || status === "verworfen") throw new Error("Der Test ist schon abgeschlossen.");
  return "verworfen";
}

// ---- Tage als Text (JJJJ-MM-TT), ohne Zeitzonen-Ärger ----

const toMs = (day: string) => Date.parse(`${day}T12:00:00Z`);
export const addDays = (day: string, n: number): string => new Date(toMs(day) + n * DAY_MS).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string): number => Math.round((toMs(b) - toMs(a)) / DAY_MS);
export const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toMs(s));

/** Beginn und Ende eines Tests aus dem Umstelltag und der Laufzeit (Beginn 0 Uhr Berliner Zeit des Tages, passend zu den Berliner Verkaufstagen). */
export function zeitraum(startDay: string, weeks: number): { startedAt: Date; endsAt: Date } {
  const startedAt = startOfBerlinDay(startDay);
  const endsAt = startOfBerlinDay(new Date(Date.parse(`${startDay}T12:00:00Z`) + weeks * 7 * DAY_MS).toISOString().slice(0, 10));
  return { startedAt, endsAt };
}

// ---- „Deutsch“ im Titel ----

export const DEUTSCH_TEST_COUNT = 50;

/** Vorschlag „… Deutsch“, nur wenn der Titel noch kein „Deutsch“ hat und danach höchstens 80 Zeichen lang ist; sonst null. */
export function deutschVorschlag(title: string): string | null {
  const t = title.trim().replace(/\s+/g, " ");
  if (!t || hasDeutschWord(t)) return null;
  const neu = `${t} Deutsch`;
  return neu.length <= EBAY_TITLE_MAX ? neu : null;
}

/** Wählt per Los 50 Angebote aus den Kandidaten und teilt sie per Los 25/25 (A bekommt „Deutsch“). Gleiche Eingabe und Saat, gleiche Gruppen. */
export function planDeutsch(
  kandidaten: ReadonlyArray<{ articleId: string; title: string }>,
  seed: number,
  count: number = DEUTSCH_TEST_COUNT
): { a: string[]; b: string[]; titles: Record<string, { alt: string; neu: string }> } {
  const mitVorschlag = kandidaten.flatMap((k) => {
    const neu = deutschVorschlag(k.title);
    return neu ? [{ id: k.articleId, alt: k.title.trim(), neu }] : [];
  });
  const ids = [...new Set(mitVorschlag.map((k) => k.id))].sort();
  const rnd = seededRandom(seed);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
  }
  const picked = ids.slice(0, count);
  const { a, b } = splitByLot(picked, seed + 1);
  const titles: Record<string, { alt: string; neu: string }> = {};
  for (const k of mitVorschlag) if (picked.includes(k.id)) titles[k.id] = { alt: k.alt, neu: k.neu };
  return { a, b, titles };
}

// ---- Auslandsporto: vorher/nachher je Woche, Österreich und Schweiz ----

export const PORTO_LAENDER = ["AT", "CH"] as const;
export type PortoLand = (typeof PORTO_LAENDER)[number];

/** Land AT oder CH aus dem Billbee-Text (ISO2 oder ausgeschrieben), sonst null (andere Länder gehören nicht in diesen Test). */
export function portoLand(country: string | null): PortoLand | null {
  const c = (country ?? "").trim().toUpperCase();
  if (c === "AT" || /^(ÖSTERREICH|OESTERREICH|AUSTRIA)$/.test(c)) return "AT";
  if (c === "CH" || /^(SCHWEIZ|SWITZERLAND|SUISSE)$/.test(c)) return "CH";
  return null;
}

export interface PortoOrder {
  /** Berliner Tag (JJJJ-MM-TT). */
  day: string;
  country: string | null;
  /** Artikelumsatz der Bestellung OHNE das Porto, das der Käufer zahlt (R10: sonst sinkt der „Umsatz“ mit dem Porto allein, auch bei gleicher Nachfrage). */
  revenue: number;
  /** Versand-Saldo: Porto vom Käufer minus Portokosten (Brief, ggf. Tracking). Fehlt = 0. */
  versand?: number;
}

export interface PortoWeek {
  /** Wochennummer ab 1 (nachher: ab Stichtag; vorher: 1 = die Woche direkt vor dem Stichtag). */
  week: number;
  from: string;
  orders: number;
  revenue: number;
  versand: number;
}

export interface PortoWindow {
  from: string;
  /** Erster Tag nach dem Fenster. */
  to: string;
  orders: number;
  /** Artikelumsatz (ohne Käuferporto). */
  revenue: number;
  /** Versand-Saldo (Käuferporto minus Portokosten). Artikelumsatz plus Versand-Saldo ist, was der Test wirklich bewegt. */
  versand: number;
  byCountry: Record<PortoLand, { orders: number; revenue: number }>;
  perWeek: PortoWeek[];
}

export interface PortoVergleich {
  stichtag: string;
  /** Ganze Wochen seit dem Stichtag, höchstens die Laufzeit. */
  weeks: number;
  after: PortoWindow;
  before: PortoWindow;
  /** Änderung nachher gegen vorher (Bruch); null ohne Basis. */
  deltaOrders: number | null;
  /** Änderung des Artikelumsatzes (ohne Käuferporto). */
  deltaRevenue: number | null;
  /** Änderung von Artikelumsatz plus Versand-Saldo (der Test-Effekt in €). */
  deltaGesamt: number | null;
  belastbarkeit: Belastbarkeit;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

function portoWindow(orders: PortoOrder[], from: string, weeks: number, firstWeekAtFrom: boolean): PortoWindow {
  const to = addDays(from, weeks * 7);
  const byCountry: PortoWindow["byCountry"] = { AT: { orders: 0, revenue: 0 }, CH: { orders: 0, revenue: 0 } };
  const perWeek: PortoWeek[] = Array.from({ length: weeks }, (_, i) => ({ week: firstWeekAtFrom ? i + 1 : weeks - i, from: addDays(from, i * 7), orders: 0, revenue: 0, versand: 0 }));
  let n = 0;
  let rev = 0;
  let ver = 0;
  for (const o of orders) {
    const land = portoLand(o.country);
    if (!land || o.day < from || o.day >= to) continue;
    const w = perWeek[Math.floor(daysBetween(from, o.day) / 7)]!;
    w.orders += 1;
    w.revenue += o.revenue;
    w.versand += o.versand ?? 0;
    byCountry[land].orders += 1;
    byCountry[land].revenue += o.revenue;
    n += 1;
    rev += o.revenue;
    ver += o.versand ?? 0;
  }
  for (const w of perWeek) {
    w.revenue = r2(w.revenue);
    w.versand = r2(w.versand);
  }
  for (const l of PORTO_LAENDER) byCountry[l].revenue = r2(byCountry[l].revenue);
  return { from, to, orders: n, revenue: r2(rev), versand: r2(ver), byCountry, perWeek };
}

/**
 * Umsatz und Bestellungen aus Österreich und der Schweiz je Woche ab dem Stichtag gegen die gleiche Zahl ganzer Wochen davor.
 * Nur ganze Wochen zählen (eine halbe Woche würde den Vergleich verzerren); `today` ist der Berliner Tag der Auswertung, heute zählt noch nicht.
 */
export function vergleichAuslandsporto(orders: PortoOrder[], stichtag: string, weeks: number, today: string): PortoVergleich {
  const elapsed = Math.max(0, daysBetween(stichtag, today));
  const n = Math.min(weeks, Math.floor(elapsed / 7));
  const after = portoWindow(orders, stichtag, n, true);
  const before = portoWindow(orders, addDays(stichtag, -n * 7), n, false);
  const delta = (x: number, base: number) => (base > 0 ? x / base - 1 : null);
  return {
    stichtag,
    weeks: n,
    after,
    before,
    deltaOrders: delta(after.orders, before.orders),
    deltaRevenue: delta(after.revenue, before.revenue),
    deltaGesamt: delta(after.revenue + after.versand, before.revenue + before.versand),
    belastbarkeit: belastbarkeit(n * 7, before.orders, after.orders),
  };
}

// ---- Prüfpunkte ----

export interface Pruefpunkt {
  key: string;
  text: string;
  done: boolean;
  note: string;
  doneAt: string | null;
}

export const PRUEFPUNKTE_VORLAGE: ReadonlyArray<Pick<Pruefpunkt, "key" | "text">> = [
  { key: "preisvorschlaege", text: "Preisvorschläge: bei einzelnen Angeboten noch an?" },
  { key: "schweiz-steuer", text: "Schweiz-Bestellung in Billbee: steckt die Schweizer Steuer im Gesamtbetrag?" },
  { key: "billbee-abschaltung", text: "Billbee-Antwort zur Abschaltung am 30.06.2027 eingetragen?" },
];

export const neuePruefpunkte = (): Pruefpunkt[] => PRUEFPUNKTE_VORLAGE.map((p) => ({ ...p, done: false, note: "", doneAt: null }));

/** Setzt Haken und Notiz eines Prüfpunkts (Datum beim Abhaken); unbekannter Schlüssel wirft. */
export function setzePruefpunkt(list: Pruefpunkt[], key: string, done: boolean, note: string, nowIso: string): Pruefpunkt[] {
  if (!list.some((p) => p.key === key)) throw new Error("Prüfpunkt nicht gefunden.");
  return list.map((p) => (p.key === key ? { ...p, done, note: note.slice(0, 500), doneAt: done ? (p.done && p.doneAt ? p.doneAt : nowIso) : null } : p));
}
