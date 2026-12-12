/**
 * TEAM-STIMMUNG AUS TRAININGSWUENSCHEN (07.12., Regel `trainingsWunsch` "neu", `lib/resolve/trainings-wunsch.ts`).
 *
 * Chris, 07.12.: der erfuellte Wunsch soll sich „mehr auf moral und stimmung im team auswirken wenn man einige leute hat denen man das
 * gewährt". EINE Rechenstelle: der Moral-Dienst (`player-morale-service.ts`) bucht `moral` als festen Zuschlag fuer jeden Kaderspieler,
 * die Trainingsseite zeigt dieselbe Zahl („Team-Stimmung: x von y Wünschen erfüllt -> +z Moral"). Gezaehlt werden die Intensitaetswuensche
 * des Kaders, wie die Wunsch-Spalte der Trainingsseite sie zeigt (`buildTrainingModeDemandMap`), erfuellt heisst: gewaehlter Modus = Wunsch.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { teamStimmungMoral, trainingsWunschFuer } from "@/lib/resolve/trainings-wunsch";
import { buildTrainingModeDemandMap } from "@/lib/training/training-mode-demand-service";

export type TeamStimmung = {
  /** Kaderspieler mit Intensitaetswunsch. */
  mitWunsch: number;
  erfuellt: number;
  /** Moralpunkte fuer jeden Kaderspieler (0 mit der alten Regel oder unter der Mindestzahl). */
  moral: number;
  /** Gilt die Regel "neu"? Ohne sie zeigt die Seite keine Kachel. */
  aktiv: boolean;
};

const cache = new WeakMap<GameState, Map<string, TeamStimmung>>();

export function teamStimmungAusWuenschen(gameState: GameState, teamId: string): TeamStimmung {
  let jeTeam = cache.get(gameState);
  if (!jeTeam) {
    jeTeam = new Map();
    cache.set(gameState, jeTeam);
  }
  const gemerkt = jeTeam.get(teamId);
  if (gemerkt) return gemerkt;
  const aktiv = trainingsWunschFuer(gameState) === "neu";
  let mitWunsch = 0;
  let erfuellt = 0;
  if (aktiv) {
    for (const wunsch of buildTrainingModeDemandMap(gameState, teamId).values()) {
      if (!wunsch) continue;
      mitWunsch += 1;
      if (wunsch.currentMode === wunsch.preferredMode) erfuellt += 1;
    }
  }
  const ergebnis: TeamStimmung = { mitWunsch, erfuellt, moral: aktiv ? teamStimmungMoral(erfuellt, mitWunsch) : 0, aktiv };
  jeTeam.set(teamId, ergebnis);
  return ergebnis;
}
