/**
 * REGEL FRUEH_VERLAENGERN (23.12., Doku `docs/regeln/frueh-verlaengern.md`).
 *
 * Chris 23.12.: „man kann alle spieler vorverlängern“. Ersetzt die Regel vom 28.11. (nur im letzten Vertragsjahr).
 *
 * Wirkung: verlaengern bei jeder Restlaufzeit, fuer Mensch und KI (`lib/contracts/frueh-verlaengern.ts`).
 *
 * NUR NEUE SPIELE (Muster `ursprung`). Ein laufendes Spiel laesst sich bewusst dazunehmen: `OLY_FRUEH_VERLAENGERN=laufend` (ab dem naechsten
 * gewerteten Spieltag). Rueckweg `OLY_FRUEH_VERLAENGERN=alt`, Notbremse `alt-sofort`.
 * Abfrage nur `fruehVerlaengernAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type FruehVerlaengernRegel = "alt" | "neu";

export type FruehVerlaengernWechsel = RegelWechsel<FruehVerlaengernRegel>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit der Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type FruehVerlaengernStempel = RegelStempel<FruehVerlaengernRegel> & { ursprung?: "neu" };

export const FRUEH_VERLAENGERN_VORGABE: FruehVerlaengernRegel = "neu";

const kern = definiereRegelStempel<FruehVerlaengernRegel>({
  feld: "fruehVerlaengern",
  envName: "OLY_FRUEH_VERLAENGERN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: FRUEH_VERLAENGERN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const fruehVerlaengernSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { fruehVerlaengern?: FruehVerlaengernStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit der Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istFruehVerlaengernSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.fruehVerlaengern?.ursprung === "neu";
}

/** `OLY_FRUEH_VERLAENGERN=laufend`: der Server nimmt auch Spiele dazu, die ohne die Regel angelegt wurden. */
function auchLaufendeSpiele(): boolean {
  return (process.env["NEXT_PUBLIC_OLY_FRUEH_VERLAENGERN"] ?? process.env["OLY_FRUEH_VERLAENGERN"] ?? "").trim().toLowerCase() === "laufend";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, ausser mit `laufend`. */
function wirksamerSchalter(gameState: Quelle): FruehVerlaengernRegel {
  return istFruehVerlaengernSpiel(gameState) || auchLaufendeSpiele() ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function fruehVerlaengernStempelNachLaden(gameState: Quelle, schalter?: FruehVerlaengernRegel): FruehVerlaengernStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<FruehVerlaengernRegel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: FruehVerlaengernStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).fruehVerlaengern;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, fruehVerlaengern: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.fruehVerlaengern`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleFruehVerlaengern<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, fruehVerlaengernStempelNachLaden(gameState as Quelle), istFruehVerlaengernSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleFruehVerlaengernNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.fruehVerlaengern) && !istFruehVerlaengernSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function fruehVerlaengernFuer(gameState: Quelle, matchdayId?: string | null): FruehVerlaengernRegel {
  const stempel = gameState?.seasonState?.fruehVerlaengern;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_FRUEH_VERLAENGERN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function fruehVerlaengernNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_FRUEH_VERLAENGERN"] ?? process.env["OLY_FRUEH_VERLAENGERN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function fruehVerlaengernAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || fruehVerlaengernNotbremse()) return false;
  return fruehVerlaengernFuer(gameState, matchdayId) === "neu";
}
