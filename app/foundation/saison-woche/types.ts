import type { GameState } from "@/lib/data/olyDataTypes";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";
import type { KalenderHaltStand } from "@/lib/season/kalender-halt";
import type { Saisonkalender } from "@/lib/season/saison-kalender";

/** Was jede Seite für eine Woche ohne Spiel bekommt (P4 bis P6). Wer mehr braucht, ergänzt hier. */
export type WochenSeitenProps = {
  gameState: GameState;
  saveId: string;
  /** Das aktive Team des Menschen am Bildschirm, nie ein fremdes. */
  teamId: string;
  source: "sqlite" | "prisma";
  roomContext: FoundationRoomContext | null;
  kalender: Saisonkalender;
  halt: KalenderHaltStand;
  /** Den Stand nach einem Schreibweg neu laden. */
  laden: () => Promise<unknown>;
  oeffne: {
    ansicht: (ansicht: string) => void;
    spieler: (playerId: string) => void;
    team: (teamId: string) => void;
  };
};
