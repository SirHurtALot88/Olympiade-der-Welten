/**
 * REGEL TDM_ANTEILE (30.12., Motor `arena-engine/82-12-tdm-fallen-sammeln.js`): Spirit und Health zaehlen unter "faellt schneller" wieder mehr.
 *
 * Gemessen am 30.12.: Spirit (Deckung) 7,4 statt 12 %, Health (Lebensvorsprung) 15,6 statt 20 %. Chris, 30.12., zur Frage, ob beide staerker werden sollen:
 * "Nur wenn du das mit anderen diszis bisschen tauschen kannst dass es sauber 100 ueberall ergibt" (die Matrix aendert diese Regel nicht).
 * "neu" = Deckungs-Hebel 3,5 statt 2, Lebensvorsprung 0,4 statt 0,25, Grundleben 70 statt 85. Wirkt nur zusammen mit TDM_FAELLT "neu".
 *
 * NUR NEUE SPIELE (nur der Weg "neues Spiel" stempelt `neu` mit `ursprung`). Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_TDM_ANTEILE=alt` (ab dem naechsten gewerteten Spieltag). Abfrage nur `tdmAnteileFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TdmAnteile = "alt" | "neu";

export type TdmAnteileWechsel = RegelWechsel<TdmAnteile>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (unterscheidet den Rueckweg von der Dauerregel `alt`). */
export type TdmAnteileStempel = RegelStempel<TdmAnteile> & { ursprung?: "neu" };

export const TDM_ANTEILE_VORGABE: TdmAnteile = "neu";

const kern = definiereRegelStempel<TdmAnteile>({
  feld: "tdmAnteile",
  envName: "OLY_TDM_ANTEILE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TDM_ANTEILE_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const tdmAnteileSchalter = kern.schalter;

type Quelle = RegelStempelQuelle;
const stempelVon = (gameState: Quelle): TdmAnteileStempel | null | undefined => gameState?.seasonState?.tdmAnteile as TdmAnteileStempel | null | undefined;
type Stand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const istRegelSpiel = (gameState: Quelle): boolean => stempelVon(gameState)?.ursprung === "neu";

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
const wirksamerSchalter = (gameState: Quelle): TdmAnteile => (istRegelSpiel(gameState) ? kern.schalter() : "alt");

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function tdmAnteileStempelNachLaden(gameState: Quelle, schalter?: TdmAnteile): TdmAnteileStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Stand>(gameState: T, stempel: RegelStempel<TdmAnteile> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const vorher = (gameState.seasonState as unknown as { tdmAnteile?: TdmAnteileStempel | null }).tdmAnteile;
  const neu: TdmAnteileStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}) };
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, tdmAnteile: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.tdmAnteile`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleTdmAnteile<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager") return gameState;
  return schreibe(gameState, tdmAnteileStempelNachLaden(gameState as Quelle), istRegelSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleTdmAnteileNeuesSpiel<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager") return gameState;
  const schonAlt = Boolean(gameState.seasonState.tdmAnteile) && !istRegelSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function tdmAnteileFuer(gameState: Quelle, matchdayId?: string | null): TdmAnteile {
  const stempel = stempelVon(gameState);
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Umschlag-Feld fuer TDM und "alle": nur die neue Regel reist mit, ohne Feld rechnet der Motor wie vorher. */
export function tdmAnteileUmschlag(gameState: Quelle, matchdayId?: string | null): { tdmAnteile?: "an" } {
  return tdmAnteileFuer(gameState, matchdayId) === "neu" ? { tdmAnteile: "an" } : {};
}
