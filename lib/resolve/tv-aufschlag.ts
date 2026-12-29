/**
 * REGEL TV_AUFSCHLAG (29.12., Doku `docs/regeln/geld-rest.md`, Abschnitt "Etwas mehr TV-Geld").
 *
 * Chris 29.12.: "brauchen wir noch n bisschen mehr cash? wenn dnan wuerd ich den rest aber ueber die tv gelder machen nicht marketing etc"
 *
 * ZUSAETZLICHES Geld: kommt in der Geldregel AUF den TV-Rest, Sponsor, Fans, Tickets und Marketing bleiben. Gilt nur zusammen mit `geldRest`.
 * NUR NEUE SPIELE. Rueckweg `OLY_TV_AUFSCHLAG=alt`, Notbremse `alt-sofort`. Abfrage nur `tvAufschlagAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TvAufschlag = "alt" | "neu";

export type TvAufschlagWechsel = RegelWechsel<TvAufschlag>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type TvAufschlagStempel = RegelStempel<TvAufschlag> & { ursprung?: "neu" };

export const TV_AUFSCHLAG_VORGABE: TvAufschlag = "neu";

/** Zusaetzliches TV-Geld je Klub und Saison in C (Liga 1 zu Liga 2 wie die Schere 1,75). */
export const TV_AUFSCHLAG = {
  jeKlub: { 1: 3.5, 2: 2 } as Record<1 | 2, number>, // @stellschraube wirtschaft.tvaufschlag
} as const;

const kern = definiereRegelStempel<TvAufschlag>({
  feld: "tvAufschlag",
  envName: "OLY_TV_AUFSCHLAG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TV_AUFSCHLAG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const tvAufschlagSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { tvAufschlag?: TvAufschlagStempel | null } | null };

/** Wurde dieses Spiel als TV-Aufschlag-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istTvAufschlagSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.tvAufschlag?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als TV-Aufschlag-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): TvAufschlag {
  return istTvAufschlagSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function tvAufschlagStempelNachLaden(gameState: Quelle, schalter?: TvAufschlag): TvAufschlagStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<TvAufschlag> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: TvAufschlagStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).tvAufschlag;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, tvAufschlag: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.tvAufschlag`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleTvAufschlag<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, tvAufschlagStempelNachLaden(gameState as Quelle), istTvAufschlagSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleTvAufschlagNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.tvAufschlag) && !istTvAufschlagSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function tvAufschlagFuer(gameState: Quelle, matchdayId?: string | null): TvAufschlag {
  const stempel = gameState?.seasonState?.tvAufschlag;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_TV_AUFSCHLAG=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function tvAufschlagNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_TV_AUFSCHLAG"] ?? process.env["OLY_TV_AUFSCHLAG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function tvAufschlagAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || tvAufschlagNotbremse()) return false;
  return tvAufschlagFuer(gameState, matchdayId) === "neu";
}
