/**
 * REGEL AUFLOESUNG_OHNE_MARKTWERT (22.12., Doku `docs/regeln/aufloesung-ohne-marktwert.md`).
 *
 * Befund der Transfer-Pruefung 22.12. (Massstab Chris: Football Manager bzw. wie in echt): Bei der Vertragsaufloesung auf Spielerwunsch bekam das Team den vollen Verkaufspreis,
 * obwohl kein Klub den Spieler kauft. Das Geld entstand aus dem Nichts.
 *
 *   "neu"  Aufloesung bringt keinen Marktwert; das Team zahlt nur den nicht erlassenen Teil des Restgehalts, und nur wenn die Kasse reicht (sonst bleibt der Spieler)
 *   "alt"  Aufloesung bringt den Verkaufspreis minus den nicht erlassenen Rest
 *
 * NUR NEUE SPIELE: nur `stempleAufloesungOhneMarktwertNeuesSpiel` stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_AUFLOESUNG_OHNE_MARKTWERT=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `aufloesungOhneMarktwertAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AufloesungOhneMarktwert = "alt" | "neu";

export type AufloesungOhneMarktwertWechsel = RegelWechsel<AufloesungOhneMarktwert>;

/** `ursprung: "neu"` = das Spiel wurde als Aufloesung-ohne-Marktwert-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AufloesungOhneMarktwertStempel = RegelStempel<AufloesungOhneMarktwert> & { ursprung?: "neu" };

export const AUFLOESUNG_OHNE_MARKTWERT_VORGABE: AufloesungOhneMarktwert = "neu";

const kern = definiereRegelStempel<AufloesungOhneMarktwert>({
  feld: "aufloesungOhneMarktwert",
  envName: "OLY_AUFLOESUNG_OHNE_MARKTWERT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUFLOESUNG_OHNE_MARKTWERT_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const aufloesungOhneMarktwertSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { aufloesungOhneMarktwert?: AufloesungOhneMarktwertStempel | null } | null };

/** Wurde dieses Spiel als Aufloesung-ohne-Marktwert-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAufloesungOhneMarktwertSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.aufloesungOhneMarktwert?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Aufloesung-ohne-Marktwert-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AufloesungOhneMarktwert {
  return istAufloesungOhneMarktwertSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function aufloesungOhneMarktwertStempelNachLaden(gameState: Quelle, schalter?: AufloesungOhneMarktwert): AufloesungOhneMarktwertStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AufloesungOhneMarktwert> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AufloesungOhneMarktwertStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).aufloesungOhneMarktwert;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, aufloesungOhneMarktwert: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.aufloesungOhneMarktwert`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAufloesungOhneMarktwert<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, aufloesungOhneMarktwertStempelNachLaden(gameState as Quelle), istAufloesungOhneMarktwertSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAufloesungOhneMarktwertNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.aufloesungOhneMarktwert) && !istAufloesungOhneMarktwertSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function aufloesungOhneMarktwertFuer(gameState: Quelle, matchdayId?: string | null): AufloesungOhneMarktwert {
  const stempel = gameState?.seasonState?.aufloesungOhneMarktwert;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_AUFLOESUNG_OHNE_MARKTWERT=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function aufloesungOhneMarktwertNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_AUFLOESUNG_OHNE_MARKTWERT"] ?? process.env["OLY_AUFLOESUNG_OHNE_MARKTWERT"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Aufloesung ohne Marktwert? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function aufloesungOhneMarktwertAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || aufloesungOhneMarktwertNotbremse()) return false;
  return aufloesungOhneMarktwertFuer(gameState, matchdayId) === "neu";
}
