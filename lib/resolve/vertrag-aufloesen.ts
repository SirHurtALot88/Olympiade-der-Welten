/**
 * REGEL VERTRAG_AUFLOESEN (22.12., Doku `docs/regeln/vertrag-aufloesen.md`, Kern `lib/market/abgabe-aufloesung.ts` und `lib/finance/abfindungs-raten.ts`).
 *
 * Chris 22.12.: "Vertrag aufloesen geht immer, restlichen spieltage + vertragsjahre werden dann ausbezhalt".
 *
 *   "neu"  Aufloesen geht jederzeit (auch ausserhalb der Fenster und mit leerer Kasse), fuer Mensch und KI. Die Abfindung rechnet mit den restlichen Spieltagen dieser Saison plus den
 *          restlichen Vertragsjahren; reicht die Kasse nicht, laeuft sie in Raten je Spieltag
 *   "alt"  wie bisher (Aufloesen nur ueber den Verkauf im Fenster, ohne Geld in der Kasse bleibt der Spieler)
 *
 * NUR NEUE SPIELE: nur `stempleVertragAufloesenNeuesSpiel` stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_VERTRAG_AUFLOESEN=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Schon vereinbarte Raten laufen in jedem Fall weiter.
 * Abfrage nur `vertragAufloesenAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { ABFINDUNG_ANTEIL_AUFLOESUNG, ABFINDUNG_FAKTOR } from "@/lib/schatten/schatten-parameter";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VertragAufloesen = "alt" | "neu";

export type VertragAufloesenWechsel = RegelWechsel<VertragAufloesen>;

/** `ursprung: "neu"` = das Spiel wurde als Vertrag-aufloesen-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VertragAufloesenStempel = RegelStempel<VertragAufloesen> & { ursprung?: "neu" };

export const VERTRAG_AUFLOESEN_VORGABE: VertragAufloesen = "neu";

const kern = definiereRegelStempel<VertragAufloesen>({
  feld: "vertragAufloesen",
  envName: "OLY_VERTRAG_AUFLOESEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERTRAG_AUFLOESEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vertragAufloesenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { vertragAufloesen?: VertragAufloesenStempel | null } | null };

/** Wurde dieses Spiel als Vertrag-aufloesen-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVertragAufloesenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.vertragAufloesen?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Vertrag-aufloesen-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VertragAufloesen {
  return istVertragAufloesenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function vertragAufloesenStempelNachLaden(gameState: Quelle, schalter?: VertragAufloesen): VertragAufloesenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VertragAufloesen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VertragAufloesenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).vertragAufloesen;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, vertragAufloesen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.vertragAufloesen`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVertragAufloesen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, vertragAufloesenStempelNachLaden(gameState as Quelle), istVertragAufloesenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVertragAufloesenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.vertragAufloesen) && !istVertragAufloesenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function vertragAufloesenFuer(gameState: Quelle, matchdayId?: string | null): VertragAufloesen {
  const stempel = gameState?.seasonState?.vertragAufloesen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERTRAG_AUFLOESEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function vertragAufloesenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERTRAG_AUFLOESEN"] ?? process.env["OLY_VERTRAG_AUFLOESEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt "Aufloesen geht immer"? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function vertragAufloesenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || vertragAufloesenNotbremse()) return false;
  return vertragAufloesenFuer(gameState, matchdayId) === "neu";
}

/** Anteil des Restgehalts, den eine Aufloesung in diesem Spielstand kostet (Ausland-Kern und eigene Kader lesen dieselbe Zahl). */
export function abfindungAnteilFuer(gameState: Quelle | null | undefined): number {
  return vertragAufloesenAktivFuer(gameState) ? ABFINDUNG_ANTEIL_AUFLOESUNG : ABFINDUNG_FAKTOR;
}
