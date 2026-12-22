/**
 * REGEL TV_GELD_SPIELTAG (22.12., Doku `docs/regeln/ligageld.md`, Abschnitt "TV-Geld je Spieltag mit Korrektur").
 *
 * Chris 22.12.: "tv geld pro spieltag! am letzten Spieltag gibt es dann nur eine Korrekturbuchung, die soll auch zum jeweliigen aktuellen Stand angezeigt werden, so haben die Teams cash
 * aber sehen auch ob es ggf. zu viel oder zu wenig ist bzw da noch was abgebuhct wird".
 *
 *   "neu"  jeder Spieltag bucht den TV-Anteil (nach der Tabelle von heute) sichtbar mit; am letzten Spieltag zusaetzlich eine eigene Korrekturbuchung auf den Anspruch nach Endtabelle
 *   "alt"  wie bisher: TV-Anteil steckt in der Sponsorzeile, die Differenz verschwindet in der Grundbetrag-Zeile der Saisonabrechnung
 *
 * Wirkt nur mit Ligageld nach der Wertung (`ligageld` = `wertung`/`laufend`). NUR NEUE SPIELE: nur `stempleTvGeldSpieltagNeuesSpiel` stempelt `neu`; Laden, Saisonwechsel und Spieltag
 * fuehren den Wert fort und schalten nie von `alt` auf `neu`. Rueckweg `OLY_TV_GELD_SPIELTAG=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `tvGeldSpieltagAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TvGeldSpieltag = "alt" | "neu";

export type TvGeldSpieltagWechsel = RegelWechsel<TvGeldSpieltag>;

/** `ursprung: "neu"` = das Spiel wurde als TV-Geld-je-Spieltag-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type TvGeldSpieltagStempel = RegelStempel<TvGeldSpieltag> & { ursprung?: "neu" };

export const TV_GELD_SPIELTAG_VORGABE: TvGeldSpieltag = "neu";

const kern = definiereRegelStempel<TvGeldSpieltag>({
  feld: "tvGeldSpieltag",
  envName: "OLY_TV_GELD_SPIELTAG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TV_GELD_SPIELTAG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const tvGeldSpieltagSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { tvGeldSpieltag?: TvGeldSpieltagStempel | null } | null };

/** Wurde dieses Spiel als TV-Geld-je-Spieltag-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istTvGeldSpieltagSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.tvGeldSpieltag?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als TV-Geld-je-Spieltag-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): TvGeldSpieltag {
  return istTvGeldSpieltagSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function tvGeldSpieltagStempelNachLaden(gameState: Quelle, schalter?: TvGeldSpieltag): TvGeldSpieltagStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<TvGeldSpieltag> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: TvGeldSpieltagStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).tvGeldSpieltag;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, tvGeldSpieltag: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.tvGeldSpieltag`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleTvGeldSpieltag<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, tvGeldSpieltagStempelNachLaden(gameState as Quelle), istTvGeldSpieltagSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleTvGeldSpieltagNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.tvGeldSpieltag) && !istTvGeldSpieltagSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function tvGeldSpieltagFuer(gameState: Quelle, matchdayId?: string | null): TvGeldSpieltag {
  const stempel = gameState?.seasonState?.tvGeldSpieltag;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_TV_GELD_SPIELTAG=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function tvGeldSpieltagNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_TV_GELD_SPIELTAG"] ?? process.env["OLY_TV_GELD_SPIELTAG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt das TV-Geld je Spieltag mit Korrektur? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function tvGeldSpieltagAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || tvGeldSpieltagNotbremse()) return false;
  return tvGeldSpieltagFuer(gameState, matchdayId) === "neu";
}
