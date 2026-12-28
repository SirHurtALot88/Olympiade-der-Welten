import type { PersistedSaveGame } from "@/lib/persistence/types";

type SaveSessionCacheEntry = {
  updatedAt: string;
  contentSignature: string;
  save: PersistedSaveGame;
  approxBytes: number;
  /** Schreibvorgaenge seit der letzten echten Vermessung (siehe `writeSaveSessionCache`). */
  schreibenSeitMessung: number;
};

const SAVE_BYTES_NEU_MESSEN = 25;

type Ablage = { eintraege: Map<string, SaveSessionCacheEntry>; bytes: number };

/**
 * EINE Ablage je Prozess, an `globalThis` (24.12.): `server.ts` und die Next-Routen laden dieses Modul getrennt und hielten den Spielstand
 * deshalb doppelt im Speicher (gemessen je rund 80 bis 100 MB). Beide prüfen jeden Treffer gegen Kennung und Signatur der Datenbank.
 */
const ablage = ((globalThis as Record<symbol, unknown>)[Symbol.for("oly.saveSessionCache")] ??= { eintraege: new Map(), bytes: 0 }) as Ablage;
const saveSessionCache = ablage.eintraege;
/**
 * 2 statt 8 Stände (24.12.): jeder Stand belegt rund 80 bis 100 MB und mehr, auf dem 3,7-GB-Server bremste die Grenze 8 nie.
 * Ein verdrängter Stand wird beim nächsten Zugriff neu aus der Datenbank gelesen. Rückweg: `OLY_SPIELSTAND_CACHE_STAENDE=8`.
 */
const DEFAULT_MAX_SAVE_SESSION_CACHE_ENTRIES = Math.max(1, Math.round(Number(process.env.OLY_SPIELSTAND_CACHE_STAENDE) || 2));
// Finding #177: der Eintrags-Deckel allein begrenzt nur die ANZAHL, nicht die GROESSE. Ein voll
// materialisierter 32-Team-Battle-Save (materializePersistedSave(), jeder Spieler/Team/Roster/
// Vertrag/Transferhistorie/Spielprotokoll) ist 800-900MB gross — acht davon waeren ein
// Mehrfaches dessen, was der lange laufende oly-app-Produktionscontainer verkraften soll. Der
// Byte-Deckel greift deshalb ZUSAETZLICH zum Eintrags-Deckel: faellt er unter 8 Eintraege, ist
// er der erste Riegel; haelt der Prozess viele verschiedene GROSSE Saves warm, greift er vor dem
// Eintrags-Deckel.
const DEFAULT_MAX_SAVE_SESSION_CACHE_BYTES = 2_000_000_000;

let maxSaveSessionCacheEntries = DEFAULT_MAX_SAVE_SESSION_CACHE_ENTRIES;
let maxSaveSessionCacheBytes = DEFAULT_MAX_SAVE_SESSION_CACHE_BYTES;

function cacheSignatureForRow(input: { updated_at: string; content_signature?: string }) {
  return input.content_signature?.trim() || input.updated_at;
}

/**
 * Grobe Byte-Schaetzung ueber JSON.stringify — `PersistedSaveGame` ist eine reine Datenstruktur
 * (keine Map/Set/Funktionen), `stringify` erfasst sie also vollstaendig und ist genau genug fuer
 * eine Eviction-Entscheidung. Bewusst NICHT byte-exakt (UTF-16 vs. UTF-8, Objekt-Overhead) —
 * das Ziel ist ein Deckel, keine exakte Speicherbuchhaltung.
 */
function estimateApproxBytes(save: PersistedSaveGame): number {
  try {
    return JSON.stringify(save).length;
  } catch {
    return 0;
  }
}

function trimSaveSessionCache() {
  while (
    saveSessionCache.size > 0 &&
    (saveSessionCache.size > maxSaveSessionCacheEntries || ablage.bytes > maxSaveSessionCacheBytes)
  ) {
    const oldestKey = saveSessionCache.keys().next().value;
    if (!oldestKey) {
      break;
    }
    const oldestEntry = saveSessionCache.get(oldestKey);
    if (oldestEntry) {
      ablage.bytes -= oldestEntry.approxBytes;
    }
    saveSessionCache.delete(oldestKey);
  }
  if (saveSessionCache.size === 0) {
    ablage.bytes = 0;
  }
}

export function setSaveSessionCacheMaxEntries(maxEntries: number) {
  maxSaveSessionCacheEntries = Math.max(1, Math.round(maxEntries));
  trimSaveSessionCache();
}

export function getSaveSessionCacheMaxEntries() {
  return maxSaveSessionCacheEntries;
}

export function setSaveSessionCacheMaxBytes(maxBytes: number) {
  maxSaveSessionCacheBytes = Math.max(1, Math.round(maxBytes));
  trimSaveSessionCache();
}

export function getSaveSessionCacheMaxBytes() {
  return maxSaveSessionCacheBytes;
}

export function saveSessionCacheSizeForTests() {
  return saveSessionCache.size;
}

export function saveSessionCacheApproxBytesForTests() {
  return ablage.bytes;
}

export function readSaveSessionCache(
  saveId: string,
  updatedAt: string,
  contentSignature: string,
): PersistedSaveGame | null {
  const entry = saveSessionCache.get(saveId);
  if (!entry) {
    return null;
  }

  if (entry.updatedAt !== updatedAt || entry.contentSignature !== contentSignature) {
    ablage.bytes -= entry.approxBytes;
    saveSessionCache.delete(saveId);
    return null;
  }

  return entry.save;
}

export function writeSaveSessionCache(save: PersistedSaveGame, contentSignature?: string | null, optionen?: { ohneNeuMessung?: boolean }) {
  const existing = saveSessionCache.get(save.saveId);
  if (existing) {
    ablage.bytes -= existing.approxBytes;
  }
  // `JSON.stringify` ueber den ganzen Save kostete gemessen (Live-Abbild, 21.11.) 150-300 ms je Schreibvorgang und
  // war bei einem KI-Aufstellungslauf ein Zehntel der Zeit. Der Wert dient nur der Verdraengung: ein bereits
  // vermessener Save behaelt seine Schaetzung und wird nur alle SAVE_BYTES_NEU_MESSEN Schreibvorgaenge neu vermessen.
  let approxBytes: number;
  if (existing && (optionen?.ohneNeuMessung || existing.schreibenSeitMessung < SAVE_BYTES_NEU_MESSEN)) {
    approxBytes = existing.approxBytes;
  } else {
    approxBytes = estimateApproxBytes(save);
  }
  saveSessionCache.set(save.saveId, {
    updatedAt: save.updatedAt,
    contentSignature: contentSignature?.trim() || save.updatedAt,
    save,
    approxBytes,
    schreibenSeitMessung: existing && existing.schreibenSeitMessung < SAVE_BYTES_NEU_MESSEN ? existing.schreibenSeitMessung + 1 : 0,
  });
  ablage.bytes += approxBytes;
  trimSaveSessionCache();
}

export function invalidateSaveSessionCache(saveId?: string) {
  if (!saveId) {
    saveSessionCache.clear();
    ablage.bytes = 0;
    return;
  }

  const existing = saveSessionCache.get(saveId);
  if (existing) {
    ablage.bytes -= existing.approxBytes;
  }
  saveSessionCache.delete(saveId);
}

export function buildSaveSessionCacheSignature(input: { updated_at: string; content_signature?: string }) {
  return cacheSignatureForRow(input);
}
