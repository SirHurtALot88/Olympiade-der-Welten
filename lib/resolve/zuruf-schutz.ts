/**
 * REGEL ZURUF_SCHUTZ (02.01.). Chris: "wenn ich dem sage, schützt den Kapitän, dass der das macht, dass der Kapitän dann auch wirklich Ausdauer einspart oder Puste."
 * (docs/regeln/eingriffe-zurufe.md, "Schützt den Kapitän"). Gilt nur zusammen mit `eingriffeRegel` UND `zurufWirkung`.
 *
 * WAS DER STEMPEL SCHALTET: den Team-Befehl "schutz" im Zeitfahren (Motor, Umschlag `formatByDisciplineId.zurufSchutz="neu"`). Ohne Feld rechnet der Motor wie vorher.
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `eingriffeRegel`). Rueckweg `OLY_ZURUF_SCHUTZ=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `zurufSchutzFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ZurufSchutz = "alt" | "neu";

export type ZurufSchutzWechsel = RegelWechsel<ZurufSchutz>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (einzige Marke, die neue von laufenden Spielen trennt). */
export type ZurufSchutzStempel = RegelStempel<ZurufSchutz> & { ursprung?: "neu" };

export const ZURUF_SCHUTZ_VORGABE: ZurufSchutz = "neu";

const kern = definiereRegelStempel<ZurufSchutz>({
  feld: "zurufSchutz",
  envName: "OLY_ZURUF_SCHUTZ",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ZURUF_SCHUTZ_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const zurufSchutzSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { zurufSchutz?: ZurufSchutzStempel | null } | null };

function istNeuesSpielMitRegel(gameState: Quelle): boolean {
  return gameState?.seasonState?.zurufSchutz?.ursprung === "neu";
}

/** Laufende Spiele bleiben `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): ZurufSchutz {
  return istNeuesSpielMitRegel(gameState) ? kern.schalter() : "alt";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<ZurufSchutz> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: ZurufSchutzStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const vorher = gameState.seasonState.zurufSchutz;
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, zurufSchutz: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: ergaenzt den Stempel, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleZurufSchutz<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  return schreibe(gameState, kern.stempelNachLaden(quelle, wirksamerSchalter(quelle)), istNeuesSpielMitRegel(quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleZurufSchutzNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  const schonAlt = Boolean(gameState.seasonState.zurufSchutz) && !istNeuesSpielMitRegel(quelle);
  return schreibe(gameState, kern.stempelNachLaden(quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** NOTBREMSE: "alt-sofort" bzw. "aus-sofort" schaltet sofort ab, auch fuer gestempelte Spiele. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_ZURUF_SCHUTZ ?? process.env.OLY_ZURUF_SCHUTZ ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne gueltigen Stempel der Saison: markierte Spiele nach Schalter, sonst `alt`. */
export function zurufSchutzFuer(gameState: Quelle, matchdayId?: string | null): ZurufSchutz {
  if (notbremse()) return "alt";
  const stempel = gameState?.seasonState?.zurufSchutz;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}
