/**
 * REGEL ABGANGS_REGELN (22.12., Doku `docs/regeln/abgangs-regeln.md`).
 *
 * Befund der Gegenpruefung Transfers/Verhandlungen 22.12., entschieden vom PM in Chris' Auftrag ("Gut entscheide du die erstmal und fasse soeter zusamwmn").
 *
 *   "neu"  1. Ein Mensch darf immer ins Ausland verkaufen (nur Warnung unter 11 Spielern), KI-Teams behalten die Untergrenze.
 *          2. Den automatischen Notkredit bekommen nur KI-Teams; der Mensch bekommt eine Meldung mit dem Weg zum Kredit.
 *          3. Beim Abgeben zur Saisonmitte zaehlt nur das noch nicht gezahlte Gehalt dieser Saison (plus Folgejahre).
 *          4. Ein ausgelaufener Vertrag kostet beim Freigeben und beim Abgeben ohne Kaeufer nichts.
 *   "alt"  wie bisher
 *
 * NUR NEUE SPIELE: nur `stempleAbgangsRegelnNeuesSpiel` stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_ABGANGS_REGELN=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `abgangsRegelnAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AbgangsRegeln = "alt" | "neu";

export type AbgangsRegelnWechsel = RegelWechsel<AbgangsRegeln>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit den neuen Abgangsregeln angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AbgangsRegelnStempel = RegelStempel<AbgangsRegeln> & { ursprung?: "neu" };

export const ABGANGS_REGELN_VORGABE: AbgangsRegeln = "neu";

const kern = definiereRegelStempel<AbgangsRegeln>({
  feld: "abgangsRegeln",
  envName: "OLY_ABGANGS_REGELN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ABGANGS_REGELN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const abgangsRegelnSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { abgangsRegeln?: AbgangsRegelnStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit den neuen Abgangsregeln angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAbgangsRegelnSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.abgangsRegeln?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit den neuen Abgangsregeln angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AbgangsRegeln {
  return istAbgangsRegelnSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function abgangsRegelnStempelNachLaden(gameState: Quelle, schalter?: AbgangsRegeln): AbgangsRegelnStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AbgangsRegeln> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AbgangsRegelnStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).abgangsRegeln;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, abgangsRegeln: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.abgangsRegeln`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAbgangsRegeln<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, abgangsRegelnStempelNachLaden(gameState as Quelle), istAbgangsRegelnSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAbgangsRegelnNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.abgangsRegeln) && !istAbgangsRegelnSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function abgangsRegelnFuer(gameState: Quelle, matchdayId?: string | null): AbgangsRegeln {
  const stempel = gameState?.seasonState?.abgangsRegeln;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_ABGANGS_REGELN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function abgangsRegelnNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_ABGANGS_REGELN"] ?? process.env["OLY_ABGANGS_REGELN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Aufloesung ohne Marktwert? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function abgangsRegelnAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || abgangsRegelnNotbremse()) return false;
  return abgangsRegelnFuer(gameState, matchdayId) === "neu";
}
