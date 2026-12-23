/**
 * REGEL MORAL_LEISTUNG (23.12., Doku `docs/regeln/moral-leistung.md`).
 *
 * Fund (23.12.): die Moral fuer "schwache eigene Saison" und die Boni nutzten feste PP-Zahlen je Einsatz (unter 5 / ab 12 / ab 18). Auf der
 * heutigen PP-Skala liegt jeder Spieler unter 5, also bekam jeder den Abzug und niemand den Bonus.
 *
 *   "neu"  Vergleich mit dem Liga-Median der Marktwert-Klasse (`lib/morale/leistung-vergleich.ts`)
 *   "alt"  feste Zahlen wie bisher
 *
 * NUR NEUE SPIELE: nur `stempleMoralLeistungNeuesSpiel` stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie
 * von `alt` auf `neu`. Rueckweg `OLY_MORAL_LEISTUNG=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `moralLeistungAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type MoralLeistung = "alt" | "neu";

export type MoralLeistungWechsel = RegelWechsel<MoralLeistung>;

/** `ursprung: "neu"` = das Spiel wurde mit der neuen Regel angelegt (unterscheidet den Rueckweg von der Dauerregel `alt`). */
export type MoralLeistungStempel = RegelStempel<MoralLeistung> & { ursprung?: "neu" };

export const MORAL_LEISTUNG_VORGABE: MoralLeistung = "neu";

const kern = definiereRegelStempel<MoralLeistung>({
  feld: "moralLeistung",
  envName: "OLY_MORAL_LEISTUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: MORAL_LEISTUNG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const moralLeistungSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { moralLeistung?: MoralLeistungStempel | null } | null };

/** Wurde dieses Spiel mit der neuen Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istNeuesRegelSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.moralLeistung?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand verlangt: ein Spiel, das nie mit der neuen Regel angelegt wurde, bleibt `alt`. */
function wirksamerSchalter(gameState: Quelle): MoralLeistung {
  return istNeuesRegelSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function moralLeistungStempelNachLaden(gameState: Quelle, schalter?: MoralLeistung): MoralLeistungStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<MoralLeistung> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: MoralLeistungStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).moralLeistung;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, moralLeistung: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: ergaenzt `seasonState.moralLeistung`, ohne je von `alt` auf `neu` zu schalten. */
export function stempleMoralLeistung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, moralLeistungStempelNachLaden(gameState as Quelle), istNeuesRegelSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleMoralLeistungNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.moralLeistung) && !istNeuesRegelSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function moralLeistungFuer(gameState: Quelle, matchdayId?: string | null): MoralLeistung {
  const stempel = gameState?.seasonState?.moralLeistung;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Gilt der Liga-Vergleich? Ohne Spielstand und bei Notbremse `OLY_MORAL_LEISTUNG=alt-sofort` immer alt. */
export function moralLeistungAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState) return false;
  const roh = (process.env["NEXT_PUBLIC_OLY_MORAL_LEISTUNG"] ?? process.env["OLY_MORAL_LEISTUNG"] ?? "").trim().toLowerCase();
  if (roh === "alt-sofort" || roh === "aus-sofort") return false;
  return moralLeistungFuer(gameState, matchdayId) === "neu";
}
