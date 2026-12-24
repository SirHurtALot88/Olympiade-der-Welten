/**
 * REGEL CHARAKTER_ANWEISUNGEN (23.12., Aufgabe 2.4 aus der Disziplin-Vision, docs/regeln/charakter-anweisungen.md): Charakter und Anweisungen sind in TDM und Rundfahrt zu spueren.
 *
 * WAS DER STEMPEL SCHALTET: vier Anweisungen (angreifen, Stellung halten, Mitspieler schuetzen, einen Gegner jagen), die Frage „hoert die Figur?“ (Teamgeist, Professionalitaet)
 * und kleine Charakter-Neigungen (Aggressivitaet, Teamgeist). Motor: `arena-engine/20-06-kern-charakter.js`, Umschlag `formatByDisciplineId.charakter="neu"`,
 * je Spieler `cw` (neun Werte, aus `persoenlichkeit-kern`) und die Anweisung des Managers in der Aufstellung.
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `sozialBaustein`). Rueckweg `OLY_CHARAKTER=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `charakterAnweisungenFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type CharakterAnweisungen = "alt" | "neu";

export type CharakterAnweisungenWechsel = RegelWechsel<CharakterAnweisungen>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (einzige Marke, die neue von laufenden Spielen trennt). */
export type CharakterAnweisungenStempel = RegelStempel<CharakterAnweisungen> & { ursprung?: "neu" };

export const CHARAKTER_ANWEISUNGEN_VORGABE: CharakterAnweisungen = "neu";

const kern = definiereRegelStempel<CharakterAnweisungen>({
  feld: "charakterAnweisungen",
  envName: "OLY_CHARAKTER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: CHARAKTER_ANWEISUNGEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const charakterAnweisungenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { charakterAnweisungen?: CharakterAnweisungenStempel | null } | null };

function istNeuesSpielMitRegel(gameState: Quelle): boolean {
  return gameState?.seasonState?.charakterAnweisungen?.ursprung === "neu";
}

/** Laufende Spiele bleiben `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): CharakterAnweisungen {
  return istNeuesSpielMitRegel(gameState) ? kern.schalter() : "alt";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<CharakterAnweisungen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: CharakterAnweisungenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const vorher = gameState.seasonState.charakterAnweisungen;
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, charakterAnweisungen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: ergaenzt den Stempel, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleCharakterAnweisungen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  return schreibe(gameState, kern.stempelNachLaden(quelle, wirksamerSchalter(quelle)), istNeuesSpielMitRegel(quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleCharakterAnweisungenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  const schonAlt = Boolean(gameState.seasonState.charakterAnweisungen) && !istNeuesSpielMitRegel(quelle);
  return schreibe(gameState, kern.stempelNachLaden(quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** NOTBREMSE: "alt-sofort" bzw. "aus-sofort" schaltet die neuen Wirkungen sofort ab, auch fuer gestempelte Spiele. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_CHARAKTER ?? process.env.OLY_CHARAKTER ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne gueltigen Stempel der Saison: markierte Spiele nach Schalter, sonst `alt`. */
export function charakterAnweisungenFuer(gameState: Quelle, matchdayId?: string | null): CharakterAnweisungen {
  if (notbremse()) return "alt";
  const stempel = gameState?.seasonState?.charakterAnweisungen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Disziplinen, deren Kader-Umschlag den Stempel traegt. */
export const CHARAKTER_ANWEISUNGEN_DISZIPLINEN: ReadonlySet<string> = new Set(["tdm", "time-trial", "alle"]);

/** Kader-Umschlag: nur die neue Regel reist mit (`formatByDisciplineId.charakter = "neu"`); ohne Feld rechnet der Motor wie vorher (Umschlag byte-gleich). */
export function charakterAnweisungenUmschlag(gameState: Quelle, disziplin: string | null | undefined, matchdayId?: string | null): { charakter?: "neu" } {
  return disziplin && CHARAKTER_ANWEISUNGEN_DISZIPLINEN.has(disziplin) && charakterAnweisungenFuer(gameState, matchdayId) === "neu" ? { charakter: "neu" } : {};
}
