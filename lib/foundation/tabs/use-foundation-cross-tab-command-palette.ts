import { useMemo } from "react";

import { GAME_ENCYCLOPEDIA_ENTRIES } from "@/lib/ui/game-encyclopedia";
import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import { ligaDesKlubs } from "@/lib/schatten/ausland-liga";
import { weltKlub, weltKontinente } from "@/lib/schatten/schatten-anzeige";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { baueSucheZiele, suchForm, type SucheOeffnen } from "@/lib/foundation/suche-ziele";
import { resolveFoundationViewTarget } from "@/lib/foundation/tabs/foundation-page-module-helpers";
import type { FoundationCommandItem, FoundationView } from "@/lib/foundation/tabs/foundation-page-types";

/** Die Klubs der Auslandswelt; das Schild zeigt das Land. Ohne Welt keine Treffer. */
export function baueAuslandSuchTreffer(gameState: GameState, oeffne: (klubId: string) => void): FoundationCommandItem[] {
  const welt = gameState.schattenWelt;
  if (!welt) return [];
  const saison = parseSeasonNumber(gameState.season.id);
  const laender = new Map(weltKontinente(gameState).map((k) => [k.id, k] as const));
  return welt.teams.flatMap((klub) => {
    const stamm = weltKlub(klub.id);
    const land = stamm ? laender.get(stamm.kontinent) : undefined;
    if (!stamm || !land) return [];
    const stufe = ligaDesKlubs(welt, stamm, saison);
    const liga = land.ligen.find((l) => l.stufe === stufe)?.name ?? `Liga ${stufe}`;
    return [
      {
        id: `ausland-${klub.id}`,
        label: stamm.name,
        detail: `${stamm.kuerzel} · ${liga} · Team öffnen`,
        section: "Team" as const,
        schild: land.name,
        keywords: `${stamm.kuerzel} ${land.name} ${liga} ausland team verein klub`,
        run: () => oeffne(klub.id),
      },
    ];
  });
}

export const SUCHE_TREFFER_MAX = 14;

const ART_RANG: Record<FoundationCommandItem["section"], number> = { Seite: 60, Reiter: 40, Weiter: 0, Aktion: 0, Team: 20, Spieler: 10, Lexikon: 0 };

/**
 * Jedes Wort muss irgendwo vorkommen. Rang: wie gut der Name passt (genau, Anfang), dann die Art
 * (Seite vor Reiter vor Team vor Spieler vor Lexikon). Ohne Eingabe stehen „Weiter“ und die Seiten oben.
 */
export function filtereSuchTreffer(items: FoundationCommandItem[], eingabe: string): FoundationCommandItem[] {
  const query = suchForm(eingabe.trim());
  if (!query) {
    return items.slice(0, SUCHE_TREFFER_MAX);
  }
  const tokens = query.split(/\s+/).filter(Boolean);
  return items
    .map((command, index) => {
      const label = suchForm(command.label);
      const haystack = suchForm(`${command.label} ${command.detail} ${command.section} ${command.keywords}`);
      if (!tokens.every((token) => haystack.includes(token))) {
        return null;
      }
      const woerter = label.split(/\s+/);
      const score =
        (label === query ? 1000 : 0) +
        (label.startsWith(query) ? 300 : 0) +
        tokens.filter((token) => label === token).length * 200 +
        tokens.filter((token) => woerter.some((wort) => wort.startsWith(token))).length * 100 +
        ART_RANG[command.section] -
        index / 100000;
      return { command, score };
    })
    .filter((entry): entry is { command: FoundationCommandItem; score: number } => Boolean(entry))
    .sort((left, right) => right.score - left.score)
    .map((entry) => entry.command)
    .slice(0, SUCHE_TREFFER_MAX);
}

export function useFoundationCrossTabCommandPalette(input: {
  activeView: FoundationView;
  activeManagerTeamId: string;
  commandSearch: string;
  gameState: GameState;
  globalNextLabel: string;
  globalNextStatusClass: string;
  gameFlowActionStepCta: string;
  primaryInboxItem: GameInboxItem | null;
  selectedEncyclopediaEntryId: string;
  triggerGlobalNext: () => void | Promise<void>;
  oeffneSuchZiel: (ziel: SucheOeffnen) => void;
  openTeamDrawerById: (teamId: string) => void;
  openPlayerDrawerById: (playerId: string, rosterId?: string | null) => void;
  openEncyclopediaEntry: (termOrId: string) => void;
}) {
  const { oeffneSuchZiel } = input;
  const foundationCommandItems = useMemo<FoundationCommandItem[]>(() => {
    const zielCommands: FoundationCommandItem[] = baueSucheZiele(input.gameState).map((ziel) => ({
      id: ziel.id,
      label: ziel.label,
      detail: ziel.ort,
      section: ziel.art,
      keywords: ziel.stichworte,
      tone:
        ziel.oeffnen.art === "seite" && !ziel.oeffnen.wuensche && resolveFoundationViewTarget(ziel.oeffnen.view) === input.activeView
          ? "ready"
          : undefined,
      run: () => oeffneSuchZiel(ziel.oeffnen),
    }));

    const teamCommands: FoundationCommandItem[] = input.gameState.teams.map((team) => ({
      id: `team-${team.teamId}`,
      label: team.name,
      detail: `${team.shortCode} · Team öffnen`,
      section: "Team" as const,
      keywords: `${team.name} ${team.shortCode} ${team.teamId} team verein kader roster gm ally rival`,
      tone: team.teamId === input.activeManagerTeamId ? "ready" : undefined,
      run: () => {
        input.openTeamDrawerById(team.teamId);
      },
    }));
    const teamById = new Map(input.gameState.teams.map((team) => [team.teamId, team] as const));
    // Auslandsklubs (2.1.): die Teamseite gibt es für sie, sobald der Spielstand eine Auslandswelt hat.
    const auslandCommands = baueAuslandSuchTreffer(input.gameState, input.openTeamDrawerById);
    const rosterByPlayerId = new Map(input.gameState.rosters.map((entry) => [entry.playerId, entry] as const));
    const playerCommands: FoundationCommandItem[] = input.gameState.players.map((player) => {
      const roster = rosterByPlayerId.get(player.id) ?? null;
      const team = roster ? teamById.get(roster.teamId) ?? null : null;
      const teamLabel = team ? `${team.shortCode} · ${team.name}` : "Free Agent";
      const classLabel = [player.className, player.race].filter(Boolean).join(" · ");
      return {
        id: `player-${player.id}`,
        label: player.name,
        detail: `${teamLabel}${classLabel ? ` · ${classLabel}` : ""}`,
        section: "Spieler" as const,
        keywords: [
          player.name,
          player.id,
          player.className,
          player.race,
          player.alignment,
          player.gender,
          ...(player.subclasses ?? []),
          ...(player.traitsPositive ?? []),
          ...(player.traitsNegative ?? []),
          team?.name,
          team?.shortCode,
          roster?.teamId,
          "spieler player profil drawer",
        ].filter(Boolean).join(" "),
        run: () => {
          input.openPlayerDrawerById(player.id, roster?.id ?? null);
        },
      };
    });
    const encyclopediaCommands: FoundationCommandItem[] = GAME_ENCYCLOPEDIA_ENTRIES.map((entry) => ({
      id: `encyclopedia-${entry.id}`,
      label: entry.term,
      detail: `${entry.category} · ${entry.short}`,
      section: "Lexikon" as const,
      keywords: [entry.term, entry.category, entry.short, entry.meaning, entry.usage, ...entry.aliases, ...entry.factors].join(" "),
      tone: input.activeView === "encyclopedia" && input.selectedEncyclopediaEntryId === entry.id ? "ready" : undefined,
      run: () => input.openEncyclopediaEntry(entry.id),
    }));

    return [
      {
        id: "flow-next",
        label: input.globalNextLabel,
        detail: input.primaryInboxItem ? input.primaryInboxItem.description : input.gameFlowActionStepCta,
        section: "Weiter",
        keywords: `weiter next flow leertaste ${input.globalNextLabel}`,
        tone:
          input.globalNextStatusClass === "is-blocked"
            ? "blocked"
            : input.globalNextStatusClass === "is-warning"
              ? "warning"
              : "ready",
        run: input.triggerGlobalNext,
      },
      ...zielCommands,
      ...teamCommands,
      ...auslandCommands,
      ...playerCommands,
      ...encyclopediaCommands,
    ];
  }, [
    input.activeManagerTeamId,
    input.activeView,
    input.gameFlowActionStepCta,
    input.gameState,
    oeffneSuchZiel,
    input.globalNextLabel,
    input.globalNextStatusClass,
    input.openEncyclopediaEntry,
    input.openPlayerDrawerById,
    input.openTeamDrawerById,
    input.primaryInboxItem,
    input.selectedEncyclopediaEntryId,
    input.triggerGlobalNext,
  ]);

  const visibleFoundationCommandItems = useMemo(() => filtereSuchTreffer(foundationCommandItems, input.commandSearch), [
    foundationCommandItems,
    input.commandSearch,
  ]);

  return {
    foundationCommandItems,
    visibleFoundationCommandItems,
  };
}
