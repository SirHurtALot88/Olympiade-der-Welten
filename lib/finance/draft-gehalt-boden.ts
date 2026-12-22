/**
 * DRAFT_GEHALT_BODEN: Untergrenze des Gehaltsbudgets in Saison 1 nach dem Startdraft (Stempel `draftGehaltBoden`, Doku `docs/regeln/draft-gehalt-boden.md`).
 *
 * Untergrenze = Gehaelter direkt nach dem Draft + Zuschlag fuer fehlende Kaderplaetze. Beides wird beim Ende des Drafts EINMAL festgehalten
 * (`seasonState.draftGehaltBodenStand`, siehe `draft-gehalt-boden-einfrieren.ts`) und bleibt die Saison ueber gleich: wer verkauft, darf das Gehalt neu vergeben.
 * Diese Datei hat bewusst keine Abhaengigkeit auf die Budgetrechnung (die liest hier).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { draftGehaltBodenAktivFuer } from "@/lib/resolve/draft-gehalt-boden";

/** `umschichtung` = was bis zum Ende des Drafts zwischen Transfer und Gehalt verschoben war (C Jahresgehalt): es steckt schon in `gehalt`, nur spaetere Verschiebungen wirken obendrauf. */
export type DraftGehaltBodenTeam = { gehalt: number; zuschlag: number; umschichtung: number };

/** Gilt nur in Saison 1 (Draft-Vertraege laufen ein Jahr, ab Saison 2 gelten die normalen Regeln). */
export function istErsteSaison(gameState: GameState): boolean {
  const nummer = Number(String(gameState.season?.id ?? "").match(/(\d+)/)?.[1] ?? "");
  return Number.isFinite(nummer) && nummer <= 1;
}

/** Der festgehaltene Stand dieses Teams, `null` ohne Regel, ausserhalb von Saison 1 oder vor dem Ende des Drafts. */
export function draftGehaltBodenVon(gameState: GameState, teamId: string): DraftGehaltBodenTeam | null {
  if (!istErsteSaison(gameState) || !draftGehaltBodenAktivFuer(gameState)) return null;
  const stand = gameState.seasonState?.draftGehaltBodenStand;
  if (!stand || stand.seasonId !== gameState.season.id) return null;
  return stand.teams[teamId] ?? null;
}
