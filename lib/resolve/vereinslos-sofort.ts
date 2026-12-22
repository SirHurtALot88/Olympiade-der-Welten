/**
 * REGEL VEREINSLOS_SOFORT (22.12.; Doku `docs/regeln/vereinslos-sofort.md`). Chris 22.12.: „vereinslose dürfen IMMER verpflichtet werden! so könnte man gegen
 * verletzungen reagieren oder sogar kurzfristig noch verstärkung holen wenn der markt es her gibt da müsste man dann entscheidne können ob SOFORT oder zum
 * nächsten fenster“.
 *
 *   "neu"  Ein vertragsloser Spieler darf auch bei geschlossenem Kauffenster sofort verpflichtet werden (Mensch und KI, `lib/market/vereinslos-sofort-kauf.ts`),
 *          oder man merkt ihn wie bisher für das nächste Fenster vor.
 *   "alt"  wie vorher (Vertragslose nur im Fenster bzw. per Vormerkung)
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ (`stempleVereinslosSofortNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort.
 * Rückweg `OLY_VEREINSLOS_SOFORT=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `vereinslosSofortAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VereinslosSofort = "alt" | "neu";

export type VereinslosSofortWechsel = RegelWechsel<VereinslosSofort>;

/** `ursprung: "neu"` = das Spiel wurde mit der Regel angelegt (einzige Marke, die den Rückweg von der Dauerregel `alt` unterscheidet). */
export type VereinslosSofortStempel = RegelStempel<VereinslosSofort> & { ursprung?: "neu" };

export const VEREINSLOS_SOFORT_VORGABE: VereinslosSofort = "neu";

const kern = definiereRegelStempel<VereinslosSofort>({
  feld: "vereinslosSofort",
  envName: "OLY_VEREINSLOS_SOFORT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VEREINSLOS_SOFORT_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter für künftige Spieltage verlangt. */
export const vereinslosSofortSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { vereinslosSofort?: VereinslosSofortStempel | null } | null };

function istVereinslosSofortSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.vereinslosSofort?.ursprung === "neu";
}

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VereinslosSofort {
  return istVereinslosSofortSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Führt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function vereinslosSofortStempelNachLaden(gameState: Quelle, schalter?: VereinslosSofort): VereinslosSofortStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VereinslosSofort> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VereinslosSofortStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).vereinslosSofort;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, vereinslosSofort: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergänzt `seasonState.vereinslosSofort`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVereinslosSofort<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, vereinslosSofortStempelNachLaden(gameState as Quelle), istVereinslosSofortSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVereinslosSofortNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.vereinslosSofort) && !istVereinslosSofortSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle für Host, Runner und Motor). Ohne gültigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function vereinslosSofortFuer(gameState: Quelle, matchdayId?: string | null): VereinslosSofort {
  const stempel = gameState?.seasonState?.vereinslosSofort;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VEREINSLOS_SOFORT=alt-sofort` (kein Normalbetrieb): wirkt sofort für jeden Spielstand. */
export function vereinslosSofortNotbremse(): boolean {
  const roh = (process.env["OLY_VEREINSLOS_SOFORT"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage für alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function vereinslosSofortAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || vereinslosSofortNotbremse()) return false;
  return vereinslosSofortFuer(gameState, matchdayId) === "neu";
}
