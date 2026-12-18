/**
 * POSTFACH-MELDUNG „Claude-Draft: Monatsdeckel erreicht“ (Chris 18.12.: „bei Erreichen Rückfall und Inbox-Meldung“).
 *
 * Quelle ist `seasonState.kiDraftClaudeHinweis`, den der Liga-Draft setzt, sobald der Deckel des Monats erreicht ist
 * (`neuerClaudeDraftHinweis`, `lib/draft/claude-draft.ts`). Eine Meldung je Monat (Kennung mit dem Monat), reine Info: sie hält nie
 * einen Spieltag auf. Nur menschliche Teams bekommen sie (der Aufrufer filtert über `controlMode`). Rein, kein React.
 */
import type { GameInboxItem, GameState, Team } from "@/lib/data/olyDataTypes";

type Eingabe = { saveId: string; gameState: GameState; team: Team; createdAt: string };

const euro = (x: number) => (Math.round(x * 100) / 100).toString().replace(".", ",");

export function buildKiDraftClaudeDeckelMeldung(input: Eingabe): GameInboxItem[] {
  const hinweis = input.gameState.seasonState.kiDraftClaudeHinweis;
  if (!hinweis || hinweis.art !== "deckel") return [];
  return [
    {
      itemId: `ki_draft_claude_deckel:${input.saveId}:${hinweis.monat}`,
      saveId: input.saveId,
      seasonId: input.gameState.season.id,
      matchday: input.gameState.matchdayState.matchdayId,
      teamId: input.team.teamId,
      category: "news",
      severity: "info",
      title: "Claude-Draft: Monatsdeckel erreicht",
      description: `Der Monatsdeckel für die Claude-Wahl der KI-Teams (${euro(hinweis.deckelUsd)} $, bisher ${euro(hinweis.ausgegebenUsd)} $) ist erreicht. Die KI-Teams draften bis zum nächsten Monat wie bisher mit der Code-KI.`,
      ctaLabel: null,
      targetView: "inboxV2",
      targetParams: { team: input.team.teamId },
      status: "open",
      createdAt: input.createdAt,
      source: "ki_draft_claude_deckel",
    },
  ];
}
