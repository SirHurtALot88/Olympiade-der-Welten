/** Höchstzahl je Antwort-Zwischenspeicher (Tabelle, Vorschau, Verlauf, Aufstellung). */
export const ANTWORT_CACHE_MAX = 8;

/** Eintragen mit Obergrenze: der am längsten nicht geschriebene Eintrag geht zuerst. */
export function merkeBegrenzt<V>(cache: Map<string, V>, schluessel: string, wert: V, max = ANTWORT_CACHE_MAX): void {
  cache.delete(schluessel);
  cache.set(schluessel, wert);
  while (cache.size > max) cache.delete(cache.keys().next().value as string);
}
