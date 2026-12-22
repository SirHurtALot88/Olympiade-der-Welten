/**
 * REGEL VERLAENGERUNG_PLAN (22.12., Doku `docs/regeln/verlaengerung-plan.md`).
 *
 * Chris 22.12.: „verlängerungen müssen besser geplant werden damit nicht alle auslaufen zum ende der saison, damit können teams dann auch besser planen“.
 *
 * Wirkung: (1) auch Draft-Vertraege aus Saison 1 lassen sich waehrend der Saison verlaengern (Mensch und KI); (2) die KI verlaengert ueber die Spieltage verteilt, die wichtigsten Spieler zuerst;
 * (3) die Laufzeit zaehlt ab der kommenden Saison (die laufende kommt dazu); (4) gescheiterte Verlaengerungen werden mitgezaehlt.
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `laufzeitPlan`). Rueckweg `OLY_VERLAENGERUNG_PLAN=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `verlaengerungPlanAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VerlaengerungPlanRegel = "alt" | "neu";

export type VerlaengerungPlanWechsel = RegelWechsel<VerlaengerungPlanRegel>;

/** `ursprung: "neu"` = das Spiel wurde als Verlaengerungs-Plan-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VerlaengerungPlanStempel = RegelStempel<VerlaengerungPlanRegel> & { ursprung?: "neu" };

export const VERLAENGERUNG_PLAN_VORGABE: VerlaengerungPlanRegel = "neu";

const kern = definiereRegelStempel<VerlaengerungPlanRegel>({
  feld: "verlaengerungPlan",
  envName: "OLY_VERLAENGERUNG_PLAN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERLAENGERUNG_PLAN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verlaengerungPlanSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { verlaengerungPlan?: VerlaengerungPlanStempel | null } | null };

/** Wurde dieses Spiel als Verlaengerungs-Plan-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVerlaengerungPlanSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.verlaengerungPlan?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Verlaengerungs-Plan-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VerlaengerungPlanRegel {
  return istVerlaengerungPlanSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function verlaengerungPlanStempelNachLaden(gameState: Quelle, schalter?: VerlaengerungPlanRegel): VerlaengerungPlanStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VerlaengerungPlanRegel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VerlaengerungPlanStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).verlaengerungPlan;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, verlaengerungPlan: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.verlaengerungPlan`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVerlaengerungPlan<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, verlaengerungPlanStempelNachLaden(gameState as Quelle), istVerlaengerungPlanSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVerlaengerungPlanNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.verlaengerungPlan) && !istVerlaengerungPlanSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function verlaengerungPlanFuer(gameState: Quelle, matchdayId?: string | null): VerlaengerungPlanRegel {
  const stempel = gameState?.seasonState?.verlaengerungPlan;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERLAENGERUNG_PLAN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function verlaengerungPlanNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERLAENGERUNG_PLAN"] ?? process.env["OLY_VERLAENGERUNG_PLAN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function verlaengerungPlanAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || verlaengerungPlanNotbremse()) return false;
  return verlaengerungPlanFuer(gameState, matchdayId) === "neu";
}
