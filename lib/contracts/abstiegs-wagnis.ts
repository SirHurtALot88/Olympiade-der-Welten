/**
 * WAGNIS NACH DEM ABSTIEG (29.12., Stempel `kiVertragsMass`, Doku `docs/regeln/vertrags-mitte.md`).
 *
 * Chris: auf Pump sofort wieder hochwollen ist eine legitime Taktik, soll aber nicht der Alltag sein. Ob ein Absteiger sie waehlt, haengt am
 * Manager (Ehrgeiz plus Risikofreude), hoechstens etwa jeder vierte. Wer wagt, darf im Jahr nach dem Abstieg mit geliehenem Geld arbeiten wie
 * bisher; die uebrigen sparen. Wer gewagt hat und unten geblieben ist, muss in der Saison danach Teure abgeben.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { kiVertragsMassFuer } from "@/lib/resolve/ki-vertrags-mass";
import { getLeagueOf } from "@/lib/season/league-split";

export const ABSTIEGS_WAGNIS = {
  /** Ehrgeiz (1 bis 10) plus Risikofreude (1 bis 10): ab hier wagt der Manager. */
  schwelle: 13,
  /** Hoechstens dieser Anteil der Absteiger einer Saison, mindestens einer darf. */
  anteil: 0.25,
} as const;

/** `spart` = frisch abgestiegen und vorsichtig; `gescheitert` = gewagt und unten geblieben; `keins` = die Regel betrifft den Klub nicht. */
export type AbstiegsLage = "keins" | "spart" | "wagt" | "gescheitert";

export function abstiegsLage(gameState: GameState, teamId: string): AbstiegsLage {
  if (kiVertragsMassFuer(gameState) !== "neu") return "keins";
  const jetzt = saisonNummer(gameState.season.id);
  if (jetzt == null || getLeagueOf(gameState, teamId) === "liga1") return "keins";
  const logs = gameState.seasonState.leagueMovementLogs ?? [];
  const logVon = (nummer: number) => logs.find((l) => saisonNummer(l.seasonId) === nummer);
  const abstieg = [0, 1, 2].map((zurueck) => logVon(jetzt - zurueck)).find((l) => l?.relegatedTeamIds.includes(teamId));
  if (!abstieg) return "keins";
  const alter = jetzt - (saisonNummer(abstieg.seasonId) ?? jetzt);
  const wagt = wagendeAbsteiger(gameState, abstieg.relegatedTeamIds).includes(teamId);
  // Die Saison nach dem Abstieg ist entschieden, sobald ihr Auf-/Abstiegsprotokoll vorliegt.
  const versuchVorbei = alter === 2 || (alter === 1 && logVon(jetzt) != null);
  if (versuchVorbei) return wagt ? "gescheitert" : "keins";
  return wagt ? "wagt" : "spart";
}

/** Wer von den Absteigern einer Saison wagt: die mutigsten Manager ueber der Schwelle, hoechstens ein Viertel (mindestens einer). */
export function wagendeAbsteiger(gameState: GameState, absteiger: readonly string[]): string[] {
  const mut = (teamId: string) =>
    (gameState.teamIdentities.find((e) => e.teamId === teamId)?.ambition ?? 5) + (getTeamStrategyProfile(gameState, teamId)?.bias.riskTolerance ?? 5);
  return absteiger
    .map((teamId) => ({ teamId, mut: mut(teamId) }))
    .filter((e) => e.mut >= ABSTIEGS_WAGNIS.schwelle)
    .sort((a, b) => b.mut - a.mut || (a.teamId < b.teamId ? -1 : 1))
    .slice(0, Math.max(1, Math.floor(absteiger.length * ABSTIEGS_WAGNIS.anteil)))
    .map((e) => e.teamId);
}

function saisonNummer(seasonId: string): number | null {
  const n = Number(seasonId.match(/(\d+)$/)?.[1]);
  return Number.isFinite(n) ? n : null;
}
