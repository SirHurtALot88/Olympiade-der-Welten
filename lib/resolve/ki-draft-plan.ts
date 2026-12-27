/**
 * REGEL KI_DRAFT_PLAN (27.12., Paket K6 „Startdraft mit Plan“, Doku `docs/regeln/ki-draft-plan.md`).
 *
 * Anlass: im Startdraft kauften KI-Klubs ohne Blick auf das Liga-Feld; manche starteten in 12 bis 19 von 20 Disziplinen im letzten Viertel ihrer Liga.
 * Neu: nach den ersten Kernspielern zählt, welche Disziplinen der nächste Spieler vom hinteren ins mittlere Feld bringt. Bewusste Spezialisierung bleibt. Kein Extrageld.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_KI_DRAFT_PLAN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kiDraftPlanAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiDraftPlan = "alt" | "neu";

export type KiDraftPlanWechsel = RegelWechsel<KiDraftPlan>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiDraftPlanStempel = RegelStempel<KiDraftPlan> & { ursprung?: "neu" };

export const KI_DRAFT_PLAN_VORGABE: KiDraftPlan = "neu";

const kern = definiereRegelStempel<KiDraftPlan>({
  feld: "kiDraftPlan",
  envName: "OLY_KI_DRAFT_PLAN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_DRAFT_PLAN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiDraftPlanSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiDraftPlan?: KiDraftPlanStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKiDraftPlanSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiDraftPlan?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiDraftPlan {
  return istKiDraftPlanSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiDraftPlanStempelNachLaden(gameState: Quelle, schalter?: KiDraftPlan): KiDraftPlanStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiDraftPlan> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiDraftPlanStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiDraftPlan;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiDraftPlan: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiDraftPlan`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiDraftPlan<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiDraftPlanStempelNachLaden(gameState as Quelle), istKiDraftPlanSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiDraftPlanNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiDraftPlan) && !istKiDraftPlanSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiDraftPlanFuer(gameState: Quelle, matchdayId?: string | null): KiDraftPlan {
  const stempel = gameState?.seasonState?.kiDraftPlan;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_DRAFT_PLAN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiDraftPlanNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_DRAFT_PLAN"] ?? process.env["OLY_KI_DRAFT_PLAN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiDraftPlanAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiDraftPlanNotbremse()) return false;
  return kiDraftPlanFuer(gameState, matchdayId) === "neu";
}
