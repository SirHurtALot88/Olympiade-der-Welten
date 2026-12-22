/**
 * LOHN JE LAND (22.12.): Faktor auf unsere normale Gehaltsforderung, je Auslandsland. EINE Stelle für alle Gebote und Verträge.
 *
 * Chris 22.12.: „der Lohnregler sollte gerade in Aurelien teurer sein! und in dem anderen Land auch etwas teurer und den 2 schwachen dann günstiger -
 * damit die Teams dort überleben“.
 *
 * Die Zahlen (Aurelien 1,20, Solmara 1,10, Brumeval 0,75, Vesperia 0,65) sind eine Stellschraube des Koordinators nach Chris' Vorgabe, keine Zahl von Chris.
 * Sie gelten nur mit dem Stempel `auslandLohn` (`docs/regeln/ausland-lohn.md`), sonst 1.
 */
import type { KontinentId } from "./schatten-typen";

// @stellschraube
export const LOHN_FAKTOR_LAND: Record<KontinentId, number> = { AUR: 1.2, SOL: 1.1, BRU: 0.75, VES: 0.65 };

export function lohnFaktorLand(kontinent: KontinentId, wirkt: boolean): number {
  return wirkt ? (LOHN_FAKTOR_LAND[kontinent] ?? 1) : 1;
}
