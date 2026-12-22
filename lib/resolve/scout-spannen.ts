/**
 * REGEL SCOUT_SPANNEN (22.12., Rechenstelle `lib/scouting/scout-spanne.ts`, Anzeige `lib/scouting/scout-sicht.ts`).
 *
 * Anlass, Chris 22.12.: „wenn langsam Attribute aufgedeckt werden, wird immer klarer, welche Disziplinen gut sind … Wenn ich Power und Health von nem
 * Spieler kenne, ist die Range, wie gut er in ner Diszi ist, wo das Faktoren sind, schon deutlich kleiner als zu Beginn.“ und „ok dann nimm 20“.
 *
 * `neu`: fremde Spieler sind auch im Profil verdeckt; aufgedeckte Attribute, Disziplin-Eignung, Stärke und Potenzial kommen als Spanne aus dem
 * Attribut-Wissen des Teams. Reine Anzeige, keine Wertung. NUR NEUE SPIELE (wie `marktwertNebel`, Muster `ursprung`): nur der Weg „neues Spiel“
 * stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_SCOUT_SPANNEN=alt`, Notbremse `alt-sofort`. Abfrage nur `scoutSpannenAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ScoutSpannen = "alt" | "neu";

export type ScoutSpannenWechsel = RegelWechsel<ScoutSpannen>;

/** `ursprung: "neu"` = das Spiel wurde als Spannen-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type ScoutSpannenStempel = RegelStempel<ScoutSpannen> & { ursprung?: "neu" };

export const SCOUT_SPANNEN_VORGABE: ScoutSpannen = "neu";

const kern = definiereRegelStempel<ScoutSpannen>({
  feld: "scoutSpannen",
  envName: "OLY_SCOUT_SPANNEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SCOUT_SPANNEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const scoutSpannenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { scoutSpannen?: ScoutSpannenStempel | null } | null };

/** Wurde dieses Spiel als Spannen-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istScoutSpannenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.scoutSpannen?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spannen-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): ScoutSpannen {
  return istScoutSpannenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function scoutSpannenStempelNachLaden(gameState: Quelle, schalter?: ScoutSpannen): ScoutSpannenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<ScoutSpannen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: ScoutSpannenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).scoutSpannen;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, scoutSpannen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.scoutSpannen`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleScoutSpannen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, scoutSpannenStempelNachLaden(gameState as Quelle), istScoutSpannenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleScoutSpannenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.scoutSpannen) && !istScoutSpannenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function scoutSpannenFuer(gameState: Quelle, matchdayId?: string | null): ScoutSpannen {
  const stempel = gameState?.seasonState?.scoutSpannen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_SCOUT_SPANNEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function scoutSpannenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_SCOUT_SPANNEN"] ?? process.env["OLY_SCOUT_SPANNEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten die Scouting-Spannen? EINE Frage fuer alle Anzeigen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function scoutSpannenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || scoutSpannenNotbremse()) return false;
  return scoutSpannenFuer(gameState, matchdayId) === "neu";
}
