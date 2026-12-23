/**
 * MÖGLICHE PUNKTE JE EINSATZ (13.12., Drei-Punkte-Regel `lib/resolve/drei-punkte.ts`).
 *
 * Bis dahin war „möglich“ in den Anzeigen fest 2 je Einsatz. In einer Disziplin mit 5 oder 6 Slots ist es bei aktiver Regel 3.
 * Die Slot-Zahl des Auftritts steht im Spielplan (`getSeasonDisciplineScheduleEntry`); die Zahl selbst kommt aus `siegPunkteFuer`
 * (gezeigt = gebucht).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istGrosseDisziplin, siegPunkteFuer } from "@/lib/resolve/drei-punkte";
import { getSeasonDisciplineScheduleEntry, STAFFEL_DISCIPLINE_ID } from "@/lib/season/season-discipline-schedule";
import { getMiniDmTeamPools } from "@/lib/season/mini-dm-pod-schedule";
import { staffelGrossFuerPool } from "@/lib/resolve/staffel-format";
import { podTeamPunkte } from "@/lib/standings/pod-punkte";

/** Einsatz-Slots dieser Disziplin an diesem Spieltag aus dem Spielplan; `null`, wenn der Spielplan sie nicht nennt. */
export function slotsJeEinsatz(
  gameState: Pick<GameState, "seasonState" | "season">,
  matchdayId: string | null | undefined,
  disciplineId: string,
): number | null {
  if (!matchdayId) return null;
  try {
    // Zuerst der gespeicherte Spielplan (billig); `getSeasonDisciplineScheduleEntry` baut sonst den ganzen Plan neu.
    const gespeichert = (gameState.seasonState.disciplineSchedule ?? []).find((e) => e.matchdayId === matchdayId);
    const eintrag = gespeichert ?? getSeasonDisciplineScheduleEntry(gameState as GameState, matchdayId);
    for (const slot of [eintrag?.discipline1, eintrag?.discipline2]) {
      if (slot?.disciplineId === disciplineId && typeof slot.playerCount === "number") return slot.playerCount;
    }
  } catch {
    // unvollständiger Spielstand: keine Slot-Zahl
  }
  return null;
}

/** Höchstpunkte, die ein Team mit EINEM Einsatz in dieser Disziplin an diesem Spieltag holen kann (3 oder 2). */
export function moeglichePunkteJeEinsatz(
  gameState: Pick<GameState, "seasonState" | "season" | "scenarioMeta">,
  matchdayId: string | null | undefined,
  disciplineId: string,
): number {
  return siegPunkteFuer(gameState, matchdayId, slotsJeEinsatz(gameState, matchdayId, disciplineId));
}

/**
 * Was der SIEGER dieser Disziplin gebucht bekommt, für Texte wie „Sieg bringt X Punkte“ (Generalprobe 23.12.).
 * Große Staffel (ein Rennen mit der ganzen Liga): Platz 1 aus `podTeamPunkte`, mit derselben Frage nach den Pools
 * wie die Buchung (`staffelGrossFuerPool`). Sonst der Siegwert aus `siegPunkteFuer`.
 * NICHT für die grüne 5er/6er-Markierung verwenden, die hängt an der Slot-Zahl.
 */
export function gebuchteSiegPunkte(
  gameState: Pick<GameState, "seasonState" | "season" | "scenarioMeta">,
  matchdayId: string | null | undefined,
  disciplineId: string,
  slots?: number | null,
): number {
  if (disciplineId === STAFFEL_DISCIPLINE_ID) {
    try {
      const gross = getMiniDmTeamPools(gameState as GameState).find((pool) => staffelGrossFuerPool(gameState, matchdayId, pool.teamIds.length));
      if (gross) return podTeamPunkte(gross.teamIds.length, 0);
    } catch {
      // unvollständiger Spielstand: Siegwert wie bisher
    }
  }
  return siegPunkteFuer(gameState, matchdayId, slots ?? slotsJeEinsatz(gameState, matchdayId, disciplineId));
}

/** Disziplinen, die in dieser Saison mindestens einen Auftritt mit 5 oder 6 Slots haben (golden markiert). */
export function grosseDisziplinenDerSaison(gameState: Pick<GameState, "seasonState">): Set<string> {
  const aus = new Set<string>();
  for (const eintrag of gameState.seasonState.disciplineSchedule ?? []) {
    for (const slot of [eintrag.discipline1, eintrag.discipline2]) {
      if (slot && istGrosseDisziplin(slot.playerCount)) aus.add(slot.disciplineId);
    }
  }
  return aus;
}
