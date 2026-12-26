/**
 * SPUR MENSCHEN, Schritt „karriere-vorzeichen“ nach dem Spieltag: gehört M11 (Karriereende rechtzeitig). Noch leer (M1, nur Fundament).
 *
 * Regeln für das Paket: rein (neuer Stand oder dieselbe Referenz), vor jeder Wirkung `menschenTeilAktiv(gameState, "<teil>",
 * kontext.matchdayId)` fragen und den Teil in `MENSCHEN_TEILE` (lib/resolve/menschen-regel.ts) eintragen.
 */
import type { MenschenSchritt } from "@/lib/season/menschen/kontext";

export const menschenKarriereVorzeichen: MenschenSchritt = (gameState) => gameState;
