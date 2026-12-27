/**
 * Welche Woche ohne Spiel welche Seite hat. Ohne Eintrag bleibt die Startseite, wie sie ist. Winterpause (P5) und Saisonende (P6)
 * tragen ihre Seiten hier ein; jede rendert `WochenSeite`.
 */
import type { ComponentType } from "react";

import AbendWoche from "@/app/foundation/saison-woche/postseason/AbendWoche";
import AbschiedsWoche from "@/app/foundation/saison-woche/postseason/AbschiedsWoche";
import AufstiegsWoche from "@/app/foundation/saison-woche/postseason/AufstiegsWoche";
import NeueSaison from "@/app/foundation/saison-woche/postseason/NeueSaison";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import type { GameState } from "@/lib/data/olyDataTypes";
import { wochenSeitenId, type WochenSeitenId } from "@/lib/foundation/saison-woche/wochen-modell";
import { kalenderHaltStand, type KalenderHaltRaum, type KalenderHaltStand } from "@/lib/season/kalender-halt";
import { kalenderFuer, type Saisonkalender } from "@/lib/season/saison-kalender";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

export const WOCHEN_SEITEN: Partial<Record<WochenSeitenId, ComponentType<WochenSeitenProps>>> = {
  "postseason-1": AufstiegsWoche,
  "postseason-2": AbendWoche,
  "postseason-3": AbschiedsWoche,
};

export type AktiveWochenSeite = {
  Seite: ComponentType<WochenSeitenProps>;
  kalender: Saisonkalender;
  halt: KalenderHaltStand;
};

/** Die Seite der laufenden Woche, oder `null` (kein Kalender, Spieltag, Draft offen, Woche noch ohne Seite). */
export function aktiveWochenSeite(gameState: GameState, raum: KalenderHaltRaum | null): AktiveWochenSeite | null {
  const kalender = kalenderFuer(gameState);
  if (!kalender) return null;
  // Alle Wochen sind zu, es fehlt nur noch die neue Saison (kein Halt mehr, den jemand abwarten müsste).
  if (kalender.abgeschlossen && isSeasonEndPhase(gameState.gamePhase)) {
    return { Seite: NeueSaison, kalender, halt: { woche: kalender.aktuell, menschen: [], wartetAuf: [], gesperrt: null } };
  }
  const halt = kalenderHaltStand(gameState, raum);
  if (!halt || halt.gesperrt) return null;
  const id = wochenSeitenId(halt.woche);
  const Seite = id ? WOCHEN_SEITEN[id] : undefined;
  return Seite ? { Seite, kalender, halt } : null;
}
