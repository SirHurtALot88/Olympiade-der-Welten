/**
 * REPLAY-ABLAGE BEIM BUCHEN (06.12., docs/design/replay-gebucht-06-12.md) — Server-Seite.
 *
 * Baut beim Buchen einer Disziplin-Seite die Team-Eingaben ab, mit denen der Motor diese Seite gerechnet
 * hat (s. `arena-replay-umschlag.ts`). Zwei Sicherungen, damit nie ein falscher Umschlag liegt:
 *
 *  1. Nur motor-gebuchte Disziplinen (`arenaVorlauf.disziplinen[d].status === "arena"` mit Eingabe-Hash).
 *  2. Der Eingabe-Hash wird auf dem Buchungsstand neu gerechnet und muss dem des Vorlaufs gleichen — dann
 *     sind Kader, Aufstellung und Strategie hier dieselben wie im gebuchten Lauf. Weicht er ab, wird NICHTS
 *     abgelegt; die Arena zeigt dann einen ehrlichen Hinweis statt eines angeblich gebuchten Replays.
 *
 * SPARSAM: abgelegt werden nur die Spielgruppen (Fixture-Paar bzw. Vierer-Pod), in denen ein menschlich
 * gefuehrtes Team spielt (`getManualControlTeamIds`) — nur die zeigt die Spieltags-Arena (sie zeigt immer
 * das Spiel des aktiven Managers). Mit `alleGruppen: true` (Tests, Messung) alle Gruppen.
 */
import type { ArenaVorlaufDisziplinEintrag, GameState } from "@/lib/data/olyDataTypes";
import { buildArenaTeam } from "@/lib/foundation/battle-arena/arena-kader-adapter";
import { buildArenaAufstellung } from "@/lib/foundation/battle-arena/arena-aufstellung-adapter";
import { leseTeamStrategie } from "@/lib/foundation/battle-arena/arena-strategie-adapter";
import {
  ARENA_REPLAY_VERSION,
  replayFuerTeam,
  type ArenaReplayAntwort,
  type ArenaReplayDisziplin,
  type ArenaReplayTeam,
} from "@/lib/foundation/battle-arena/arena-replay-umschlag";
import { berechneAktuellenArenaEingabeHash, type MatchdayResolveScope } from "@/lib/foundation/matchday-resolve-snapshot";
import { getManualControlTeamIds } from "@/lib/foundation/team-control-settings";
import { ermittleArenaVerletzungsstand } from "@/lib/fatigue/fatigue-injury-service";
import { istStrategieVorlagenAktiv } from "@/lib/lineups/strategie-vorlagen";
import { findeSpieltagsFixtures } from "@/lib/resolve/battle-mode-pps-duell";
import { BATTLEFIELD_DISCIPLINE_ID, MINI_DM_DISCIPLINE_ID } from "@/lib/season/season-discipline-schedule";
import { getMiniDmPodsForMatchday, getPodsForMatchday } from "@/lib/season/mini-dm-pod-schedule";

/**
 * Die Spielgruppen einer Disziplin an diesem Spieltag — dieselbe Weiche wie der Eingabe-Hash
 * (`berechneAktuellenArenaEingabeHash`): Battlefield und Bahn-Pod-Tage als Vierer-Pods, Mini-DM als
 * Mini-DM-Pods, alles andere als Fixture-Paare (Heim zuerst).
 */
export function arenaSpielgruppen(
  gameState: GameState,
  scope: MatchdayResolveScope,
  disciplineId: string,
  eintrag: Pick<ArenaVorlaufDisziplinEintrag, "format">,
): string[][] {
  if (disciplineId === BATTLEFIELD_DISCIPLINE_ID || eintrag.format === "bahn_pod") {
    return getPodsForMatchday(gameState, scope.matchdayId, disciplineId, { saveId: scope.saveId }).map((pod) => [...pod.teamIds]);
  }
  if (disciplineId === MINI_DM_DISCIPLINE_ID) {
    return getMiniDmPodsForMatchday(gameState, scope.matchdayId, { saveId: scope.saveId }).map((pod) => [...pod.teamIds]);
  }
  return findeSpieltagsFixtures(gameState, scope.matchdayId).map((fixture) => [fixture.homeTeamId, fixture.awayTeamId]);
}

/**
 * Die Team-Eingaben, wie Eingabe-Hash und Runner sie bauen (`bereiteFixturesVor`, `bereite*PodsVor`): Kader mit dem
 * Verletzungsstand des Spieltags, Aufstellung des Spieltags, Strategie-Vorlage (nur mit Flagge).
 */
export function baueArenaReplayTeams(
  gameState: GameState,
  scope: MatchdayResolveScope,
  disciplineId: string,
  teamIds: readonly string[],
): Record<string, ArenaReplayTeam> {
  const verletzungsstand = ermittleArenaVerletzungsstand({ gameState, saveId: scope.saveId, seasonId: scope.seasonId, matchdayId: scope.matchdayId });
  const strategieAn = istStrategieVorlagenAktiv();
  const teams: Record<string, ArenaReplayTeam> = {};
  for (const teamId of teamIds) {
    if (teams[teamId]) continue;
    const strategie = strategieAn ? leseTeamStrategie(gameState, teamId, scope.matchdayId, disciplineId) : null;
    teams[teamId] = {
      kader: buildArenaTeam(gameState, teamId, undefined, verletzungsstand),
      aufstellung: buildArenaAufstellung(gameState, teamId, scope.matchdayId, verletzungsstand),
      ...(strategie != null ? { strategie } : {}),
    };
  }
  return teams;
}

export function baueArenaReplayDisziplin(input: {
  /** Der Spielstand, auf dem gebucht wurde (VOR dem Apply dieser Seite). */
  gameState: GameState;
  scope: MatchdayResolveScope;
  disciplineId: string;
  side: "d1" | "d2";
  eintrag: ArenaVorlaufDisziplinEintrag | null | undefined;
  gebuchtAm: string;
  alleGruppen?: boolean;
}): ArenaReplayDisziplin | null {
  const { gameState, scope, disciplineId, eintrag } = input;
  if (!eintrag || eintrag.status !== "arena" || !eintrag.eingabeHash) return null;
  // Sicherung 2: nur ablegen, was nachweislich der gebuchte Lauf war.
  if (berechneAktuellenArenaEingabeHash(gameState, scope, disciplineId, eintrag) !== eintrag.eingabeHash) return null;

  const menschlich = input.alleGruppen ? null : getManualControlTeamIds(gameState);
  const gruppen = arenaSpielgruppen(gameState, scope, disciplineId, eintrag).filter(
    (gruppe) => menschlich == null || gruppe.some((teamId) => menschlich.has(teamId)),
  );
  if (gruppen.length === 0) return null;

  const teams = baueArenaReplayTeams(gameState, scope, disciplineId, gruppen.flat());
  return {
    version: ARENA_REPLAY_VERSION,
    disciplineId,
    side: input.side,
    eingabeHash: eintrag.eingabeHash,
    gebuchtAm: input.gebuchtAm,
    gruppen,
    teams,
  };
}

/**
 * Die Ablage fuer alle Seiten, die DIESER Apply neu schreibt. Leer, wenn kein Vorlauf vorliegt
 * (Manager-Modus, PPS-Bruecke) oder keine Seite motor-gebucht ist.
 */
export function baueArenaReplayAblage(input: {
  gameState: GameState;
  scope: MatchdayResolveScope;
  seiten: ReadonlyArray<"d1" | "d2">;
  gebuchtAm: string;
  alleGruppen?: boolean;
}): Record<string, ArenaReplayDisziplin> {
  const { gameState, scope } = input;
  const record = (gameState.seasonState.matchdayResolveSnapshots ?? []).find(
    (entry) => entry.saveId === scope.saveId && entry.seasonId === scope.seasonId && entry.matchdayId === scope.matchdayId,
  );
  const vorlauf = record?.arenaVorlauf ?? null;
  if (!vorlauf || vorlauf.matchdayId !== scope.matchdayId) return {};
  const spieltag = (gameState.seasonState.disciplineSchedule ?? []).find((e) => e.matchdayId === scope.matchdayId) as
    | { discipline1?: { disciplineId?: string } | null; discipline2?: { disciplineId?: string } | null }
    | undefined;
  const ablage: Record<string, ArenaReplayDisziplin> = {};
  for (const side of input.seiten) {
    const disciplineId = (side === "d1" ? spieltag?.discipline1 : spieltag?.discipline2)?.disciplineId ?? null;
    if (!disciplineId) continue;
    try {
      const eintrag = baueArenaReplayDisziplin({
        gameState,
        scope,
        disciplineId,
        side,
        eintrag: vorlauf.disziplinen[disciplineId],
        gebuchtAm: input.gebuchtAm,
        alleGruppen: input.alleGruppen,
      });
      if (eintrag) ablage[disciplineId] = eintrag;
    } catch (error) {
      // Die Ablage ist Komfort fuer das Replay, nie ein Grund, eine Buchung scheitern zu lassen.
      console.error(`[arena-replay] Ablage fuer ${disciplineId} (${scope.matchdayId}) nicht gebaut`, error);
    }
  }
  return ablage;
}

/**
 * LESEN FUER DIE ARENA (Arena-Basis-Route, `replayDisciplineId`): nur die Gruppe des anfragenden Teams, nicht die
 * ganze Ablage. `fehlt`, wenn fuer diese Seite nichts abgelegt ist (alte Buchung, Hash wich ab, Gruppe ohne Menschen).
 */
export function leseArenaReplayAntwort(
  gameState: GameState,
  scope: MatchdayResolveScope,
  disciplineId: string,
  teamId: string,
): ArenaReplayAntwort {
  const record = (gameState.seasonState.matchdayResolveSnapshots ?? []).find(
    (entry) => entry.saveId === scope.saveId && entry.seasonId === scope.seasonId && entry.matchdayId === scope.matchdayId,
  );
  const eintrag = record?.bookedAt ? record.arenaReplay?.[disciplineId] ?? null : null;
  const fuerTeam = eintrag && eintrag.version === ARENA_REPLAY_VERSION ? replayFuerTeam(eintrag, teamId) : null;
  return fuerTeam ? { status: "da", disziplin: fuerTeam } : { status: "fehlt", disziplin: null };
}
