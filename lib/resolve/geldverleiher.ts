/**
 * REGEL GELDVERLEIHER (22.12.; Doku `docs/regeln/geldverleiher.md`, Chris 22.12.: „die Cash-Creators wittern ja immer irgendwie eine Chance, Cash zu machen … einen
 * extra Geldpuffer dafür, um Kredite zu vergeben, damit sie damit Geld machen und dann langfristig ihren Kader damit finanzieren können“).
 *
 *   "neu"  der Saison-Kredit vergleicht Bank und Klubs; die Cash Creators verleihen günstiger, auch ins Ausland, halten dafür einen Puffer und bauen bevorzugt den Fanshop
 *   "alt"  wie vorher (Saison-Kredit nur von der Bank, keine Sonderrolle)
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ (`stempleGeldverleiherNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort.
 * Rückweg `OLY_GELDVERLEIHER=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `geldverleiherAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Geldverleiher = "alt" | "neu";

export type GeldverleiherWechsel = RegelWechsel<Geldverleiher>;

/** `ursprung: "neu"` = das Spiel wurde mit Saison-Kredit angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type GeldverleiherStempel = RegelStempel<Geldverleiher> & { ursprung?: "neu" };

export const GELDVERLEIHER_VORGABE: Geldverleiher = "neu";

const kern = definiereRegelStempel<Geldverleiher>({
  feld: "geldverleiher",
  envName: "OLY_GELDVERLEIHER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GELDVERLEIHER_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const geldverleiherSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { geldverleiher?: GeldverleiherStempel | null } | null };

function istGeldverleiherSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.geldverleiher?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie mit Saison-Kredit angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): Geldverleiher {
  return istGeldverleiherSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function geldverleiherStempelNachLaden(gameState: Quelle, schalter?: Geldverleiher): GeldverleiherStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<Geldverleiher> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: GeldverleiherStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).geldverleiher;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, geldverleiher: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.geldverleiher`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleGeldverleiher<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, geldverleiherStempelNachLaden(gameState as Quelle), istGeldverleiherSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleGeldverleiherNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.geldverleiher) && !istGeldverleiherSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function geldverleiherFuer(gameState: Quelle, matchdayId?: string | null): Geldverleiher {
  const stempel = gameState?.seasonState?.geldverleiher;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_GELDVERLEIHER=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function geldverleiherNotbremse(): boolean {
  const roh = (process.env["OLY_GELDVERLEIHER"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Geldverleiher-Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function geldverleiherAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || geldverleiherNotbremse()) return false;
  return geldverleiherFuer(gameState, matchdayId) === "neu";
}

