/**
 * REGEL TRAININGS-WUNSCH (07.12.): der Intensitaetswunsch wirkt ueber Moral und Team-Stimmung, nicht ueber das Training.
 *
 * Chris, 07.12., woertlich: „der bonus im training sollte eher geringer sein wenn man das korrekte auswählt, das sollte sich dafür mehr
 * auf moral und stimmung im team auswirken wenn man einige leute hat denen man das gewährt". Dazu (Fehlerbefund am selben Tag): „leichtes
 * training bringt mehr punkte als mittleres und teils hartes training ... das soll so nicht sein!"
 *
 * Mit "neu":
 *  - ein ERFUELLTER Wunsch gibt dem Spieler `WUNSCH_MORAL_ZUSCHLAG_ERFUELLT` mehr Moral als bisher (Forderungsbetrag 4 bzw. 5 -> 7 bzw. 8,
 *    vor der Moral-Streckung); das Trainingsbudget bekommt nur noch einen kleinen Faktor (`trainings-guete.ts`, x1,05 / x0,97 / x0,92);
 *  - TEAM-STIMMUNG: je mehr Wuensche im Kader erfuellt sind, desto mehr Moral fuer ALLE Kaderspieler (`teamStimmungAusWuenschen`,
 *    `lib/morale/team-stimmung-wuensche.ts`): ab `TEAM_STIMMUNG_MIN_WUENSCHE` Wuenschen, Anteil >= 50 % +1, >= 75 % +2 Moralpunkte
 *    (fester Zuschlag nach der Streckung, gedeckelt). Unerfuellte Wuensche kosten nach der Schonfrist wie bisher.
 * Mit "alt": Moral wie bis 07.12., keine Team-Stimmung. Der kleine Trainingsfaktor gilt in beiden Faellen (Fehlerbehebung, kein Stempel).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.trainingsWunsch`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_TRAININGS_WUNSCH` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TrainingsWunsch = "alt" | "neu";

export type TrainingsWunschWechsel = RegelWechsel<TrainingsWunsch>;

export type TrainingsWunschStempel = RegelStempel<TrainingsWunsch>;

export const TRAININGS_WUNSCH_VORGABE: TrainingsWunsch = "neu";

const kern = definiereRegelStempel<TrainingsWunsch>({
  feld: "trainingsWunsch",
  envName: "OLY_TRAININGS_WUNSCH",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TRAININGS_WUNSCH_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const trainingsWunschSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function trainingsWunschStempelNachLaden(gameState: RegelStempelQuelle, schalter: TrainingsWunsch = trainingsWunschSchalter()): TrainingsWunschStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.trainingsWunsch`. Rein und idempotent. */
export function stempleTrainingsWunsch<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function trainingsWunschFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): TrainingsWunsch {
  return kern.fuer(gameState, matchdayId);
}

/** Zuschlag auf die Moral eines erfuellten Intensitaetswunsches (Forderungsbetrag, vor der Moral-Streckung). */
export const WUNSCH_MORAL_ZUSCHLAG_ERFUELLT = 3;

/** Team-Stimmung: erst ab so vielen Wuenschen im Kader („einige leute"). */
export const TEAM_STIMMUNG_MIN_WUENSCHE = 2;

/** Team-Stimmung: Anteil erfuellter Wuensche -> Moralpunkte fuer jeden Kaderspieler (hoechste erreichte Stufe, gedeckelt). */
export const TEAM_STIMMUNG_STUFEN: ReadonlyArray<{ abAnteil: number; moral: number }> = [
  { abAnteil: 0.75, moral: 2 },
  { abAnteil: 0.5, moral: 1 },
];

/** Moralpunkte der Team-Stimmung fuer `erfuellt` von `mitWunsch` Wuenschen (0 unter der Mindestzahl). Rein. */
export function teamStimmungMoral(erfuellt: number, mitWunsch: number): number {
  if (mitWunsch < TEAM_STIMMUNG_MIN_WUENSCHE || mitWunsch <= 0) return 0;
  const anteil = erfuellt / mitWunsch;
  return TEAM_STIMMUNG_STUFEN.find((stufe) => anteil >= stufe.abAnteil)?.moral ?? 0;
}

/** Der Zuschlag eines erfuellten Wunsches, den Buchung und Anzeige in die Forderung legen (0 mit der alten Regel). */
export function wunschMoralZuschlagFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): number {
  return trainingsWunschFuer(gameState, matchdayId) === "neu" ? WUNSCH_MORAL_ZUSCHLAG_ERFUELLT : 0;
}
