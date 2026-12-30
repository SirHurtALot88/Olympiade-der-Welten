/**
 * REGEL TV_LEISTUNG (30.12., Doku `docs/regeln/geld-rest.md`, Abschnitt "Laufende Saison zaehlt zur Haelfte").
 *
 * Chris 29.12.: Leistung soll sich lohnen; mehr Geld nur ueber TV-Geld. In der TV-Wertung zaehlt die laufende Saison mit Gewicht 10
 * statt 5, also so viel wie die vier Vorjahre (4:3:2:1) zusammen. Die TV-Summe je Liga bleibt gleich (Umverteilung nach Tabellenplatz).
 *
 * Gilt nur mit Ligageld `laufend`, nur unsere Ligen (Ausland unveraendert), Planung (nur Vorjahre) unveraendert.
 * NUR NEUE SPIELE. Rueckweg `OLY_TV_LEISTUNG=alt`, Notbremse `alt-sofort`. Abfrage nur `tvLeistungAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TvLeistung = "alt" | "neu";

export type TvLeistungWechsel = RegelWechsel<TvLeistung>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type TvLeistungStempel = RegelStempel<TvLeistung> & { ursprung?: "neu" };

export const TV_LEISTUNG_VORGABE: TvLeistung = "neu";

const kern = definiereRegelStempel<TvLeistung>({
  feld: "tvLeistung",
  envName: "OLY_TV_LEISTUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TV_LEISTUNG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const tvLeistungSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { tvLeistung?: TvLeistungStempel | null } | null };

/** Wurde dieses Spiel als TV-Leistung-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istTvLeistungSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.tvLeistung?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als TV-Leistung-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): TvLeistung {
  return istTvLeistungSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function tvLeistungStempelNachLaden(gameState: Quelle, schalter?: TvLeistung): TvLeistungStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<TvLeistung> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: TvLeistungStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).tvLeistung;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, tvLeistung: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.tvLeistung`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleTvLeistung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, tvLeistungStempelNachLaden(gameState as Quelle), istTvLeistungSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleTvLeistungNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.tvLeistung) && !istTvLeistungSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function tvLeistungFuer(gameState: Quelle, matchdayId?: string | null): TvLeistung {
  const stempel = gameState?.seasonState?.tvLeistung;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_TV_LEISTUNG=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function tvLeistungNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_TV_LEISTUNG"] ?? process.env["OLY_TV_LEISTUNG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function tvLeistungAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || tvLeistungNotbremse()) return false;
  return tvLeistungFuer(gameState, matchdayId) === "neu";
}
