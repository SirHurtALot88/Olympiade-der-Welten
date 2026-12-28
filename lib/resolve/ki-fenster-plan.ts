/**
 * REGEL KI_FENSTER_PLAN (27.12., Paket K4, Doku `docs/regeln/ki-marktrunden.md`): die Transferfenster laufen für die KI in Runden statt in einem Schlag.
 *
 * Chris, 27.12.: Preseason-Marktwoche in drei Runden (Auftakt, Gegenangebote, Deadline Day), „der Markt sollte viel reagieren“.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_KI_FENSTER_PLAN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kiFensterPlanAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiFensterPlan = "alt" | "neu";

export type KiFensterPlanWechsel = RegelWechsel<KiFensterPlan>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiFensterPlanStempel = RegelStempel<KiFensterPlan> & { ursprung?: "neu" };

export const KI_FENSTER_PLAN_VORGABE: KiFensterPlan = "neu";

const kern = definiereRegelStempel<KiFensterPlan>({
  feld: "kiFensterPlan",
  envName: "OLY_KI_FENSTER_PLAN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_FENSTER_PLAN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiFensterPlanSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiFensterPlan?: KiFensterPlanStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKiFensterPlanSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiFensterPlan?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiFensterPlan {
  return istKiFensterPlanSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiFensterPlanStempelNachLaden(gameState: Quelle, schalter?: KiFensterPlan): KiFensterPlanStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiFensterPlan> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiFensterPlanStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiFensterPlan;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiFensterPlan: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiFensterPlan`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiFensterPlan<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiFensterPlanStempelNachLaden(gameState as Quelle), istKiFensterPlanSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiFensterPlanNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiFensterPlan) && !istKiFensterPlanSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiFensterPlanFuer(gameState: Quelle, matchdayId?: string | null): KiFensterPlan {
  const stempel = gameState?.seasonState?.kiFensterPlan;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_FENSTER_PLAN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiFensterPlanNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_FENSTER_PLAN"] ?? process.env["OLY_KI_FENSTER_PLAN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiFensterPlanAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiFensterPlanNotbremse()) return false;
  return kiFensterPlanFuer(gameState, matchdayId) === "neu";
}
