/**
 * REGEL BATTLEFIELD_BUND (23.12., Battlefield: Einnahme durch Ueberzahl, Buendnisse auf Zeit und Verrat; Doku `docs/regeln/abnahme-arena.md`).
 *
 * Konzept `docs/design/battlefield-varianten-15-12.md`, Variante A (Chris 15.12.: "A und C gefallen, alle Momente nimmst du mit"). In etwa jedem vierten
 * Spiel blieben zwei oder mehr Teams ohne Punkte, weil an umkaempften Orten nur gekaempft und nie eingenommen wurde.
 *
 *   "neu"  Wer an einem umkaempften Ort deutlich staerker dasteht, nimmt ihn ein. Fuehrt ein Team klar, verbuenden sich die beiden schwaechsten auf Zeit;
 *          ein Verbuendeter kann den Pakt brechen. Volle Orte lohnen weniger.
 *   "alt"  Eingenommen wird nur ein Ort, an dem ein Team allein steht; keine Buendnisse.
 *
 * NUR NEUE SPIELE (nur der Weg "neues Spiel" stempelt `neu` mit `ursprung`). Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_BATTLEFIELD_BUND=alt` (ab dem naechsten gewerteten Spieltag). Abfrage nur `battlefieldBundFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type BattlefieldBund = "alt" | "neu";

export type BattlefieldBundWechsel = RegelWechsel<BattlefieldBund>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (unterscheidet den Rueckweg von der Dauerregel `alt`). */
export type BattlefieldBundStempel = RegelStempel<BattlefieldBund> & { ursprung?: "neu" };

export const BATTLEFIELD_BUND_VORGABE: BattlefieldBund = "neu";

const kern = definiereRegelStempel<BattlefieldBund>({
  feld: "battlefieldBund",
  envName: "OLY_BATTLEFIELD_BUND",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: BATTLEFIELD_BUND_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const battlefieldBundSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { battlefieldBund?: BattlefieldBundStempel | null } | null };
type Stand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const istBundSpiel = (gameState: Quelle): boolean => gameState?.seasonState?.battlefieldBund?.ursprung === "neu";

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
const wirksamerSchalter = (gameState: Quelle): BattlefieldBund => (istBundSpiel(gameState) ? kern.schalter() : "alt");

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function battlefieldBundStempelNachLaden(gameState: Quelle, schalter?: BattlefieldBund): BattlefieldBundStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Stand>(gameState: T, stempel: RegelStempel<BattlefieldBund> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const vorher = (gameState.seasonState as unknown as { battlefieldBund?: BattlefieldBundStempel | null }).battlefieldBund;
  const neu: BattlefieldBundStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}) };
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, battlefieldBund: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.battlefieldBund`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleBattlefieldBund<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager") return gameState;
  return schreibe(gameState, battlefieldBundStempelNachLaden(gameState as Quelle), istBundSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleBattlefieldBundNeuesSpiel<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager") return gameState;
  const schonAlt = Boolean(gameState.seasonState.battlefieldBund) && !istBundSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function battlefieldBundFuer(gameState: Quelle, matchdayId?: string | null): BattlefieldBund {
  const stempel = gameState?.seasonState?.battlefieldBund;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Umschlag-Feld fuer Battlefield und "alle": nur die neue Regel reist mit, ohne Feld rechnet der Motor wie vorher. */
export function battlefieldBundUmschlag(gameState: Quelle, matchdayId?: string | null): { battlefieldBund?: "an" } {
  return battlefieldBundFuer(gameState, matchdayId) === "neu" ? { battlefieldBund: "an" } : {};
}
