/**
 * REGEL RENN_ROLLEN (02.01.). Chris: "Helfer, die einfach versuchen, den Wind aufzufangen fuer den Team-Captain ... Solche Sachen. Und den Rest macht der Spieler."
 * Konzept: Projektdatei plan/rollen-zeitfahren-02-01, Regeltext: docs/regeln/zeitfahren-rollen.md.
 *
 * WAS DER STEMPEL SCHALTET (Zeitfahren, Team-Rennen; Umschlag `formatByDisciplineId.rennRollen="neu"`): Helfer fahren im Wind fuer einen Schuetzling und zahlen dafuer Puste,
 * neue Etappenpunkte, Helferlohn in den Spielerpunkten. Ohne Feld rechnet der Motor wie vorher.
 *
 * BIS ZUR MESSUNG AUS (Vorgabe "alt"). NUR NEUE SPIELE. Einschalten `OLY_RENN_ROLLEN=neu`, Rueckweg `=alt`, Notbremse `=alt-sofort`.
 * Abfrage nur `rennRollenFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type RennRollen = "alt" | "neu";

export type RennRollenWechsel = RegelWechsel<RennRollen>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (einzige Marke, die neue von laufenden Spielen trennt). */
export type RennRollenStempel = RegelStempel<RennRollen> & { ursprung?: "neu" };

export const RENN_ROLLEN_VORGABE: RennRollen = "alt";

const kern = definiereRegelStempel<RennRollen>({
  feld: "rennRollen",
  envName: "OLY_RENN_ROLLEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: RENN_ROLLEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const rennRollenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { rennRollen?: RennRollenStempel | null } | null };

function istNeuesSpielMitRegel(gameState: Quelle): boolean {
  return gameState?.seasonState?.rennRollen?.ursprung === "neu";
}

/** Laufende Spiele bleiben `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): RennRollen {
  return istNeuesSpielMitRegel(gameState) ? kern.schalter() : "alt";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<RennRollen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: RennRollenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const vorher = gameState.seasonState.rennRollen;
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, rennRollen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: ergaenzt den Stempel, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleRennRollen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  return schreibe(gameState, kern.stempelNachLaden(quelle, wirksamerSchalter(quelle)), istNeuesSpielMitRegel(quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleRennRollenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  const schonAlt = Boolean(gameState.seasonState.rennRollen) && !istNeuesSpielMitRegel(quelle);
  return schreibe(gameState, kern.stempelNachLaden(quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** NOTBREMSE: "alt-sofort" bzw. "aus-sofort" schaltet sofort ab, auch fuer gestempelte Spiele. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_RENN_ROLLEN ?? process.env.OLY_RENN_ROLLEN ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne gueltigen Stempel der Saison: markierte Spiele nach Schalter, sonst `alt`. */
export function rennRollenFuer(gameState: Quelle, matchdayId?: string | null): RennRollen {
  if (notbremse()) return "alt";
  const stempel = gameState?.seasonState?.rennRollen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Kader-Umschlag (EINE Quelle fuer Host, Runner, Motor und Eingabe-Hash): nur Zeitfahren (bzw. "alle") und nur unter "neu"; sonst kein Feld (Umschlag byte-gleich). */
export function rennRollenUmschlag(gameState: Quelle, disziplin: string | null | undefined, matchdayId?: string | null): { rennRollen?: "neu" } {
  if (disziplin !== "time-trial" && disziplin !== "alle") return {};
  return rennRollenFuer(gameState, matchdayId) === "neu" ? { rennRollen: "neu" } : {};
}
