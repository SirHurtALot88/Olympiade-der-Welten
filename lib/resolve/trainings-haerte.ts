/**
 * REGEL TRAININGS_HAERTE (22.12., Doku `docs/regeln/trainings-haerte.md`, Zahlen `WACHSTUMS_HAERTE` in `lib/training/wachstums-kurve.ts`).
 *
 * Chris, 22.12.: "ja training muss gebalanced werden zwischen leicht mittel hart - sowohl was verbrauch von ausdauer angeht denke ide ist ok aber es muss sich auch spürbar auswirken (nicht zu krass)".
 *
 *   "neu"  Die Haerte wirkt auf die Wachstumskurve (Zielhoehe und Tempo); wer muede ist, gewinnt durch hartes Training nichts dazu.
 *   "alt"  Die Haerte aendert nur die Trainingsmenge
 *
 * NUR NEUE SPIELE (nur der Weg "neues Spiel" stempelt `neu` mit `ursprung`) und nur zusammen mit der Wachstumsbremse, auf deren Kurve sie liegt. Laden, Saisonwechsel und Spieltag fuehren
 * den Wert fort. Rueckweg `OLY_TRAINING_HAERTE=alt` (ab dem naechsten gewerteten Spieltag). Abfrage nur `trainingsHaerteAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TrainingsHaerte = "alt" | "neu";

export type TrainingsHaerteWechsel = RegelWechsel<TrainingsHaerte>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (unterscheidet den Rueckweg von der Dauerregel `alt`). */
export type TrainingsHaerteStempel = RegelStempel<TrainingsHaerte> & { ursprung?: "neu" };

export const TRAININGS_HAERTE_VORGABE: TrainingsHaerte = "neu";

const kern = definiereRegelStempel<TrainingsHaerte>({
  feld: "trainingsHaerte",
  envName: "OLY_TRAINING_HAERTE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TRAININGS_HAERTE_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const trainingsHaerteSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { trainingsHaerte?: TrainingsHaerteStempel | null } | null };
type Stand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const istHaerteSpiel = (gameState: Quelle): boolean => gameState?.seasonState?.trainingsHaerte?.ursprung === "neu";

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
const wirksamerSchalter = (gameState: Quelle): TrainingsHaerte => (istHaerteSpiel(gameState) ? kern.schalter() : "alt");

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function trainingsHaerteStempelNachLaden(gameState: Quelle, schalter?: TrainingsHaerte): TrainingsHaerteStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Stand>(gameState: T, stempel: RegelStempel<TrainingsHaerte> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const vorher = (gameState.seasonState as unknown as { trainingsHaerte?: TrainingsHaerteStempel | null }).trainingsHaerte;
  const neu: TrainingsHaerteStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}) };
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, trainingsHaerte: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.trainingsHaerte`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleTrainingsHaerte<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, trainingsHaerteStempelNachLaden(gameState as Quelle), istHaerteSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleTrainingsHaerteNeuesSpiel<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.trainingsHaerte) && !istHaerteSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function trainingsHaerteFuer(gameState: Quelle, matchdayId?: string | null): TrainingsHaerte {
  const stempel = gameState?.seasonState?.trainingsHaerte;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Wirkt die Haerte auf die Kurve? Die Kurve selbst gehoert zur Wachstumsbremse; ohne sie fragt niemand hiernach. */
export function trainingsHaerteAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  return Boolean(gameState) && trainingsHaerteFuer(gameState!, matchdayId) === "neu";
}
