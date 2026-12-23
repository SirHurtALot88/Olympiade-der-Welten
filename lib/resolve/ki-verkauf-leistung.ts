/**
 * REGEL KI_VERKAUF_LEISTUNG (23.12., Doku `docs/regeln/ki-verkauf-leistung.md`).
 *
 * Fund (23.12.): die Verkaufsbewertung verglich PP je Einsatz mit 12 / 25 / 40 und teilte durch 75. Auf der heutigen PP-Skala (Median ~1,3,
 * hoechstens ~5) war damit jeder Spieler "schwach" und keiner "stark".
 *
 *   "neu"  Anteil am Liga-Median der Marktwert-Klasse (`anteilAmSollFuer`, dieselbe Rechnung wie die Leistungs-Moral)
 *   "alt"  feste Zahlen wie bisher
 *
 * NUR NEUE SPIELE: nur `stempleKiVerkaufLeistungNeuesSpiel` stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und
 * schalten nie von `alt` auf `neu`. Rueckweg `OLY_KI_VERKAUF_LEISTUNG=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `kiVerkaufLeistungAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiVerkaufLeistung = "alt" | "neu";

export type KiVerkaufLeistungWechsel = RegelWechsel<KiVerkaufLeistung>;

/** `ursprung: "neu"` = das Spiel wurde mit der neuen Regel angelegt (unterscheidet den Rueckweg von der Dauerregel `alt`). */
export type KiVerkaufLeistungStempel = RegelStempel<KiVerkaufLeistung> & { ursprung?: "neu" };

export const KI_VERKAUF_LEISTUNG_VORGABE: KiVerkaufLeistung = "neu";

const kern = definiereRegelStempel<KiVerkaufLeistung>({
  feld: "kiVerkaufLeistung",
  envName: "OLY_KI_VERKAUF_LEISTUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_VERKAUF_LEISTUNG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiVerkaufLeistungSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiVerkaufLeistung?: KiVerkaufLeistungStempel | null } | null };

/** Wurde dieses Spiel mit der neuen Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istNeuesRegelSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiVerkaufLeistung?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand verlangt: ein Spiel, das nie mit der neuen Regel angelegt wurde, bleibt `alt`. */
function wirksamerSchalter(gameState: Quelle): KiVerkaufLeistung {
  return istNeuesRegelSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kiVerkaufLeistungStempelNachLaden(gameState: Quelle, schalter?: KiVerkaufLeistung): KiVerkaufLeistungStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiVerkaufLeistung> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiVerkaufLeistungStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiVerkaufLeistung;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiVerkaufLeistung: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: ergaenzt `seasonState.kiVerkaufLeistung`, ohne je von `alt` auf `neu` zu schalten. */
export function stempleKiVerkaufLeistung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiVerkaufLeistungStempelNachLaden(gameState as Quelle), istNeuesRegelSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiVerkaufLeistungNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiVerkaufLeistung) && !istNeuesRegelSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiVerkaufLeistungFuer(gameState: Quelle, matchdayId?: string | null): KiVerkaufLeistung {
  const stempel = gameState?.seasonState?.kiVerkaufLeistung;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Gilt der Liga-Vergleich? Ohne Spielstand und bei Notbremse `OLY_KI_VERKAUF_LEISTUNG=alt-sofort` immer alt. */
export function kiVerkaufLeistungAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState) return false;
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_VERKAUF_LEISTUNG"] ?? process.env["OLY_KI_VERKAUF_LEISTUNG"] ?? "").trim().toLowerCase();
  if (roh === "alt-sofort" || roh === "aus-sofort") return false;
  return kiVerkaufLeistungFuer(gameState, matchdayId) === "neu";
}
