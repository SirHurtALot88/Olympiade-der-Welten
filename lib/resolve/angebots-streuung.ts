/**
 * REGEL ANGEBOTS_STREUUNG (22.12., Doku `docs/regeln/angebots-streuung.md`).
 *
 * PM-Auftrag nach Chris, 22.12.: Angebote nicht nur in den zwei Fenstern, sondern ueber die Saison verteilt, vor den Fenstern haeufiger; geeinigt wird sofort, gewechselt im naechsten Fenster.
 *
 * Wirkung (`lib/ai/angebots-streuung.ts`): an jedem Spieltag ausserhalb eines Fensters bietet ein wechselnder Teil der KI-Klubs; jeder Versuch steht mit Spieltag und Ausgang in `seasonState.angebotVersuche`.
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `mehrWechsel`). Rueckweg `OLY_ANGEBOTS_STREUUNG=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `angebotsStreuungAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AngebotsStreuung = "alt" | "neu";

export type AngebotsStreuungWechsel = RegelWechsel<AngebotsStreuung>;

/** `ursprung: "neu"` = das Spiel wurde als Wichtigkeits-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AngebotsStreuungStempel = RegelStempel<AngebotsStreuung> & { ursprung?: "neu" };

export const ANGEBOTS_STREUUNG_VORGABE: AngebotsStreuung = "neu";

const kern = definiereRegelStempel<AngebotsStreuung>({
  feld: "angebotsStreuung",
  envName: "OLY_ANGEBOTS_STREUUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ANGEBOTS_STREUUNG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const angebotsStreuungSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { angebotsStreuung?: AngebotsStreuungStempel | null } | null };

/** Wurde dieses Spiel als Wichtigkeits-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAngebotsStreuungSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.angebotsStreuung?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Wichtigkeits-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AngebotsStreuung {
  return istAngebotsStreuungSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function angebotsStreuungStempelNachLaden(gameState: Quelle, schalter?: AngebotsStreuung): AngebotsStreuungStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AngebotsStreuung> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AngebotsStreuungStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).angebotsStreuung;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, angebotsStreuung: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.angebotsStreuung`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAngebotsStreuung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, angebotsStreuungStempelNachLaden(gameState as Quelle), istAngebotsStreuungSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAngebotsStreuungNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.angebotsStreuung) && !istAngebotsStreuungSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function angebotsStreuungFuer(gameState: Quelle, matchdayId?: string | null): AngebotsStreuung {
  const stempel = gameState?.seasonState?.angebotsStreuung;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_ANGEBOTS_STREUUNG=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function angebotsStreuungNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_ANGEBOTS_STREUUNG"] ?? process.env["OLY_ANGEBOTS_STREUUNG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function angebotsStreuungAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || angebotsStreuungNotbremse()) return false;
  return angebotsStreuungFuer(gameState, matchdayId) === "neu";
}

