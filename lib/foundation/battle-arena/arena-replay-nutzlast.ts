/**
 * REPLAY DER GEBUCHTEN SEITE IM HOST (06.12., docs/design/replay-gebucht-06-12.md): legt die beim Buchen abgelegten
 * Team-Eingaben (`arena-replay-umschlag.ts`) ueber die Teile der Motor-Nutzlast, die der Host aus dem HEUTIGEN Spielstand
 * gebaut hat. Rein (kein React, kein DOM), damit es ohne Browser pruefbar ist (`tests/arena-replay-gebucht.test.ts`).
 *
 * Ueberlagert wird nur die GEBUCHTE Disziplin und nur, wenn die Ablage ALLE Teams des gezeigten Spiels deckt — nie halb
 * gebucht, halb heute. Saat, Kulisse, Format, Mutatoren, Pod-Zusammensetzung und k bleiben die des Hosts: sie sind aus
 * IDs und Regel-Stempeln abgeleitet und fuer einen gebuchten Spieltag dieselben wie beim Buchen.
 */
import type { ArenaSpieler } from "@/lib/foundation/battle-arena/arena-kader-adapter";
import type { ArenaAufstellung } from "@/lib/foundation/battle-arena/arena-aufstellung-adapter";
import type { ArenaStrategieByDisciplineId } from "@/lib/foundation/battle-arena/arena-strategie-adapter";
import {
  replayAufstellungBeide,
  replayDeckt,
  replayPodAufstellung,
  replayPodKader,
  replayStrategieBeide,
  replayTeam,
  replayVerletzteNamen,
  type ArenaReplayDisziplin,
} from "@/lib/foundation/battle-arena/arena-replay-umschlag";

type PodNutzlast = { teams: Array<{ kader: ArenaSpieler[] }>; aufstellung: ArenaAufstellung[] };

export type ArenaReplayNutzlastTeile = {
  heim: ArenaSpieler[];
  gast: ArenaSpieler[];
  aufstellung: ArenaAufstellung;
  strategieByDisciplineId?: ArenaStrategieByDisciplineId | null;
  miniDmFfaTeams: Array<{ name: string; kader: ArenaSpieler[] }> | null;
  miniDmFfaAufstellung: ArenaAufstellung[] | null;
  battlefieldPod: PodNutzlast | null;
  bahnPodByDisciplineId: Record<string, PodNutzlast> | null;
};

const MINI_DM = "mini-dm";
const BATTLEFIELD = "battlefield";

function ersetzePod<P extends PodNutzlast>(pod: P, replay: ArenaReplayDisziplin, teamIds: readonly string[]): P {
  const kader = replayPodKader(replay, teamIds);
  return {
    ...pod,
    teams: pod.teams.map((team, index) => ({ ...team, kader: kader[index] ?? team.kader })),
    aufstellung: replayPodAufstellung(replay, teamIds),
  };
}

export function wendeArenaReplayAn<T extends ArenaReplayNutzlastTeile>(
  teile: T,
  input: {
    replay: ArenaReplayDisziplin | null | undefined;
    /** Die gerade gezeigte Disziplin. */
    disciplineId: string | null;
    heimTeamId: string;
    gastTeamId: string;
    /** Pod-Zusammensetzung je Pod-Disziplin, positionsgleich zu den Pod-Nutzlasten des Hosts. */
    podTeamIds: Partial<Record<string, readonly string[] | null>>;
  },
): { teile: T; angewendet: boolean; verletzt: string[] | null } {
  const { replay, disciplineId, heimTeamId, gastTeamId } = input;
  const unveraendert = { teile, angewendet: false, verletzt: null };
  if (!replay || !disciplineId || replay.disciplineId !== disciplineId) return unveraendert;

  const podIds = input.podTeamIds[disciplineId] ?? null;
  const bahnPod = teile.bahnPodByDisciplineId?.[disciplineId] ?? null;
  const istPod =
    (disciplineId === MINI_DM && teile.miniDmFfaTeams != null) ||
    (disciplineId === BATTLEFIELD && teile.battlefieldPod != null) ||
    bahnPod != null;

  if (istPod) {
    if (!podIds || !replayDeckt(replay, podIds)) return unveraendert;
    const naechste: T = { ...teile };
    if (disciplineId === MINI_DM) {
      const kader = replayPodKader(replay, podIds);
      naechste.miniDmFfaTeams = teile.miniDmFfaTeams!.map((team, index) => ({ ...team, kader: kader[index] ?? team.kader }));
      naechste.miniDmFfaAufstellung = replayPodAufstellung(replay, podIds);
    } else if (disciplineId === BATTLEFIELD) {
      naechste.battlefieldPod = ersetzePod(teile.battlefieldPod!, replay, podIds);
    } else {
      naechste.bahnPodByDisciplineId = { ...teile.bahnPodByDisciplineId!, [disciplineId]: ersetzePod(bahnPod!, replay, podIds) };
    }
    // Heim/Gast der Nutzlast sind beim Pod Mitglieder der Gruppe (Einlauf, Anzeige): ebenfalls aus der Ablage.
    naechste.heim = replayTeam(replay, heimTeamId)?.kader ?? teile.heim;
    naechste.gast = replayTeam(replay, gastTeamId)?.kader ?? teile.gast;
    return { teile: naechste, angewendet: true, verletzt: replayVerletzteNamen(replay, podIds) };
  }

  if (!replayDeckt(replay, [heimTeamId, gastTeamId])) return unveraendert;
  const naechste: T = {
    ...teile,
    heim: replayTeam(replay, heimTeamId)!.kader,
    gast: replayTeam(replay, gastTeamId)!.kader,
    aufstellung: replayAufstellungBeide(replay, heimTeamId, gastTeamId),
  };
  const strategie = replayStrategieBeide(replay, heimTeamId, gastTeamId, teile.strategieByDisciplineId ?? null);
  if (strategie) naechste.strategieByDisciplineId = strategie;
  else delete naechste.strategieByDisciplineId;
  return { teile: naechste, angewendet: true, verletzt: replayVerletzteNamen(replay, [heimTeamId, gastTeamId]) };
}
