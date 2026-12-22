/**
 * REGEL VERTRAGSENDE_OHNE_GELD (22.12., Doku `docs/regeln/vertragsende-ohne-geld.md`).
 *
 * Chris 22.12.: ein nicht verlaengerter Vertrag bringt dem alten Klub kein Geld, auch der erste Draft-Vertrag nicht (bis hierher die Ausnahme in `vertragsendeBringtAbloese`,
 * Rundgang 4: +114,8 C fuer ein Team).
 *
 *   "neu"  Vertragsende bringt immer 0 (auch erster Draft-Vertrag der Saison 1)
 *   "alt"  wie `geldKreislauf` (erster Draft-Vertrag bringt seinen Wert)
 *
 * NUR NEUE SPIELE: nur `stempleVertragsendeOhneGeldNeuesSpiel` stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_VERTRAGSENDE_OHNE_GELD=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `vertragsendeOhneGeldAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VertragsendeOhneGeld = "alt" | "neu";

export type VertragsendeOhneGeldWechsel = RegelWechsel<VertragsendeOhneGeld>;

/** `ursprung: "neu"` = das Spiel wurde als Vertragsende-ohne-Geld-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VertragsendeOhneGeldStempel = RegelStempel<VertragsendeOhneGeld> & { ursprung?: "neu" };

export const VERTRAGSENDE_OHNE_GELD_VORGABE: VertragsendeOhneGeld = "neu";

const kern = definiereRegelStempel<VertragsendeOhneGeld>({
  feld: "vertragsendeOhneGeld",
  envName: "OLY_VERTRAGSENDE_OHNE_GELD",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERTRAGSENDE_OHNE_GELD_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vertragsendeOhneGeldSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { vertragsendeOhneGeld?: VertragsendeOhneGeldStempel | null } | null };

/** Wurde dieses Spiel als Vertragsende-ohne-Geld-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVertragsendeOhneGeldSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.vertragsendeOhneGeld?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Vertragsende-ohne-Geld-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VertragsendeOhneGeld {
  return istVertragsendeOhneGeldSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function vertragsendeOhneGeldStempelNachLaden(gameState: Quelle, schalter?: VertragsendeOhneGeld): VertragsendeOhneGeldStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VertragsendeOhneGeld> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VertragsendeOhneGeldStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).vertragsendeOhneGeld;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, vertragsendeOhneGeld: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.vertragsendeOhneGeld`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVertragsendeOhneGeld<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, vertragsendeOhneGeldStempelNachLaden(gameState as Quelle), istVertragsendeOhneGeldSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVertragsendeOhneGeldNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.vertragsendeOhneGeld) && !istVertragsendeOhneGeldSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function vertragsendeOhneGeldFuer(gameState: Quelle, matchdayId?: string | null): VertragsendeOhneGeld {
  const stempel = gameState?.seasonState?.vertragsendeOhneGeld;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERTRAGSENDE_OHNE_GELD=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function vertragsendeOhneGeldNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERTRAGSENDE_OHNE_GELD"] ?? process.env["OLY_VERTRAGSENDE_OHNE_GELD"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt das Vertragsende ohne Geld? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function vertragsendeOhneGeldAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || vertragsendeOhneGeldNotbremse()) return false;
  return vertragsendeOhneGeldFuer(gameState, matchdayId) === "neu";
}
