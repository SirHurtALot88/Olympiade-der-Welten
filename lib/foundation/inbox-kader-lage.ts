/**
 * POSTFACH: Fenster zur Saisonmitte, Abgänge per Vorvertrag, Kader unter dem Minimum (23.12., nur Anzeige, nichts davon hält den
 * Spieltag auf). Alles aus dem Spielstand abgeleitet, kein eigener Zustand. Kein React.
 */
import type { GameInboxItem, GameState, Team } from "@/lib/data/olyDataTypes";
import { mittelFensterHinweis } from "@/lib/foundation/transferfenster-mitte-hinweis";
import {
  abgaengeDerSaison,
  abgaengeDerVorsaison,
  abgangsListe,
  kaderLage,
  kaderMinimumSatz,
  kaderMinimumTitel,
} from "@/lib/market/vorvertrag-abgaenge";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

type Eingabe = { saveId: string; gameState: GameState; team: Team; createdAt: string };

export function buildKaderLageMeldungen(input: Eingabe): GameInboxItem[] {
  const { gameState, team, saveId } = input;
  // Während des Liga-Drafts füllt sich der Kader erst.
  if (gameState.seasonState.leagueSetupStatus === "in_progress") return [];
  const seasonId = gameState.season.id;
  const teamId = team.teamId;
  const basis = {
    saveId,
    seasonId,
    matchday: gameState.matchdayState.matchdayId,
    teamId,
    status: "open" as const,
    createdAt: input.createdAt,
    category: "transfer" as const,
    ctaLabel: "Transfermarkt öffnen",
    targetView: "market",
    targetParams: { team: teamId },
  };
  const items: GameInboxItem[] = [];

  const fenster = mittelFensterHinweis(gameState);
  if (fenster) {
    items.push({
      ...basis,
      itemId: `transferfenster_mitte:${saveId}:${seasonId}:${teamId}:${fenster.offen ? "offen" : "vorher"}`,
      severity: fenster.offen ? "warning" : "info",
      title: fenster.titel,
      description: fenster.satz,
      source: "transferfenster_mitte",
    });
  }

  const lage = kaderLage(gameState, teamId);
  const zuWenig = lage.kader > 0 && lage.sicher < lage.minimum;
  const neueSaison = !(gameState.seasonState.matchdayResults ?? []).some((r) => r.seasonId === seasonId && r.status === "preview_applied");
  const abgaenge = isSeasonEndPhase(gameState.gamePhase) ? abgaengeDerSaison(gameState, teamId) : neueSaison ? abgaengeDerVorsaison(gameState, teamId) : [];
  if (abgaenge.length > 0) {
    const eins = abgaenge.length === 1;
    items.push({
      ...basis,
      itemId: `vorvertrag_abgaenge:${saveId}:${seasonId}:${teamId}`,
      severity: zuWenig ? "warning" : "info",
      title: eins ? `${abgaenge[0]!.name} geht ablösefrei` : `${abgaenge.length} Spieler gehen ablösefrei`,
      description: `Per Vorvertrag woanders unterschrieben: ${abgangsListe(abgaenge)}.${zuWenig ? ` ${kaderMinimumSatz(lage)}` : ""}`,
      source: "vorvertrag_abgaenge",
    });
  } else if (zuWenig) {
    items.push({
      ...basis,
      itemId: `kader_minimum:${saveId}:${seasonId}:${teamId}:${lage.sicher}`,
      severity: "warning",
      title: kaderMinimumTitel(lage),
      description: kaderMinimumSatz(lage),
      source: "kader_minimum",
    });
  }
  return items;
}
