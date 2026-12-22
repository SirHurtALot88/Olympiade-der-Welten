/**
 * REGEL ABSCHLUSS_BESTAETIGUNG (22.12.; Doku `docs/regeln/abschluss-bestaetigung.md`). Chris 22.12.: „es muss so sein wie im Fußballmanager, dass man verhandelt,
 * man einigt sich und dann kommt so eine Message … Hier nochmal sein kleines Spielerprofil … Bitte akzeptieren oder abbrechen. Und das ist so die letzte
 * Möglichkeit … und dann wird der Transfer auch wirklich durchgeführt.“
 *
 *   "neu"  Einigung zwischen Menschen-Team, Klub und Spieler wird erst mit „Akzeptieren“ fest (`lib/market/abschluss-bestaetigung.ts`).
 *   "alt"  die Einigung ist wie bisher sofort verbindlich (bestehende offene Bestätigungen werden noch beantwortet)
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ (`stempleAbschlussBestaetigungNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort.
 * Rückweg `OLY_ABSCHLUSS_BESTAETIGUNG=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `abschlussBestaetigungAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AbschlussBestaetigung = "alt" | "neu";

export type AbschlussBestaetigungWechsel = RegelWechsel<AbschlussBestaetigung>;

/** `ursprung: "neu"` = das Spiel wurde mit der Regel angelegt (einzige Marke, die den Rückweg von der Dauerregel `alt` unterscheidet). */
export type AbschlussBestaetigungStempel = RegelStempel<AbschlussBestaetigung> & { ursprung?: "neu" };

export const ABSCHLUSS_BESTAETIGUNG_VORGABE: AbschlussBestaetigung = "neu";

const kern = definiereRegelStempel<AbschlussBestaetigung>({
  feld: "abschlussBestaetigung",
  envName: "OLY_ABSCHLUSS_BESTAETIGUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ABSCHLUSS_BESTAETIGUNG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter für künftige Spieltage verlangt. */
export const abschlussBestaetigungSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { abschlussBestaetigung?: AbschlussBestaetigungStempel | null } | null };

function istAbschlussBestaetigungSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.abschlussBestaetigung?.ursprung === "neu";
}

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AbschlussBestaetigung {
  return istAbschlussBestaetigungSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Führt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function abschlussBestaetigungStempelNachLaden(gameState: Quelle, schalter?: AbschlussBestaetigung): AbschlussBestaetigungStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AbschlussBestaetigung> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AbschlussBestaetigungStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).abschlussBestaetigung;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, abschlussBestaetigung: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergänzt `seasonState.abschlussBestaetigung`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAbschlussBestaetigung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, abschlussBestaetigungStempelNachLaden(gameState as Quelle), istAbschlussBestaetigungSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAbschlussBestaetigungNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.abschlussBestaetigung) && !istAbschlussBestaetigungSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle für Host, Runner und Motor). Ohne gültigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function abschlussBestaetigungFuer(gameState: Quelle, matchdayId?: string | null): AbschlussBestaetigung {
  const stempel = gameState?.seasonState?.abschlussBestaetigung;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_ABSCHLUSS_BESTAETIGUNG=alt-sofort` (kein Normalbetrieb): wirkt sofort für jeden Spielstand. */
export function abschlussBestaetigungNotbremse(): boolean {
  const roh = (process.env["OLY_ABSCHLUSS_BESTAETIGUNG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage für alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function abschlussBestaetigungAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || abschlussBestaetigungNotbremse()) return false;
  return abschlussBestaetigungFuer(gameState, matchdayId) === "neu";
}
