/**
 * PREISFARBE im Draft-Brett (Chris, 02.01.): Ablöse und Gehalt in den Stufenfarben, günstig = blau (Rangregel: bei Kosten ist
 * Rang 1 das Günstigste). Gerechnet wird NUR mit dem gezeigten Wert (bei einer Spanne dem unteren Rand), damit die Farbe
 * nichts Verdecktes verrät: gleiche Anzeige, gleiche Farbe.
 */
import { gehaltSpanneRaender, mwVerschleiert, type MwSpanneAnzeige } from "@/app/foundation/transfermarkt-modern/tm-format";
import { stufeAusAnteil, type StufenFarbe } from "@/lib/foundation/stufen-farbe";

export function preisPool(werte: ReadonlyArray<number | null | undefined>): number[] {
  return werte.filter((x): x is number => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
}

/** Stufe nach dem Anteil der Angebote, die strikt günstiger sind; ohne Wert oder Spreizung keine Farbe. */
export function preisStufe(wert: number | null | undefined, pool: readonly number[]): StufenFarbe | null {
  if (wert == null || !Number.isFinite(wert) || pool.length < 5 || pool[0] === pool[pool.length - 1]) return null;
  let lo = 0;
  let hi = pool.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (pool[m]! < wert) lo = m + 1;
    else hi = m;
  }
  return stufeAusAnteil(lo / pool.length);
}

/** Der Wert, mit dem die Liste das Gehalt zeigt (wie `gehaltSpanneText`): verschleiert der untere Rand, sonst der Betrag. */
export function gezeigterGehaltWert(gehalt: number | null | undefined, spanne: MwSpanneAnzeige): number | null {
  if (mwVerschleiert(spanne)) return gehaltSpanneRaender(spanne).von;
  return gehalt ?? null;
}
