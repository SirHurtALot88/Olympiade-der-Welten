/**
 * WER PER VORVERTRAG GEHT, und was das für die Kadergröße heißt (23.12., nur Anzeige). Gelesen wird `seasonState.vorvertraege`:
 *   - „zugesagt“ (ohne offene Bestätigung): er geht zum Saisonende, steht aber noch im Kader;
 *   - „vollzogen“: er ist schon weg.
 * Nach dem Saisonwechsel heißen die Abgänge der Vorsaison weiter so (`abgaengeDerVorsaison`).
 */
import type { GameState, VorvertragRecord } from "@/lib/data/olyDataTypes";
import { deriveRosterTargets } from "@/lib/foundation/roster-limits";
import { vorsaisonId } from "@/lib/season/league-history";

export type VorvertragsAbgang = { playerId: string; name: string; klub: string; vollzogen: boolean };

function abgaenge(gameState: GameState, teamId: string, seasonId: string | null): VorvertragsAbgang[] {
  if (!seasonId) return [];
  const klubName = (v: VorvertragRecord) => v.ausland?.name ?? gameState.teams.find((t) => t.teamId === v.zielTeamId)?.name ?? "einem anderen Klub";
  return (gameState.seasonState.vorvertraege ?? [])
    .filter((v) => v.seasonId === seasonId && v.vonTeamId === teamId && (v.status === "vollzogen" || (v.status === "zugesagt" && v.bestaetigungOffen !== true)))
    .map((v) => ({
      playerId: v.playerId,
      name: gameState.players.find((p) => p.id === v.playerId)?.name ?? "Spieler",
      klub: klubName(v),
      vollzogen: v.status === "vollzogen",
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
}

export const abgaengeDerSaison = (gameState: GameState, teamId: string) => abgaenge(gameState, teamId, gameState.season.id);
export const abgaengeDerVorsaison = (gameState: GameState, teamId: string) => abgaenge(gameState, teamId, vorsaisonId(gameState.season.id));

export type KaderLage = {
  /** Spieler im Kader heute. */
  kader: number;
  /** Davon ohne die, die schon woanders unterschrieben haben. */
  sicher: number;
  minimum: number;
  /** Noch im Kader, aber schon woanders unterschrieben. */
  gehen: number;
};

export function kaderLage(gameState: GameState, teamId: string): KaderLage {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const identitaet = gameState.teamIdentities?.find((i) => i.teamId === teamId) ?? null;
  const spieler = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const gehen = abgaengeDerSaison(gameState, teamId).filter((a) => spieler.has(a.playerId)).length;
  return { kader: spieler.size, sicher: spieler.size - gehen, minimum: deriveRosterTargets(team, identitaet).playerMin, gehen };
}

export function kaderMinimumTitel({ kader, minimum }: KaderLage): string {
  return kader < minimum ? "Kader unter dem Minimum" : "Kader bald unter dem Minimum";
}

export function kaderMinimumSatz({ kader, sicher, minimum, gehen }: KaderLage): string {
  const fehlen = minimum - sicher;
  const nachkaufen = `Kaufe mindestens ${fehlen} Spieler nach.`;
  if (gehen > 0) return `${gehen} ${gehen === 1 ? "Spieler hat" : "Spieler haben"} schon woanders unterschrieben: dann bleiben ${sicher} von mindestens ${minimum}. ${nachkaufen}`;
  return `Du hast ${kader} Spieler, das Minimum ist ${minimum}. ${nachkaufen}`;
}

/** „Dark Lady zu Zerstörer-Haufen, Chromasyl zu …“ */
export function abgangsListe(liste: readonly VorvertragsAbgang[]): string {
  return liste.map((a) => `${a.name} zu ${a.klub}`).join(", ");
}
