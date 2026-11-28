/**
 * Stand der einzelnen Aktualisierungen (laeuft gerade, letzter Lauf, letzter Fehler), je Prozess im Speicher.
 * Fuer die Karte "Aktualisieren" in den Einstellungen; ein Neustart des Servers setzt den Stand zurueck (die Daten selbst bleiben).
 */
export interface SyncStatus {
  running: boolean;
  lastStartedAt: string | null;
  lastFinishedAt: string | null;
  lastError: string | null;
  /** Kurzer Satz zum letzten Lauf, zum Beispiel "2 neue Bestellungen". */
  lastDetail: string | null;
}

declare global {
  // eslint-disable-next-line no-var
  var __lecSyncStatus: Record<string, SyncStatus> | undefined;
}

function table(): Record<string, SyncStatus> {
  return (globalThis.__lecSyncStatus ??= {});
}

export function getSyncStatus(key: string): SyncStatus {
  return { ...(table()[key] ?? { running: false, lastStartedAt: null, lastFinishedAt: null, lastError: null, lastDetail: null }) };
}

/**
 * Fuehrt `fn` aus und merkt sich Beginn, Ende, Fehler und den Kurzsatz. Laeuft schon ein Lauf mit diesem Schluessel, wird nichts gestartet
 * (Rueckgabe null). Fehler werden gemerkt und weitergereicht.
 */
export async function runTracked<T>(key: string, fn: () => Promise<T>, detail?: (r: T) => string): Promise<T | null> {
  const t = table();
  const cur = (t[key] ??= { running: false, lastStartedAt: null, lastFinishedAt: null, lastError: null, lastDetail: null });
  if (cur.running) return null;
  cur.running = true;
  cur.lastStartedAt = new Date().toISOString();
  cur.lastError = null;
  try {
    const r = await fn();
    cur.lastDetail = detail ? detail(r) : null;
    return r;
  } catch (e) {
    cur.lastError = e instanceof Error ? e.message : String(e);
    throw e;
  } finally {
    cur.running = false;
    cur.lastFinishedAt = new Date().toISOString();
  }
}
