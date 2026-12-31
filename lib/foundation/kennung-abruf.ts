/**
 * ERNEUTES ÖFFNEN OHNE ERNEUTE ÜBERTRAGUNG (31.12.): Einsatzliste und Transfermarkt bauen sich bei jedem Öffnen neu auf und holten
 * dabei dieselbe große Antwort noch einmal (nach fünf Saisons Einsatzliste 63 MB). Der Browser hebt je Seite die letzte Antwort mit
 * ihrer Kennung (ETag) auf und fragt mit `If-None-Match` nach: hat sich am Spielstand nichts geändert, kommt nur „304“ zurück.
 * Gefragt wird also jedes Mal, es wird nie ungeprüft Altes gezeigt. Gegenstück am Server: `antwort-kennung.ts`.
 */
type Fach = "einsatzliste" | "transfermarkt";

const gemerkt = new Map<Fach, { url: string; etag: string; daten: unknown }>();

export async function holeMitKennung<T>(fach: Fach, url: string, signal?: AbortSignal): Promise<{ ok: boolean; status: number; daten: T }> {
  const alt = gemerkt.get(fach);
  const passt = alt?.url === url ? alt : null;
  const antwort = await fetch(url, { cache: "no-store", signal, ...(passt ? { headers: { "If-None-Match": passt.etag } } : {}) });
  if (passt && antwort.status === 304) return { ok: true, status: 200, daten: passt.daten as T };
  const daten = (await antwort.json()) as T;
  const etag = antwort.headers.get("etag");
  if (antwort.ok && etag) gemerkt.set(fach, { url, etag, daten });
  return { ok: antwort.ok, status: antwort.status, daten };
}

/** Nur für Tests. */
export function vergissGemerkteAntworten(): void {
  gemerkt.clear();
}
