/**
 * REGEL KLUB_NUTZEN (02.01., Klubgespräch S1, Doku `docs/regeln/klub-gespraech.md`).
 *
 * Ein KI-Klub gibt für Berichte, Vorkaufsrechte und „Nicht bieten“ zu Spielern, die er nicht will, nichts mehr; ein Bericht über eine
 * Spitze seines nächsten Gegners zählt, und die KI liest Gesprächs-Berichte bei der Formkarten-Wahl.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_KLUB_NUTZEN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `klubNutzenAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KlubNutzen = "alt" | "neu";

export type KlubNutzenWechsel = RegelWechsel<KlubNutzen>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KlubNutzenStempel = RegelStempel<KlubNutzen> & { ursprung?: "neu" };

export const KLUB_NUTZEN_VORGABE: KlubNutzen = "neu";

const kern = definiereRegelStempel<KlubNutzen>({
  feld: "klubNutzen",
  envName: "OLY_KLUB_NUTZEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KLUB_NUTZEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const klubNutzenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { klubNutzen?: KlubNutzenStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKlubNutzenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.klubNutzen?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KlubNutzen {
  return istKlubNutzenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function klubNutzenStempelNachLaden(gameState: Quelle, schalter?: KlubNutzen): KlubNutzenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KlubNutzen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KlubNutzenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).klubNutzen;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, klubNutzen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.klubNutzen`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKlubNutzen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, klubNutzenStempelNachLaden(gameState as Quelle), istKlubNutzenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKlubNutzenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.klubNutzen) && !istKlubNutzenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function klubNutzenFuer(gameState: Quelle, matchdayId?: string | null): KlubNutzen {
  const stempel = gameState?.seasonState?.klubNutzen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KLUB_NUTZEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function klubNutzenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KLUB_NUTZEN"] ?? process.env["OLY_KLUB_NUTZEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function klubNutzenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || klubNutzenNotbremse()) return false;
  return klubNutzenFuer(gameState, matchdayId) === "neu";
}
