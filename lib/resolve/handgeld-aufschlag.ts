/**
 * REGEL HANDGELD_AUFSCHLAG (22.12., Doku `docs/regeln/handgeld.md`, Abschnitt „Extra-Handgeld“). Wer ablösefrei holt, darf auf das Handgeld etwas drauflegen
 * (Rechnung `lib/market/handgeld-aufschlag.ts`), auch die KI.
 *
 *   "neu"  Extra-Handgeld möglich
 *   "alt"  Handgeld nur nach Marktklasse
 *
 * NUR NEUE SPIELE: nur `stempleHandgeldAufschlagNeuesSpiel` stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_HANDGELD_AUFSCHLAG=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `handgeldAufschlagAktivFuer(gameState)`; gilt nur mit Handgeld-Regel.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { handgeldAktivFuer } from "@/lib/resolve/handgeld-regel";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type HandgeldAufschlag = "alt" | "neu";

export type HandgeldAufschlagWechsel = RegelWechsel<HandgeldAufschlag>;

/** `ursprung: "neu"` = das Spiel wurde als Extra-Handgeld-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type HandgeldAufschlagStempel = RegelStempel<HandgeldAufschlag> & { ursprung?: "neu" };

export const HANDGELD_AUFSCHLAG_VORGABE: HandgeldAufschlag = "neu";

const kern = definiereRegelStempel<HandgeldAufschlag>({
  feld: "handgeldAufschlag",
  envName: "OLY_HANDGELD_AUFSCHLAG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: HANDGELD_AUFSCHLAG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const handgeldAufschlagSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { handgeldAufschlag?: HandgeldAufschlagStempel | null } | null };

/** Wurde dieses Spiel als Extra-Handgeld-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAufschlagSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.handgeldAufschlag?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Extra-Handgeld-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): HandgeldAufschlag {
  return istAufschlagSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function handgeldAufschlagStempelNachLaden(gameState: Quelle, schalter?: HandgeldAufschlag): HandgeldAufschlagStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<HandgeldAufschlag> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: HandgeldAufschlagStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).handgeldAufschlag;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, handgeldAufschlag: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.handgeldAufschlag`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleHandgeldAufschlag<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, handgeldAufschlagStempelNachLaden(gameState as Quelle), istAufschlagSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleHandgeldAufschlagNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.handgeldAufschlag) && !istAufschlagSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function handgeldAufschlagFuer(gameState: Quelle, matchdayId?: string | null): HandgeldAufschlag {
  const stempel = gameState?.seasonState?.handgeldAufschlag;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_HANDGELD_AUFSCHLAG=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function handgeldAufschlagNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_HANDGELD_AUFSCHLAG"] ?? process.env["OLY_HANDGELD_AUFSCHLAG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Darf das Handgeld erhöht werden? EINE Frage fuer alle Rechenstellen; nur mit Handgeld-Regel; ohne Spielstand (null) und bei Notbremse nie. */
export function handgeldAufschlagAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || handgeldAufschlagNotbremse()) return false;
  return handgeldAufschlagFuer(gameState, matchdayId) === "neu" && handgeldAktivFuer(gameState as never);
}
