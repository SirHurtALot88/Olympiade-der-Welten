/**
 * Welche Woche ohne Spiel welche Seite hat. Ohne Eintrag bleibt die Startseite, wie sie ist. Winterpause (P5) und Saisonende (P6)
 * tragen ihre Seiten hier ein; jede rendert `WochenSeite`.
 */
import dynamic from "next/dynamic";
import type { ComponentType } from "react";

import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import type { GameState } from "@/lib/data/olyDataTypes";
import { wochenSeitenId, type WochenSeitenId } from "@/lib/foundation/saison-woche/wochen-modell";
import { kalenderHaltStand, type KalenderHaltRaum, type KalenderHaltStand } from "@/lib/season/kalender-halt";
import { kalenderFuer, type Saisonkalender } from "@/lib/season/saison-kalender";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

export const WOCHEN_SEITEN: Partial<Record<WochenSeitenId, ComponentType<WochenSeitenProps>>> = {
  "preseason-1": dynamic(() => import("@/app/foundation/saison-woche/preseason/VorstandSponsorWoche"), { ssr: false }),
  "preseason-2": dynamic(() => import("@/app/foundation/saison-woche/preseason/GrosserMarktWoche"), { ssr: false }),
  "preseason-3": dynamic(() => import("@/app/foundation/saison-woche/preseason/KaderStehtWoche"), { ssr: false }),
  "winterpause-1": dynamic(() => import("@/app/foundation/saison-woche/WinterpauseSeite"), { ssr: false }),
  "winterpause-2": dynamic(() => import("@/app/foundation/saison-woche/WinterpauseSeite"), { ssr: false }),
  "winterpause-3": dynamic(() => import("@/app/foundation/saison-woche/WinterpauseSeite"), { ssr: false }),
  "postseason-1": dynamic(() => import("@/app/foundation/saison-woche/postseason/AufstiegsWoche"), { ssr: false }),
  "postseason-2": dynamic(() => import("@/app/foundation/saison-woche/postseason/AbendWoche"), { ssr: false }),
  "postseason-3": dynamic(() => import("@/app/foundation/saison-woche/postseason/AbschiedsWoche"), { ssr: false }),
};

/** Alle Wochen sind zu, es fehlt nur noch „Neue Saison beginnen“. */
const NeueSaison = dynamic(() => import("@/app/foundation/saison-woche/postseason/NeueSaison"), { ssr: false });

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
