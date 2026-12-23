import type { GameState } from "@/lib/data/olyDataTypes";
import type { LeagueLeaderCategory } from "@/lib/foundation/league-leaders-service";

/** Was die Shell der Bestenliste (Ansicht „Liga-Leaders“ und Historie „Rekorde & Legenden“) mitgibt. */
export interface LeagueLeadersClientProps {
  categories: LeagueLeaderCategory[];
  selectedTeamId: string | null;
  seasonLabel: string;
  /** Voller Spielstand; ohne ihn zeigt die Seite nur „lädt“. */
  gameState?: GameState | null;
  returnContext?: { playerId: string; playerName: string } | null;
  onReturnToPlayer?: () => void;
  onOpenPlayer: (playerId: string) => void;
}
