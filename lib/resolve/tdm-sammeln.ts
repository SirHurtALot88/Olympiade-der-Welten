/**
 * REGEL TDM_SAMMELN (30.12., Motor `arena-engine/82-12-tdm-fallen-sammeln.js`): in Unterzahl gehen Zurueckgekehrte gemeinsam vor.
 *
 * Chris, 30.12. 06:19: "wenn das schwaecher team immer einzeln gekillt wird kann das passieren. Dann sollen die sich sammeln bevor sie rein gehen.
 * Spawn Camping ist ja auch verboten". "neu" = Sammeln vor dem eigenen Tor, Zurueckgekehrte unter Schutz sind kein Ziel. "alt" = wie vorher.
 *
 * NUR NEUE SPIELE (nur der Weg "neues Spiel" stempelt `neu` mit `ursprung`). Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_TDM_SAMMELN=alt` (ab dem naechsten gewerteten Spieltag). Abfrage nur `tdmSammelnFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TdmSammeln = "alt" | "neu";

export type TdmSammelnWechsel = RegelWechsel<TdmSammeln>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (unterscheidet den Rueckweg von der Dauerregel `alt`). */
export type TdmSammelnStempel = RegelStempel<TdmSammeln> & { ursprung?: "neu" };

export const TDM_SAMMELN_VORGABE: TdmSammeln = "neu";

const kern = definiereRegelStempel<TdmSammeln>({
  feld: "tdmSammeln",
  envName: "OLY_TDM_SAMMELN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TDM_SAMMELN_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const tdmSammelnSchalter = kern.schalter;

type Quelle = RegelStempelQuelle;
const stempelVon = (gameState: Quelle): TdmSammelnStempel | null | undefined => gameState?.seasonState?.tdmSammeln as TdmSammelnStempel | null | undefined;
type Stand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const istRegelSpiel = (gameState: Quelle): boolean => stempelVon(gameState)?.ursprung === "neu";

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
const wirksamerSchalter = (gameState: Quelle): TdmSammeln => (istRegelSpiel(gameState) ? kern.schalter() : "alt");

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function tdmSammelnStempelNachLaden(gameState: Quelle, schalter?: TdmSammeln): TdmSammelnStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Stand>(gameState: T, stempel: RegelStempel<TdmSammeln> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const vorher = (gameState.seasonState as unknown as { tdmSammeln?: TdmSammelnStempel | null }).tdmSammeln;
  const neu: TdmSammelnStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}) };
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, tdmSammeln: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.tdmSammeln`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleTdmSammeln<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager") return gameState;
  return schreibe(gameState, tdmSammelnStempelNachLaden(gameState as Quelle), istRegelSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleTdmSammelnNeuesSpiel<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager") return gameState;
  const schonAlt = Boolean(gameState.seasonState.tdmSammeln) && !istRegelSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function tdmSammelnFuer(gameState: Quelle, matchdayId?: string | null): TdmSammeln {
  const stempel = stempelVon(gameState);
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Umschlag-Feld fuer TDM und "alle": nur die neue Regel reist mit, ohne Feld rechnet der Motor wie vorher. */
export function tdmSammelnUmschlag(gameState: Quelle, matchdayId?: string | null): { tdmSammeln?: "an" } {
  return tdmSammelnFuer(gameState, matchdayId) === "neu" ? { tdmSammeln: "an" } : {};
}
