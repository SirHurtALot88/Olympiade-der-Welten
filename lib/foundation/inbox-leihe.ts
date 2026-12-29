/**
 * POSTFACH-HINWEIS zur Leihe (KM6, `docs/regeln/leihe.md`): am Saisonende steht jede offene Kaufoption einmal im Postfach, damit man sie nicht
 * verpasst. Info, hält nie etwas auf.
 */
import type { GameInboxItem, GameState, Team } from "@/lib/data/olyDataTypes";
import { geldText, spielerName, teamName } from "@/lib/klub/klub-handel-lesen";
import { geliehene, kaufOptionSperre } from "@/lib/leihe/leihe";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

type Eingabe = { saveId: string; gameState: GameState; team: Team; createdAt: string };

export function buildLeiheMeldungen({ saveId, gameState, team, createdAt }: Eingabe): GameInboxItem[] {
  if (!isSeasonEndPhase(gameState.gamePhase ?? "season_active")) return [];
  return geliehene(gameState, team.teamId)
    .filter((r) => r.leihe!.kaufOption && !r.leihe!.optionGezogen)
    .map((r) => {
      const name = spielerName(gameState, r.playerId);
      const sperre = kaufOptionSperre(gameState, r);
      const von = teamName(gameState, r.leihe!.verleiherTeamId);
      return {
        itemId: `leihe:${saveId}:kaufoption:${gameState.season.id}:${r.playerId}`,
        saveId,
        seasonId: gameState.season.id,
        matchday: gameState.matchdayState.matchdayId,
        teamId: team.teamId,
        category: "transfer" as const,
        severity: "info" as const,
        title: `Kaufoption: ${name}`,
        description: sperre
          ? `${name} geht zum Saisonwechsel zurück zu ${von}. ${sperre}`
          : `Für ${geldText(r.leihe!.kaufOption!)} kannst du ${name} behalten, sonst geht es zurück zu ${von}. Ziehen in der Klub-Akte unter „Leihe“, vor dem Saisonwechsel.`,
        ctaLabel: "Zur Klub-Akte",
        targetView: "klubAkte" as const,
        targetParams: { team: team.teamId },
        status: "open" as const,
        createdAt,
        source: "leihe" as const,
      };
    });
}
