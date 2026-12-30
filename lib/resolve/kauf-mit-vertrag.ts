/**
 * REGEL KAUF_MIT_VERTRAG (29.12., Doku `docs/regeln/kauf-mit-vertrag.md`): ein KI-Klub zahlt fuer einen Spieler nur, wenn er ihn laenger als bis zum naechsten Saisonende bindet.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KAUF_MIT_VERTRAG=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kaufMitVertragAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KaufMitVertrag = "alt" | "neu";

export type KaufMitVertragWechsel = RegelWechsel<KaufMitVertrag>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KaufMitVertragStempel = RegelStempel<KaufMitVertrag> & { ursprung?: "neu" };

export const KAUF_MIT_VERTRAG_VORGABE: KaufMitVertrag = "neu";

const kern = definiereRegelStempel<KaufMitVertrag>({
  feld: "kaufMitVertrag",
  envName: "OLY_KAUF_MIT_VERTRAG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KAUF_MIT_VERTRAG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kaufMitVertragSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kaufMitVertrag?: KaufMitVertragStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKaufMitVertragSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kaufMitVertrag?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KaufMitVertrag {
  return istKaufMitVertragSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kaufMitVertragStempelNachLaden(gameState: Quelle, schalter?: KaufMitVertrag): KaufMitVertragStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KaufMitVertrag> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KaufMitVertragStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kaufMitVertrag;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kaufMitVertrag: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kaufMitVertrag`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKaufMitVertrag<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kaufMitVertragStempelNachLaden(gameState as Quelle), istKaufMitVertragSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKaufMitVertragNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kaufMitVertrag) && !istKaufMitVertragSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kaufMitVertragFuer(gameState: Quelle, matchdayId?: string | null): KaufMitVertrag {
  const stempel = gameState?.seasonState?.kaufMitVertrag;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KAUF_MIT_VERTRAG=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kaufMitVertragNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KAUF_MIT_VERTRAG"] ?? process.env["OLY_KAUF_MIT_VERTRAG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kaufMitVertragAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kaufMitVertragNotbremse()) return false;
  return kaufMitVertragFuer(gameState, matchdayId) === "neu";
}
