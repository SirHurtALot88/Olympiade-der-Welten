/**
 * Erledigt-Haken des Angebots-Checks (P5): je Artikel ein Eintrag mit Datum und den Zahlen zum Zeitpunkt der Prüfung.
 * Liegt als JSON in `AppSetting` (Schlüssel „angebotErledigt“), kein eigenes Feld am Artikel.
 */
import type { PrismaClient } from "@prisma/client";
import type { AngebotErledigtEintrag } from "./angebotCheck";

export const ANGEBOT_ERLEDIGT_KEY = "angebotErledigt";

export type AngebotErledigtMap = Record<string, AngebotErledigtEintrag>;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Liest das gespeicherte JSON; kaputte Einträge fallen weg. */
export function parseAngebotErledigt(raw: string | null | undefined): AngebotErledigtMap {
  if (!raw) return {};
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const out: AngebotErledigtMap = {};
  for (const [id, e] of Object.entries(v as Record<string, unknown>)) {
    if (!e || typeof e !== "object") continue;
    const o = e as Record<string, unknown>;
    if (typeof o.at !== "string" || Number.isNaN(new Date(o.at).getTime())) continue;
    out[id] = { at: o.at, views: num(o.views), impressions: num(o.impressions), sold: num(o.sold), reportAt: typeof o.reportAt === "string" ? o.reportAt : "" };
  }
  return out;
}

/** Setzt (oder, mit `snapshot` null, löscht) den Haken eines Artikels und liefert die neue Map. */
export function withAngebotErledigt(map: AngebotErledigtMap, articleId: string, entry: AngebotErledigtEintrag | null): AngebotErledigtMap {
  const next = { ...map };
  if (entry) next[articleId] = entry;
  else delete next[articleId];
  return next;
}

export async function loadAngebotErledigt(prisma: PrismaClient): Promise<AngebotErledigtMap> {
  const row = await prisma.appSetting.findUnique({ where: { key: ANGEBOT_ERLEDIGT_KEY } });
  return parseAngebotErledigt(row?.value);
}

export async function saveAngebotErledigt(prisma: PrismaClient, map: AngebotErledigtMap): Promise<void> {
  const value = JSON.stringify(map);
  await prisma.appSetting.upsert({ where: { key: ANGEBOT_ERLEDIGT_KEY }, create: { key: ANGEBOT_ERLEDIGT_KEY, value }, update: { value } });
}
