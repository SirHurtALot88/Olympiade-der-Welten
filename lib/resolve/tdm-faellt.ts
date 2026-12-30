/**
 * REGEL TDM_FAELLT (30.12., Motor `arena-engine/82-12-tdm-fallen-sammeln.js`): Kaempfer fallen im TDM schneller.
 *
 * Chris, 30.12. 06:19, zum Film mit zu langen Kaempfen: ja, weniger Leben. "neu" = Grundleben 85 statt 100, der Lebensvorsprung ueber der Mitte zaehlt
 * zu einem Viertel, der Schadensvorsprung 1,3-fach, Deckungs-Hebel 2 statt 5. "alt" = wie vorher.
 *
 * NUR NEUE SPIELE (nur der Weg "neues Spiel" stempelt `neu` mit `ursprung`). Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_TDM_FAELLT=alt` (ab dem naechsten gewerteten Spieltag). Abfrage nur `tdmFaelltFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TdmFaellt = "alt" | "neu";

export type TdmFaelltWechsel = RegelWechsel<TdmFaellt>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (unterscheidet den Rueckweg von der Dauerregel `alt`). */
export type TdmFaelltStempel = RegelStempel<TdmFaellt> & { ursprung?: "neu" };

export const TDM_FAELLT_VORGABE: TdmFaellt = "neu";

const kern = definiereRegelStempel<TdmFaellt>({
  feld: "tdmFaellt",
  envName: "OLY_TDM_FAELLT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TDM_FAELLT_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const tdmFaelltSchalter = kern.schalter;

type Quelle = RegelStempelQuelle;
const stempelVon = (gameState: Quelle): TdmFaelltStempel | null | undefined => gameState?.seasonState?.tdmFaellt as TdmFaelltStempel | null | undefined;
type Stand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const istRegelSpiel = (gameState: Quelle): boolean => stempelVon(gameState)?.ursprung === "neu";

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
const wirksamerSchalter = (gameState: Quelle): TdmFaellt => (istRegelSpiel(gameState) ? kern.schalter() : "alt");

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function tdmFaelltStempelNachLaden(gameState: Quelle, schalter?: TdmFaellt): TdmFaelltStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Stand>(gameState: T, stempel: RegelStempel<TdmFaellt> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const vorher = (gameState.seasonState as unknown as { tdmFaellt?: TdmFaelltStempel | null }).tdmFaellt;
  const neu: TdmFaelltStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}) };
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, tdmFaellt: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.tdmFaellt`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleTdmFaellt<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager") return gameState;
  return schreibe(gameState, tdmFaelltStempelNachLaden(gameState as Quelle), istRegelSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleTdmFaelltNeuesSpiel<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager") return gameState;
  const schonAlt = Boolean(gameState.seasonState.tdmFaellt) && !istRegelSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function tdmFaelltFuer(gameState: Quelle, matchdayId?: string | null): TdmFaellt {
  const stempel = stempelVon(gameState);
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Umschlag-Feld fuer TDM und "alle": nur die neue Regel reist mit, ohne Feld rechnet der Motor wie vorher. */
export function tdmFaelltUmschlag(gameState: Quelle, matchdayId?: string | null): { tdmFaellt?: "an" } {
  return tdmFaelltFuer(gameState, matchdayId) === "neu" ? { tdmFaellt: "an" } : {};
}
