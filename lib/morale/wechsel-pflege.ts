/**
 * WECHSEL-PFLEGE (27.12., Spur Menschen; Teil „wechsel-pflege“ der Regel `menschenRegel`, baut auf „moral-verhalten“ auf, Doku
 * docs/regeln/menschen.md). Gegen die Haeufung der Wechselwuensche:
 *   1. Der Wunsch faellt schon ab Schwelle + 4 weg (statt + 8).
 *   2. KI-Klubs kuemmern sich um Unzufriedene (Wunsch offen oder Moral unter der eigenen Schwelle), die sie halten wollen: Ansprache und
 *      damit Versprechen zuerst, eher ein Einsatz, kein Training gegen den Wunsch und nicht hart.
 *   3. Wen der KI-Klub nicht halten will, verkauft er lieber.
 * Wen ein Klub halten will, sagt der Charakter des Sportchefs: die staerksten 60 bis 90 % des Kaders (je mehr Harmonie, desto mehr) und
 * sein Nachwuchs. Menschen-Klubs, auch delegierte, beruehrt nur Punkt 1. Rein, ohne Zufall. Zahlen sind Vorschlaege.
 */
import { nachwuchsTalentIds } from "@/lib/ai/ki-nachwuchs";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { MORAL_VERHALTEN_TEIL, MORAL_VERHALTEN_ZAHLEN, wunschSchwelle } from "@/lib/morale/moral-verhalten";
import { getPlayerRosterStrength } from "@/lib/morale/player-morale-service";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const WECHSEL_PFLEGE_TEIL = "wechsel-pflege";

export const WECHSEL_PFLEGE = {
  /** Wunsch vorbei ab Schwelle + so viele Moralpunkte. */
  erholung: 4,
  /** Anteil des Kaders (nach Staerke), den ein KI-Klub halten will: grund + jeHarmonie x Harmonie (0 bis 10). */
  halten: { grund: 0.6, jeHarmonie: 0.03 },
  /** Zugabe in der KI-Aufstellung (so viel wie der Sockel eines offenen Versprechens). */
  einsatzZug: 10,
  /** Verkaufsneigung bei offenem Wunsch, wenn der Klub den Spieler nicht halten will (sonst bleibt das kleine Gewicht). */
  verkaufGewicht: 25,
} as const;

export function wechselPflegeAktiv(gameState: GameState, matchdayId?: string): boolean {
  return menschenTeilAktiv(gameState, MORAL_VERHALTEN_TEIL, matchdayId) && menschenTeilAktiv(gameState, WECHSEL_PFLEGE_TEIL, matchdayId);
}

/** So viele Punkte ueber der Schwelle beenden den Wechselwunsch in diesem Spiel. */
export function wunschErholung(gameState: GameState, matchdayId?: string): number {
  return wechselPflegeAktiv(gameState, matchdayId) ? WECHSEL_PFLEGE.erholung : MORAL_VERHALTEN_ZAHLEN.wunsch.erholung;
}

export type PflegeFall = "halten" | "ziehen-lassen";

/** Die Unzufriedenen eines KI-Klubs, je Spielstand einmal gerechnet (die Aufstellungs-KI fragt je Spieler und Disziplin). */
const merker = new WeakMap<GameState, Map<string, Map<string, PflegeFall>>>();

function faelleVon(gameState: GameState, teamId: string): Map<string, PflegeFall> {
  const faelle = new Map<string, PflegeFall>();
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const controlMode = team ? (getTeamControlSettings(gameState, teamId)?.controlMode ?? (team.humanControlled ? "manual" : "ai")) : null;
  if (controlMode !== "ai") return faelle;

  const spieler = new Map(gameState.players.map((p) => [p.id, p]));
  const moral = new Map((gameState.playerMoraleState ?? []).filter((z) => z.teamId === teamId).map((z) => [z.playerId, z.morale]));
  const wunsch = new Set((gameState.seasonState.wechselWuensche ?? []).filter((w) => w.seit != null && w.teamId === teamId).map((w) => w.playerId));
  const kader = gameState.rosters
    .filter((r) => r.teamId === teamId)
    .flatMap((r) => {
      const player = spieler.get(r.playerId);
      return player ? [{ player, staerke: getPlayerRosterStrength(player, r) }] : [];
    })
    .sort((a, b) => b.staerke - a.staerke || a.player.id.localeCompare(b.player.id));
  const unzufrieden = kader.filter(({ player }) => wunsch.has(player.id) || (moral.get(player.id) ?? 100) < wunschSchwelle(player));
  if (!unzufrieden.length) return faelle;

  const harmonie = getTeamGeneralManager(gameState, teamId)?.profile.harmony ?? 5;
  const plaetze = Math.ceil(kader.length * (WECHSEL_PFLEGE.halten.grund + WECHSEL_PFLEGE.halten.jeHarmonie * harmonie));
  const halten = new Set(kader.slice(0, plaetze).map((k) => k.player.id));
  const talente = nachwuchsTalentIds(gameState, teamId);
  for (const { player } of unzufrieden) faelle.set(player.id, halten.has(player.id) || talente.has(player.id) ? "halten" : "ziehen-lassen");
  return faelle;
}

/** Ist dieser Spieler ein Sorgenfall seines KI-Klubs, und will der Klub ihn halten? `null`: kein Fall, kein KI-Klub oder keine Regel. */
export function pflegeFall(gameState: GameState, teamId: string, playerId: string, matchdayId?: string): PflegeFall | null {
  if (!gameState.playerMoraleState?.length || !wechselPflegeAktiv(gameState, matchdayId)) return null;
  let jeTeam = merker.get(gameState);
  if (!jeTeam) merker.set(gameState, (jeTeam = new Map()));
  let faelle = jeTeam.get(teamId);
  if (!faelle) jeTeam.set(teamId, (faelle = faelleVon(gameState, teamId)));
  return faelle.get(playerId) ?? null;
}

/** Zugabe in der KI-Aufstellung fuer einen Unzufriedenen, den der Klub halten will. */
export function pflegeAufstellungsZug(gameState: GameState, teamId: string, playerId: string, matchdayId: string | null | undefined): number {
  return pflegeFall(gameState, teamId, playerId, matchdayId ?? gameState.matchdayState.matchdayId) === "halten" ? WECHSEL_PFLEGE.einsatzZug : 0;
}
