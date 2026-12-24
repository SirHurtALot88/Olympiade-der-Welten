/**
 * VERWEIGERUNG (rein, Stempel `leidenBehandlung`): sehr selten tritt ein schwer belasteter Spieler am nächsten Spieltag nicht an.
 * Angekündigt wird nach dem gewerteten Spieltag, mit Grund im Postfach. Die Aufstellung bleibt lösbar: höchstens einer je Team, nie zweimal
 * hintereinander und nur, wenn danach noch mehr Einsatzfähige da sind als der Spieltag Plätze hat (plus Reserve).
 */
import type { GameState, Player, PlayerLeidenRecord } from "@/lib/data/olyDataTypes";
import { istEinsetzbar } from "@/lib/fatigue/fatigue-injury-service";
import { saatAus, zufall } from "@/lib/schatten/schatten-kern";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";
import { VERWEIGERUNG_CHANCE, VERWEIGERUNG_IN_BEHANDLUNG, VERWEIGERUNG_VERANLAGT } from "./leiden-tabelle";
import type { LeidenId } from "./leiden-icons";

/** Einsatzfähige, die nach der Verweigerung über die Plätze des Spieltags hinaus bleiben müssen (Verletzung im ersten Durchgang). */
const RESERVE = 2;
/** Plätze je Spieltag, falls der Spielplan keine nennt. */
const PLAETZE_OHNE_PLAN = 12;

const EIGENSCHAFTEN: Partial<Record<LeidenId, readonly string[]>> = {
  depression: ["fainthearted", "faintheart", "paranoid"],
  sucht: ["diva", "gambler", "scandalous"],
  angststoerung: ["fainthearted", "faintheart", "timid"],
};

const eigenschaften = (p: Player) => new Set([...(p.traitsPositive ?? []), ...(p.traitsNegative ?? [])].map((t) => t.trim().toLowerCase()));

/** Schwere Depression und Sucht können dazu führen; die Angststörung nur bei passendem Charakter. */
export function verweigerungsFall(player: Player): { l: PlayerLeidenRecord; veranlagt: boolean } | null {
  const traits = eigenschaften(player);
  for (const l of player.leiden ?? []) {
    if (l.bleibt || l.stufe < 3) continue;
    const veranlagt = (EIGENSCHAFTEN[l.id] ?? []).some((t) => traits.has(t));
    if (l.id === "depression" || l.id === "sucht" || (l.id === "angststoerung" && veranlagt)) return { l, veranlagt };
  }
  return null;
}

/** Der Grund als Satz für das Postfach: ernst, knapp, ohne Geschlecht. */
export function verweigerungsGrund(leidenId: LeidenId, name: string): string {
  if (leidenId === "sucht") return `Rückfall: ${name} fehlt beim Abschlusstraining und tritt nicht an.`;
  if (leidenId === "angststoerung") return `Die Angststörung ist zurzeit zu stark: ${name} traut sich den Auftritt nicht zu.`;
  return `Die Depression ist zurzeit zu schwer: ${name} bittet um eine Pause und tritt nicht an.`;
}

export type Verweigerung = { matchdayId: string; playerId: string; teamId: string; mindestKader: number; leidenId: LeidenId; stufe: 1 | 2 | 3 };

export function wuerfleVerweigerungen(input: {
  gameState: GameState;
  saveId: string;
  seasonId: string;
  matchdayId: string;
  /** Fälle, die an diesem Spieltag bezahlt behandelt wurden (`playerId|leidenId`). */
  behandelt: ReadonlySet<string>;
}): Verweigerung[] {
  const { gameState, saveId, seasonId, matchdayId, behandelt } = input;
  const ids = gameState.season.matchdayIds ?? [];
  const naechster = ids[ids.indexOf(matchdayId) + 1];
  if (ids.indexOf(matchdayId) < 0 || !naechster) return [];
  const plan = getSeasonDisciplineScheduleEntry(gameState, naechster);
  const plaetze = (plan?.discipline1?.playerCount ?? 0) + (plan?.discipline2?.playerCount ?? 0) || PLAETZE_OHNE_PLAN;
  const vorher = new Set((gameState.seasonState.leidenStand?.verweigert ?? []).filter((v) => v.matchdayId === matchdayId).map((v) => v.playerId));
  const vonId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const neue: Verweigerung[] = [];
  const teamsMit = new Set<string>();
  for (const eintrag of [...gameState.rosters].sort((a, b) => a.playerId.localeCompare(b.playerId))) {
    const { teamId, playerId } = eintrag;
    const player = vonId.get(playerId);
    if (!player?.leiden?.length || teamsMit.has(teamId) || vorher.has(playerId)) continue;
    const fall = verweigerungsFall(player);
    if (!fall) continue;
    const chance = VERWEIGERUNG_CHANCE * (fall.veranlagt ? VERWEIGERUNG_VERANLAGT : 1) * (behandelt.has(`${playerId}|${fall.l.id}`) ? VERWEIGERUNG_IN_BEHANDLUNG : 1);
    if (zufall(saatAus(`${saveId}:${seasonId}:${naechster}:verweigert:${playerId}`))() >= chance) continue;
    if (!istEinsetzbar(gameState, playerId, teamId, naechster)) continue;
    const fit = gameState.rosters.filter((r) => r.teamId === teamId && istEinsetzbar(gameState, r.playerId, teamId, naechster)).length;
    if (fit - 1 < plaetze + RESERVE) continue;
    teamsMit.add(teamId);
    neue.push({ matchdayId: naechster, playerId, teamId, mindestKader: plaetze, leidenId: fall.l.id, stufe: fall.l.stufe });
  }
  return neue;
}
