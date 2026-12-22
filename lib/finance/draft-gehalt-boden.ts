/**
 * DRAFT_GEHALT_BODEN: Untergrenze des Gehaltsbudgets in Saison 1 nach dem Startdraft (Stempel `draftGehaltBoden`, Doku `docs/regeln/draft-gehalt-boden.md`).
 *
 * Untergrenze = Gehaelter direkt nach dem Draft + Spielraum, den die Kasse bis Saisonende traegt (kein Minus). Beides wird beim Ende des Drafts EINMAL festgehalten
 * (`seasonState.draftGehaltBodenStand`, siehe `draft-gehalt-boden-einfrieren.ts`) und bleibt die Saison ueber gleich: wer verkauft, darf das Gehalt neu vergeben.
 * Diese Datei hat bewusst keine Abhaengigkeit auf die Budgetrechnung (die liest hier).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { draftGehaltBodenAktivFuer } from "@/lib/resolve/draft-gehalt-boden";

/** `umschichtung` = was bis zum Ende des Drafts zwischen Transfer und Gehalt verschoben war (C Jahresgehalt): es steckt schon in `gehalt`, nur spaetere Verschiebungen wirken obendrauf. */
export type DraftGehaltBodenTeam = { gehalt: number; spielraum: number; umschichtung: number; /** Bis zum Draft-Ende bar gezahlte Abloesen und Handgelder (C); spaetere schmaelern den Spielraum. */ abloesen?: number };

/** In dieser Saison bar gezahlte Abloesen und Handgelder eines Teams. */
export function gezahlteAbloesen(gameState: GameState, teamId: string): number {
  return (gameState.transferHistory ?? []).reduce(
    (summe, e) => (e.transferType === "buy" && e.toTeamId === teamId && e.seasonId === gameState.season.id ? summe + (e.abloeseSofort ?? e.fee ?? 0) + (e.handgeld ?? 0) : summe),
    0,
  );
}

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
  const team = stand.teams[teamId];
  if (!team) return null;
  // Was seit dem Draft-Ende fuer Kaeufe aus der Kasse ging, steht nicht mehr fuer Gehaelter bereit.
  const seither = Math.max(0, gezahlteAbloesen(gameState, teamId) - (team.abloesen ?? 0));
  return seither > 0 ? { ...team, spielraum: Math.max(0, Math.round((team.spielraum - seither) * 100) / 100) } : team;
}
