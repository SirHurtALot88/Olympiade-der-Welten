import type { PrismaClient } from "@prisma/client";
import { cleanCalendar, cleanDone, cleanSettings, cleanState, DEFAULT_SETTINGS, type CalendarItem, type DoneMap, type EntryKind, type MorningEntry, type MorningSettings, type MorningState, EMPTY_STATE } from "./morning";

/** Alles im Morgenbericht liegt als JSON in `AppSetting` (keine eigene Tabelle). */
const KEY_SETTINGS = "morningSettings";
const KEY_STATE = "morningState";
const KEY_LAST = "morningLastReport";
const KEY_CALENDAR = "morningCalendar";
const KEY_DONE = "morningDone";

async function readJson(prisma: PrismaClient, key: string): Promise<unknown> {
  const row = await prisma.appSetting.findUnique({ where: { key } });
  if (!row) return undefined;
  try {
    return JSON.parse(row.value) as unknown;
  } catch {
    return undefined;
  }
}

async function writeJson(prisma: PrismaClient, key: string, v: unknown): Promise<void> {
  const value = JSON.stringify(v);
  await prisma.appSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
}

export async function loadMorningSettings(prisma: PrismaClient): Promise<MorningSettings> {
  const v = await readJson(prisma, KEY_SETTINGS);
  // Kopie: Aufrufer dürfen das Ergebnis ändern, ohne die Voreinstellung im Prozess zu verbiegen.
  return v === undefined ? { ...DEFAULT_SETTINGS } : cleanSettings(v);
}

export async function saveMorningSettings(prisma: PrismaClient, s: MorningSettings): Promise<void> {
  await writeJson(prisma, KEY_SETTINGS, cleanSettings(s));
}

export async function loadMorningState(prisma: PrismaClient): Promise<MorningState> {
  const v = await readJson(prisma, KEY_STATE);
  return v === undefined ? { ...EMPTY_STATE, rennerShown: {}, offen: {} } : cleanState(v);
}

export async function saveMorningState(prisma: PrismaClient, s: MorningState): Promise<void> {
  await writeJson(prisma, KEY_STATE, s);
}

/** Abgehakte Einträge (Häkchen auf der Seite „Heute“). */
export async function loadMorningDone(prisma: PrismaClient, today: string): Promise<DoneMap> {
  return cleanDone(await readJson(prisma, KEY_DONE), today);
}

/** Häkchen setzen (`done`) oder entfernen. */
export async function setMorningDone(prisma: PrismaClient, today: string, key: string, done: { title: string; kind: EntryKind } | null): Promise<DoneMap> {
  const cur = await loadMorningDone(prisma, today);
  if (done) cur[key] = { day: today, title: done.title, kind: done.kind };
  else delete cur[key];
  await writeJson(prisma, KEY_DONE, cur);
  return cur;
}

export async function loadMorningCalendar(prisma: PrismaClient): Promise<CalendarItem[]> {
  return cleanCalendar(await readJson(prisma, KEY_CALENDAR));
}

/** Der zuletzt gespeicherte Bericht, den die Seite „Heute“ zeigt. */
export interface StoredReport {
  day: string;
  at: string;
  summary: string;
  entries: MorningEntry[];
  /** Wurde ein Push verschickt (mindestens ein Handy erreicht)? */
  pushed: boolean;
}

export async function loadLastReport(prisma: PrismaClient): Promise<StoredReport | null> {
  const v = await readJson(prisma, KEY_LAST);
  if (!v || typeof v !== "object") return null;
  const r = v as Partial<StoredReport>;
  if (typeof r.day !== "string" || typeof r.summary !== "string" || !Array.isArray(r.entries)) return null;
  return { day: r.day, at: typeof r.at === "string" ? r.at : "", summary: r.summary, entries: r.entries as MorningEntry[], pushed: r.pushed === true };
}

export async function saveLastReport(prisma: PrismaClient, r: StoredReport): Promise<void> {
  await writeJson(prisma, KEY_LAST, r);
}
