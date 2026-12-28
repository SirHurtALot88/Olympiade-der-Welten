/**
 * REGEL VERLAENGERN_VOR_VERKAUF (28.12.). Doku: `docs/regeln/vertrags-mitte.md`, Abschnitt „Erst fragen, dann verkaufen“.
 *
 *   "neu"  bietet das Ausland für einen auslaufenden Spieler eines KI-Klubs, fragt der Klub ihn ZUERST nach einer Verlängerung;
 *          verkauft wird nur bei einem Nein oder fehlendem Geld, und nicht unter dem Verkaufswert seiner Vertragslage
 *   "alt"  wie vorher (Stempel `erstVerlaengern`: auslaufender Vertrag nimmt jedes Angebot, nur die besten 6 sind geschützt)
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `kapitaenVerletzt`). Rueckweg `OLY_VERLAENGERN_VOR_VERKAUF=alt` (ab dem naechsten gewerteten
 * Spieltag). Abfrage nur `verlaengernVorVerkaufFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VerlaengernVorVerkauf = "alt" | "neu";

export type VerlaengernVorVerkaufWechsel = RegelWechsel<VerlaengernVorVerkauf>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (einzige Marke, die neue von laufenden Spielen trennt). */
export type VerlaengernVorVerkaufStempel = RegelStempel<VerlaengernVorVerkauf> & { ursprung?: "neu" };

export const VERLAENGERN_VOR_VERKAUF_VORGABE: VerlaengernVorVerkauf = "neu";

const kern = definiereRegelStempel<VerlaengernVorVerkauf>({
  feld: "verlaengernVorVerkauf",
  envName: "OLY_VERLAENGERN_VOR_VERKAUF",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERLAENGERN_VOR_VERKAUF_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verlaengernVorVerkaufSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { verlaengernVorVerkauf?: VerlaengernVorVerkaufStempel | null } | null };

function istNeuesSpielMitRegel(gameState: Quelle): boolean {
  return gameState?.seasonState?.verlaengernVorVerkauf?.ursprung === "neu";
}

/** Laufende Spiele bleiben `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VerlaengernVorVerkauf {
  return istNeuesSpielMitRegel(gameState) ? kern.schalter() : "alt";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VerlaengernVorVerkauf> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VerlaengernVorVerkaufStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const vorher = gameState.seasonState.verlaengernVorVerkauf;
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, verlaengernVorVerkauf: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: ergaenzt den Stempel, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVerlaengernVorVerkauf<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  return schreibe(gameState, kern.stempelNachLaden(quelle, wirksamerSchalter(quelle)), istNeuesSpielMitRegel(quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVerlaengernVorVerkaufNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  const schonAlt = Boolean(gameState.seasonState.verlaengernVorVerkauf) && !istNeuesSpielMitRegel(quelle);
  return schreibe(gameState, kern.stempelNachLaden(quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne gueltigen Stempel der Saison: markierte Spiele nach Schalter, sonst `alt`. */
export function verlaengernVorVerkaufFuer(gameState: Quelle, matchdayId?: string | null): VerlaengernVorVerkauf {
  const stempel = gameState?.seasonState?.verlaengernVorVerkauf;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}
