/**
 * REGEL MARKTWERT_VERLETZUNG (28.12.). Eine schwere Verletzung (Ausfall ab 2 Spieltagen) ist ein Ereignis im Marktwert: der gezeigte Wert
 * geht dann um die halbe Lücke zum Zielwert (docs/regeln/marktwert.md). Gedacht war das seit dem 21.12., gewirkt hat es nie, weil die
 * Spieltags-Kennung in einer Form gesucht wurde, die es nicht gibt. `alt` = wie bisher: Verletzungen lösen keinen Sprung aus.
 *
 * NUR NEUE SPIELE (Muster `kapitaenVerletzt`). Rueckweg `OLY_MARKTWERT_VERLETZUNG=alt` (ab dem naechsten gewerteten Spieltag).
 * Abfrage nur `marktwertVerletzungFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type MarktwertVerletzung = "alt" | "neu";

export type MarktwertVerletzungWechsel = RegelWechsel<MarktwertVerletzung>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (einzige Marke, die neue von laufenden Spielen trennt). */
export type MarktwertVerletzungStempel = RegelStempel<MarktwertVerletzung> & { ursprung?: "neu" };

export const MARKTWERT_VERLETZUNG_VORGABE: MarktwertVerletzung = "neu";

const kern = definiereRegelStempel<MarktwertVerletzung>({
  feld: "marktwertVerletzung",
  envName: "OLY_MARKTWERT_VERLETZUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: MARKTWERT_VERLETZUNG_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const marktwertVerletzungSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { marktwertVerletzung?: MarktwertVerletzungStempel | null } | null };

function istNeuesSpielMitRegel(gameState: Quelle): boolean {
  return gameState?.seasonState?.marktwertVerletzung?.ursprung === "neu";
}

/** Laufende Spiele bleiben `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): MarktwertVerletzung {
  return istNeuesSpielMitRegel(gameState) ? kern.schalter() : "alt";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<MarktwertVerletzung> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: MarktwertVerletzungStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const vorher = gameState.seasonState.marktwertVerletzung;
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, marktwertVerletzung: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: ergaenzt den Stempel, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleMarktwertVerletzung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  return schreibe(gameState, kern.stempelNachLaden(quelle, wirksamerSchalter(quelle)), istNeuesSpielMitRegel(quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleMarktwertVerletzungNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  const schonAlt = Boolean(gameState.seasonState.marktwertVerletzung) && !istNeuesSpielMitRegel(quelle);
  return schreibe(gameState, kern.stempelNachLaden(quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne gueltigen Stempel der Saison: markierte Spiele nach Schalter, sonst `alt`. */
export function marktwertVerletzungFuer(gameState: Quelle, matchdayId?: string | null): MarktwertVerletzung {
  const stempel = gameState?.seasonState?.marktwertVerletzung;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}
