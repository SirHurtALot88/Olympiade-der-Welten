import type { PrismaClient } from "@prisma/client";

/**
 * Erscheinungsdatum je Set (YGOPRODeck cardsets.php). Früher für die Stichtag-Regel „ältere Editionen = 19 %“ (08.12.2026); seit Chris'
 * Neufassung vom 12.12.2026 nur noch Anzeige in der Stichtag-Liste (die Edition entscheidet den Topf nicht mehr).
 * Gespeichert in AppSetting `ygo.setDates` (Präfix → frühestes TCG-Datum), höchstens einmal in 7 Tagen neu geladen. Die Seiten lesen nur
 * den Speicher, nie das Netz.
 */

export const YGO_CARDSETS_URL = "https://db.ygoprodeck.com/api/v7/cardsets.php";
const KEY = "ygo.setDates";
const MAX_AGE_MS = 7 * 86_400_000;

interface Stored {
  at: string;
  dates: Record<string, string>;
}

/** Set-Präfix eines Set-Codes: "RA02-DE009" → "RA02". */
export function setPrefix(setCode: string | null | undefined): string | null {
  const p = (setCode ?? "").trim().toUpperCase().split("-")[0];
  return /^[A-Z0-9]{2,6}$/.test(p) ? p : null;
}

/** Präfix → frühestes Erscheinungsdatum (bei Neuauflagen mit gleichem Präfix zählt das erste). */
export function buildSetDates(sets: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!Array.isArray(sets)) return out;
  for (const s of sets as { set_code?: unknown; tcg_date?: unknown }[]) {
    const code = typeof s.set_code === "string" ? s.set_code.trim().toUpperCase() : "";
    const date = typeof s.tcg_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.tcg_date) ? s.tcg_date : null;
    if (!code || !date) continue;
    if (!out[code] || date < out[code]) out[code] = date;
  }
  return out;
}

export async function loadSetDates(prisma: PrismaClient): Promise<Record<string, string>> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return {};
  try {
    return (JSON.parse(row.value) as Stored).dates ?? {};
  } catch {
    return {};
  }
}

/** Lädt die Set-Daten neu, wenn sie fehlen oder älter als 7 Tage sind. Fehler lassen den alten Stand stehen. */
export async function refreshSetDates(prisma: PrismaClient, fetchFn: typeof fetch = fetch, now: Date = new Date()): Promise<boolean> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (row) {
    try {
      if (now.getTime() - Date.parse((JSON.parse(row.value) as Stored).at) < MAX_AGE_MS) return false;
    } catch {
      /* neu laden */
    }
  }
  try {
    const res = await fetchFn(YGO_CARDSETS_URL, { headers: { Accept: "application/json" } });
    if (!res.ok) return false;
    const dates = buildSetDates(await res.json());
    if (Object.keys(dates).length < 100) return false;
    const value = JSON.stringify({ at: now.toISOString(), dates } satisfies Stored);
    await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
    return true;
  } catch {
    return false;
  }
}
