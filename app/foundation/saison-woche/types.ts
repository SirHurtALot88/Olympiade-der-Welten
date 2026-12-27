import type { ProfilHost } from "@/app/foundation/shared/GrossesProfil";
import type { AngebotWeg } from "@/app/foundation/spielerprofil/TabVertrag";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { VorstandAktionFn } from "@/lib/finance/vorstand-aktion-typen";
import type { SaisonstartEmpfehlung, SaisonstartWahl } from "@/lib/foundation/saisonstart-wahlen";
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
  /** Schreibwege der App, die schon für das aktive Team abgesichert sind (Besitz, Raum, Neuladen). */
  aktionen: {
    vorstand: VorstandAktionFn;
    saisonstart: (empfehlung: SaisonstartEmpfehlung, teamId: string) => Promise<{ ok: boolean; meldung: string }>;
    saisonstartSelbst: (art: SaisonstartWahl) => void;
    /** Angebot für einen Spieler im Markt öffnen (dort wird auch verhandelt). */
    kaufAngebot: (playerId: string) => void;
  };
  /** Verhandlung mit einem Spieler, dessen Klub zugestimmt hat, direkt auf der Seite (27.12.). */
  verhandlung?: { profilHost: ProfilHost; weg: AngebotWeg };
  oeffne: {
    ansicht: (ansicht: string) => void;
    spieler: (playerId: string) => void;
    team: (teamId: string) => void;
  };
};
