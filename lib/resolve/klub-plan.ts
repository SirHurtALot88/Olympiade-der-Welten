/**
 * REGEL KLUB_PLAN (27.12., Paket K2, Doku `docs/regeln/klub-plan.md`): jeder KI-Klub führt EINEN Plan (Ziel, Geldtöpfe, Schwächen, Kader, Wünsche).
 *
 * Chris, 27.12.: „Der Markt sollte viel reagieren, um Interaktion zu schaffen. Und die KI muss sinnvoll planen.“
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_KLUB_PLAN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `klubPlanRegelAktivFuer(gameState)`.
 * Die Regel steht in `seasonState.klubPlanRegel`, die Pläne selbst in `seasonState.klubPlan`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KlubPlanRegel = "alt" | "neu";

export type KlubPlanRegelWechsel = RegelWechsel<KlubPlanRegel>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KlubPlanRegelStempel = RegelStempel<KlubPlanRegel> & { ursprung?: "neu" };

export const KLUB_PLAN_VORGABE: KlubPlanRegel = "neu";

const kern = definiereRegelStempel<KlubPlanRegel>({
  feld: "klubPlanRegel",
  envName: "OLY_KLUB_PLAN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KLUB_PLAN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const klubPlanRegelSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { klubPlanRegel?: KlubPlanRegelStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKlubPlanRegelSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.klubPlanRegel?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KlubPlanRegel {
  return istKlubPlanRegelSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function klubPlanRegelStempelNachLaden(gameState: Quelle, schalter?: KlubPlanRegel): KlubPlanRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KlubPlanRegel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KlubPlanRegelStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).klubPlanRegel;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, klubPlanRegel: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.klubPlanRegel`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKlubPlanRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, klubPlanRegelStempelNachLaden(gameState as Quelle), istKlubPlanRegelSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKlubPlanRegelNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.klubPlanRegel) && !istKlubPlanRegelSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function klubPlanRegelFuer(gameState: Quelle, matchdayId?: string | null): KlubPlanRegel {
  const stempel = gameState?.seasonState?.klubPlanRegel;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KLUB_PLAN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function klubPlanRegelNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KLUB_PLAN"] ?? process.env["OLY_KLUB_PLAN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function klubPlanRegelAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || klubPlanRegelNotbremse()) return false;
  return klubPlanRegelFuer(gameState, matchdayId) === "neu";
}
