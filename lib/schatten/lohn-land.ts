/**
 * LOHN JE LAND (22.12.): Faktor auf unsere normale Gehaltsforderung, je Auslandsland. EINE Stelle für alle Gebote und Verträge.
 *
 * Chris 22.12.: „der Lohnregler sollte gerade in Aurelien teurer sein! und in dem anderen Land auch etwas teurer und den 2 schwachen dann günstiger -
 * damit die Teams dort überleben“.
 *
 * Die Zahlen legt der Thread „Ausland nach denselben Regeln spielen lassen“ fest; bis dahin zahlt jedes Land wie wir (1).
 */
import type { KontinentId } from "./schatten-typen";

export const LOHN_FAKTOR_LAND: Record<KontinentId, number> = { AUR: 1, SOL: 1, BRU: 1, VES: 1 };

export function lohnFaktorLand(kontinent: KontinentId): number {
  return LOHN_FAKTOR_LAND[kontinent] ?? 1;
}
