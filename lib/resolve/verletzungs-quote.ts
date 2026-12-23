/**
 * REGEL VERLETZUNGS_QUOTE (22.12., Doku `docs/regeln/verletzungs-quote.md`).
 *
 * Chris 22.12.: Die Verletzungen durch Erschoepfung sollen in den zwei Ligen (40 Teams) eher 250 bis 300 je Saison sein statt 134 bis 173 ("irgendwo zwischen fussball und rugby,
 * tendenz richtung rugby"). Die hoehere Risikokurve steht in `lib/fatigue/fatigue-calibration.ts` (`FATIGUE_INJURY_RISK_ANCHORS_NEU`); bis Erschoepfung 25 bleibt das Risiko 0 %.
 *
 *   "neu"  Risikokurve `FATIGUE_INJURY_RISK_ANCHORS_NEU`
 *   "alt"  Risikokurve `FATIGUE_INJURY_RISK_ANCHORS` (bis 22.12.)
 *
 * NUR NEUE SPIELE: nur `stempleVerletzungsQuoteNeuesSpiel` stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_VERLETZUNGS_QUOTE=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `verletzungsQuoteWirksam(gameState, matchdayId)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { VerletzungsQuote } from "@/lib/fatigue/fatigue-calibration";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type { VerletzungsQuote };

export type VerletzungsQuoteWechsel = RegelWechsel<VerletzungsQuote>;

/** `ursprung: "neu"` = das Spiel wurde als Verletzungsquoten-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VerletzungsQuoteStempel = RegelStempel<VerletzungsQuote> & { ursprung?: "neu" };

export const VERLETZUNGS_QUOTE_VORGABE: VerletzungsQuote = "neu";

const kern = definiereRegelStempel<VerletzungsQuote>({
  feld: "verletzungsQuote",
  envName: "OLY_VERLETZUNGS_QUOTE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERLETZUNGS_QUOTE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verletzungsQuoteSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { verletzungsQuote?: VerletzungsQuoteStempel | null } | null };

/** Wurde dieses Spiel als Verletzungsquoten-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVerletzungsQuoteSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.verletzungsQuote?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Verletzungsquoten-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VerletzungsQuote {
  return istVerletzungsQuoteSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function verletzungsQuoteStempelNachLaden(gameState: Quelle, schalter?: VerletzungsQuote): VerletzungsQuoteStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VerletzungsQuote> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VerletzungsQuoteStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).verletzungsQuote;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, verletzungsQuote: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.verletzungsQuote`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVerletzungsQuote<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, verletzungsQuoteStempelNachLaden(gameState as Quelle), istVerletzungsQuoteSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVerletzungsQuoteNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.verletzungsQuote) && !istVerletzungsQuoteSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function verletzungsQuoteFuer(gameState: Quelle, matchdayId?: string | null): VerletzungsQuote {
  const stempel = gameState?.seasonState?.verletzungsQuote;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERLETZUNGS_QUOTE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function verletzungsQuoteNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERLETZUNGS_QUOTE"] ?? process.env["OLY_VERLETZUNGS_QUOTE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Welche Risikokurve gilt? EINE Frage fuer Wurf und Anzeige (gezeigt = gebucht); ohne Spielstand und bei Notbremse immer die alte. */
export function verletzungsQuoteWirksam(gameState: Quelle | null | undefined, matchdayId?: string | null): VerletzungsQuote {
  if (!gameState || verletzungsQuoteNotbremse()) return "alt";
  return verletzungsQuoteFuer(gameState, matchdayId);
}
