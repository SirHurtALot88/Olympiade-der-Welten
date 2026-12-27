/**
 * REGEL ZINSEN (27.12.; Doku `docs/regeln/zinsen.md`, Chris 27.12.: „wenn ein Team innerhalb der Season mal ins Minus rutscht, sollte man darauf Strafzinsen
 * zahlen. Und wenn man viel Cash auf dem Konto hat, kriegt man dafür ein bisschen Guthabenzins.“).
 *
 *   "neu"  je Spieltag Strafzins auf das Minus und kleiner Guthabenzins auf die Kasse ueber dem Freibetrag (Zahlen in `lib/finance/zinsen.ts`)
 *   "alt"  keine Zinsen
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ (`stempleZinsenNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort.
 * Rueckweg `OLY_ZINSEN=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `zinsenAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Zinsen = "alt" | "neu";

export type ZinsenWechsel = RegelWechsel<Zinsen>;

/** `ursprung: "neu"` = das Spiel wurde mit Zinsen angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type ZinsenStempel = RegelStempel<Zinsen> & { ursprung?: "neu" };

export const ZINSEN_VORGABE: Zinsen = "neu";

const kern = definiereRegelStempel<Zinsen>({
  feld: "zinsen",
  envName: "OLY_ZINSEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ZINSEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const zinsenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { zinsen?: ZinsenStempel | null } | null };

function istZinsenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.zinsen?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie mit Zinsen angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): Zinsen {
  return istZinsenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function zinsenStempelNachLaden(gameState: Quelle, schalter?: Zinsen): ZinsenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<Zinsen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: ZinsenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).zinsen;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, zinsen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.zinsen`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleZinsen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, zinsenStempelNachLaden(gameState as Quelle), istZinsenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleZinsenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.zinsen) && !istZinsenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function zinsenFuer(gameState: Quelle, matchdayId?: string | null): Zinsen {
  const stempel = gameState?.seasonState?.zinsen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_ZINSEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function zinsenNotbremse(): boolean {
  const roh = (process.env["OLY_ZINSEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten die Zinsen? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function zinsenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || zinsenNotbremse()) return false;
  return zinsenFuer(gameState, matchdayId) === "neu";
}

