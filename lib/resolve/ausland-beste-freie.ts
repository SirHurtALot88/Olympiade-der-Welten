/**
 * REGEL AUSLAND_BESTE_FREIE (22.12., Doku `docs/regeln/ausland-beste-freie.md`).
 *
 * Chris 22.12. 20:56: nach dem Auffuellen soll nur noch eine Art Resterampe frei sein.
 *
 *   "neu"  beim Auffuellen nimmt jeder Auslandsklub den besten freien Spieler, den sein Gehaltsrahmen traegt (`tauscheAufBesteFreie`)
 *   "alt"  wie bisher: die billigsten bzw. unauffaelligsten zuerst
 *
 * NUR NEUE SPIELE; Rueckweg `OLY_AUSLAND_BESTE_FREIE=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `auslandBesteFreieAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandBesteFreie = "alt" | "neu";

export type AuslandBesteFreieWechsel = RegelWechsel<AuslandBesteFreie>;

/** `ursprung: "neu"` = das Spiel wurde als Beste-Freie-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AuslandBesteFreieStempel = RegelStempel<AuslandBesteFreie> & { ursprung?: "neu" };

export const AUSLAND_BESTE_FREIE_VORGABE: AuslandBesteFreie = "neu";

const kern = definiereRegelStempel<AuslandBesteFreie>({
  feld: "auslandBesteFreie",
  envName: "OLY_AUSLAND_BESTE_FREIE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_BESTE_FREIE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandBesteFreieSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { auslandBesteFreie?: AuslandBesteFreieStempel | null } | null };

/** Wurde dieses Spiel als Beste-Freie-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAuslandBesteFreieSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.auslandBesteFreie?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Beste-Freie-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AuslandBesteFreie {
  return istAuslandBesteFreieSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function auslandBesteFreieStempelNachLaden(gameState: Quelle, schalter?: AuslandBesteFreie): AuslandBesteFreieStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AuslandBesteFreie> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AuslandBesteFreieStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).auslandBesteFreie;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandBesteFreie: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.auslandBesteFreie`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAuslandBesteFreie<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, auslandBesteFreieStempelNachLaden(gameState as Quelle), istAuslandBesteFreieSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAuslandBesteFreieNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.auslandBesteFreie) && !istAuslandBesteFreieSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function auslandBesteFreieFuer(gameState: Quelle, matchdayId?: string | null): AuslandBesteFreie {
  const stempel = gameState?.seasonState?.auslandBesteFreie;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_AUSLAND_BESTE_FREIE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function auslandBesteFreieNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_AUSLAND_BESTE_FREIE"] ?? process.env["OLY_AUSLAND_BESTE_FREIE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? Ohne Spielstand (null) und bei Notbremse immer alt. */
export function auslandBesteFreieAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || auslandBesteFreieNotbremse()) return false;
  return auslandBesteFreieFuer(gameState, matchdayId) === "neu";
}
