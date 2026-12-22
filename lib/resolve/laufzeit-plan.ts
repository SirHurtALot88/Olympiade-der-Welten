/**
 * REGEL LAUFZEIT_PLAN (22.12., Doku `docs/regeln/laufzeit-plan.md`, Kern `lib/contracts/laufzeit-plan.ts`).
 *
 * Chris 22.12.: „wenn alle Teams so ein bisschen ihre Verträge managen ... dass man vielleicht Leistungsträger was länger bindet und da, wo man unsicher ist, sich das offen lässt“ und „nicht mehr so krass“
 * beim Nachlass für lange Verträge („Wenn ich jemandem einen 5-Jahres-Vertrag gebe, heißt das ja nicht, dass der auf die Hälfte seines Gehalts verzichtet“).
 *
 * Wirkung: (1) KI-Klubs (auch das Ausland) wählen die Laufzeit nach Rolle und Alter und verteilen die Vertragsenden über die Jahre; (2) der Gehaltsnachlass für lange Verträge ist klein
 * (bei 5 Saisons rund 6,5 %, Mensch und KI gleich) statt wie bisher 22 bis 38 %.
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `kaufHaltbar`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_LAUFZEIT_PLAN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort` (sofort für jeden Spielstand).
 * Abfrage nur `laufzeitPlanAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type LaufzeitPlanRegel = "alt" | "neu";

export type LaufzeitPlanWechsel = RegelWechsel<LaufzeitPlanRegel>;

/** `ursprung: "neu"` = das Spiel wurde als Laufzeit-Plan-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type LaufzeitPlanStempel = RegelStempel<LaufzeitPlanRegel> & { ursprung?: "neu" };

export const LAUFZEIT_PLAN_VORGABE: LaufzeitPlanRegel = "neu";

const kern = definiereRegelStempel<LaufzeitPlanRegel>({
  feld: "laufzeitPlan",
  envName: "OLY_LAUFZEIT_PLAN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: LAUFZEIT_PLAN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const laufzeitPlanSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { laufzeitPlan?: LaufzeitPlanStempel | null } | null };

/** Wurde dieses Spiel als Laufzeit-Plan-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istLaufzeitPlanSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.laufzeitPlan?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Laufzeit-Plan-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): LaufzeitPlanRegel {
  return istLaufzeitPlanSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function laufzeitPlanStempelNachLaden(gameState: Quelle, schalter?: LaufzeitPlanRegel): LaufzeitPlanStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<LaufzeitPlanRegel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: LaufzeitPlanStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).laufzeitPlan;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, laufzeitPlan: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.laufzeitPlan`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleLaufzeitPlan<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, laufzeitPlanStempelNachLaden(gameState as Quelle), istLaufzeitPlanSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleLaufzeitPlanNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.laufzeitPlan) && !istLaufzeitPlanSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function laufzeitPlanFuer(gameState: Quelle, matchdayId?: string | null): LaufzeitPlanRegel {
  const stempel = gameState?.seasonState?.laufzeitPlan;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_LAUFZEIT_PLAN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function laufzeitPlanNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_LAUFZEIT_PLAN"] ?? process.env["OLY_LAUFZEIT_PLAN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function laufzeitPlanAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || laufzeitPlanNotbremse()) return false;
  return laufzeitPlanFuer(gameState, matchdayId) === "neu";
}

/** Der Nachlass-Modus fuer die Gehaltsrechnung (Mensch und KI gleich): `klein` mit Stempel, sonst die bisherigen Spannen. */
export function laufzeitNachlassFuer(gameState: Quelle | null | undefined): "klein" | null {
  return laufzeitPlanAktivFuer(gameState) ? "klein" : null;
}
