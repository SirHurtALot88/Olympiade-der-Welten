/**
 * REGEL EREIGNISSE (22.12., Doku `docs/regeln/ereignisse.md`).
 *
 * Chris 22.12.: „ist freigegeben bitte ereignisse so bauen“. Ereignis-Briefe im Postfach (Ereignisbuch `seasonState.ereignisBuch`).
 *
 *   "neu"  Ereignisse kommen ins Postfach
 *   "alt"  keine Ereignisse
 *
 * NUR NEUE SPIELE: nur `stempleEreignisseNeuesSpiel` stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_EREIGNISSE=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `ereignisseAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Ereignisse = "alt" | "neu";

export type EreignisseWechsel = RegelWechsel<Ereignisse>;

/** `ursprung: "neu"` = das Spiel wurde als Ereignis-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type EreignisseStempel = RegelStempel<Ereignisse> & { ursprung?: "neu" };

export const EREIGNISSE_VORGABE: Ereignisse = "neu";

const kern = definiereRegelStempel<Ereignisse>({
  feld: "ereignisse",
  envName: "OLY_EREIGNISSE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: EREIGNISSE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const ereignisseSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { ereignisse?: EreignisseStempel | null } | null };

/** Wurde dieses Spiel als Ereignis-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istEreignisseSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.ereignisse?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Ereignis-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): Ereignisse {
  return istEreignisseSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function ereignisseStempelNachLaden(gameState: Quelle, schalter?: Ereignisse): EreignisseStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<Ereignisse> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: EreignisseStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).ereignisse;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, ereignisse: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.ereignisse`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleEreignisse<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, ereignisseStempelNachLaden(gameState as Quelle), istEreignisseSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleEreignisseNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.ereignisse) && !istEreignisseSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function ereignisseFuer(gameState: Quelle, matchdayId?: string | null): Ereignisse {
  const stempel = gameState?.seasonState?.ereignisse;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_EREIGNISSE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function ereignisseNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_EREIGNISSE"] ?? process.env["OLY_EREIGNISSE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gibt es in diesem Spielstand Ereignisse? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer nein. */
export function ereignisseAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || ereignisseNotbremse()) return false;
  return ereignisseFuer(gameState, matchdayId) === "neu";
}
