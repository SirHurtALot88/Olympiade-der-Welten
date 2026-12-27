/**
 * WOCHEN OHNE SPIEL SPERREN DEN SPIELTAG (27.12., Gesamtkonzept Etappe 1, Pakete P4 bis P6). Der Kalender selbst sperrt nichts
 * (`docs/regeln/saison-kalender.md`); das macht diese eine Funktion. Sie gilt nur für Wochen, die schon eine eigene Seite haben:
 * sonst stünde ein neues Spiel vor einer Woche, die niemand beenden kann.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { wochenSeitenId, type WochenSeitenId } from "@/lib/foundation/saison-woche/wochen-modell";
import { kalenderHaltStand, type KalenderHaltRaum } from "@/lib/season/kalender-halt";

/** Grund im Spieltagslauf (`blockingReasons`). */
export const KALENDER_WOCHE_OFFEN = "kalender_woche_offen";

/** Wochen mit Bildschirm. Wer eine neue Wochenseite baut, trägt sie hier ein (und in `WOCHEN_SEITEN`). */
export const WOCHEN_MIT_SEITE: readonly WochenSeitenId[] = [
  "preseason-1",
  "preseason-2",
  "preseason-3",
  "winterpause-1",
  "winterpause-2",
  "winterpause-3",
  "postseason-1",
  "postseason-2",
  "postseason-3",
];

/**
 * `true`: gerade läuft eine Woche ohne Spiel, und mindestens ein Mensch ist noch nicht fertig. Ohne Menschen (oder wenn alle
 * abgegeben haben) sperrt nichts, damit reine KI-Läufe weiterspielen können.
 */
export function kalenderSperrtSpieltag(gameState: GameState, raum: KalenderHaltRaum | null = null): boolean {
  const stand = kalenderHaltStand(gameState, raum);
  if (!stand) return false;
  const id = wochenSeitenId(stand.woche);
  return id != null && WOCHEN_MIT_SEITE.includes(id) && stand.wartetAuf.length > 0;
}
