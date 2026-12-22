/**
 * REHA GEGEN VERLETZUNG (21.12., Stempel `rehaVerletzung`, Chris 21.12.: „pro Stufe so und so viel, ich habe 6 % im Kopf, auf Stufe 5 also 30 % weniger Verletzungszeiten und analog dazu
 * weniger Verletzungschance, relativ gesehen“; Konzept `/mnt/project-files/gebaeude/konzept-21-12.md` Abschnitt 4).
 *
 * Rein und deterministisch, keine Importe aus Gebaeude- oder Fatigue-Code (die rufen hierher). Zwei Wirkungen, beide relativ und mit derselben Leiter:
 *   1. Chance auf Einsatzverletzung: Gefahr x (1 - Minderung). Dieselbe Wurfzahl wie ohne Reha entscheidet, es verschwindet also nur ein Teil der Verletzungen, keine kommt dazu.
 *   2. Dauer: Dauer x (1 - Minderung), die Rundung entscheidet ein Los aus derselben Saat wie der Verletzungswurf (nie abrunden). Eine Verletzung von 1 Spieltag bleibt 1 Spieltag,
 *      keine Verletzung wird kuerzer als 1 Spieltag.
 * Die bisherige Reha-Erholung (+4 bis +24 je Spieltag gegen Ermuedung und damit Ausdauerverletzungen) bleibt unveraendert und wirkt NICHT noch einmal hier.
 * Keine harten Deckel: die Leiter ist linear (Stufe 5 = 30 %), der Gebaeude-Zustand skaliert sie wie jede andere Gebaeudewirkung.
 *
 * `@stellschraube` REHA_PROZENT_JE_STUFE.
 */

/** Relative Minderung je Reha-Stufe in Prozent (Chris 21.12.): Stufe 5 = 30 %. */
export const REHA_PROZENT_JE_STUFE = 6;

/** Die Minderung in Prozent (0 bis 30) fuer Stufe 0 bis 5 bei Gebaeude-Effizienz `effizienzPct` (0 bis 100, Zustand). */
export function rehaMinderungPct(stufe: number, effizienzPct = 100): number {
  const s = Math.max(0, Math.min(5, Math.round(Number.isFinite(stufe) ? stufe : 0)));
  const e = Math.max(0, Math.min(100, Number.isFinite(effizienzPct) ? effizienzPct : 0));
  return Math.round(s * REHA_PROZENT_JE_STUFE * (e / 100) * 100) / 100;
}

/** Faktor auf die Gefahr einer Einsatzverletzung (1 = keine Reha). */
export function rehaChanceFaktor(minderungPct: number): number {
  return 1 - Math.max(0, Math.min(100, minderungPct || 0)) / 100;
}

/**
 * Dauer nach Reha. `los` ist eine gleichverteilte Zahl in [0, 1) aus der Saat des Wurfs.
 * Beispiel Stufe 1 (6 %), Dauer 3: 2,82 Spieltage, also 82 % der Faelle 3 und 18 % der Faelle 2.
 */
export function rehaDauer(dauer: number, minderungPct: number, los: number): number {
  if (!(dauer > 1) || !(minderungPct > 0)) return dauer;
  const ziel = dauer * rehaChanceFaktor(minderungPct);
  const unten = Math.floor(ziel);
  const rest = ziel - unten;
  const ergebnis = los < rest ? unten + 1 : unten;
  return Math.max(1, Math.min(dauer, ergebnis));
}

/** Kurztext fuer Gebaeudekarte und Leiter, z. B. „−18 % Verletzungsdauer und -chance“ (Stufe 0 = leer). */
export function rehaWirkungText(stufe: number): string {
  const pct = rehaMinderungPct(stufe);
  if (pct <= 0) return "";
  return `−${String(pct).replace(".", ",")} % Verletzungsdauer und -chance`;
}
