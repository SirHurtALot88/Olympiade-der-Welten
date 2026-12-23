/**
 * LEISTUNGSSTUFE FUER DIE MORAL (23.12., Doku `docs/regeln/moral-leistung.md`).
 *
 * "alt": feste PP-Zahlen je Einsatz (18 / 12 / unter 5) aus der alten PP-Skala.
 * "neu": PP je Einsatz gegen den Liga-Median der Marktwert-Klasse (dieselbe Rechnung wie die Neuzugangs-Bilanz im Office), ab 3 Einsaetzen.
 *
 * Die Hoehe der Moralwirkung steht in `player-morale-service.ts` und ist in beiden Regeln gleich.
 */
import {
  marktwertVon,
  sollImMarktwertBand,
  TRANSFER_BILANZ_MINDEST_EINSAETZE,
  TRANSFER_BILANZ_MINDEST_VERGLEICH,
  type MarktwertBandVergleich,
} from "@/lib/board/marktwert-band-vergleich";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getCachedPlayerSeasonPerformanceMap } from "@/lib/foundation/player-season-performance";
import { moralLeistungAktivFuer } from "@/lib/resolve/moral-leistung";

export type LeistungsStufe = "elite" | "gut" | "normal" | "schwach";

/** Anteil am Soll der Marktwert-Klasse. */
export const MORAL_LEISTUNG_ELITE_AB = 2;
export const MORAL_LEISTUNG_GUT_AB = 1.5;
export const MORAL_LEISTUNG_SCHWACH_UNTER = 0.5;

type Vergleichsfeld = Map<string, MarktwertBandVergleich[]>;
const felder = new WeakMap<object, { players: unknown; seasonState: unknown; feld: Vergleichsfeld }>();

/** Alle Spieler mit genug Einsaetzen, je Saison der Leistungszahlen (am Saisonanfang gilt die Vorsaison). */
function vergleichsfeld(gameState: GameState): Vergleichsfeld {
  const karte = getCachedPlayerSeasonPerformanceMap(gameState);
  const da = felder.get(karte);
  if (da && da.players === gameState.players && da.seasonState === gameState.seasonState) return da.feld;
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const feld: Vergleichsfeld = new Map();
  for (const [playerId, s] of karte) {
    if (s.appearances < TRANSFER_BILANZ_MINDEST_EINSAETZE || s.averageContribution == null) continue;
    const mw = marktwertVon(spieler.get(playerId), gameState);
    if (mw == null) continue;
    const liste = feld.get(s.seasonId ?? "") ?? [];
    liste.push({ playerId, mw, ppJe: s.averageContribution });
    feld.set(s.seasonId ?? "", liste);
  }
  felder.set(karte, { players: gameState.players, seasonState: gameState.seasonState, feld });
  return feld;
}

/**
 * PP je Einsatz als Anteil am Soll der Marktwert-Klasse; `null` = zu wenig Einsaetze oder Vergleichsspieler: kein Urteil.
 * EINE Rechnung fuer die Leistungs-Moral und die Verkaufsbewertung (`lib/ai/ai-transfermarkt-sell-preview-service.ts`).
 */
export function anteilAmSollFuer(gameState: GameState, playerId: string): number | null {
  const s = getCachedPlayerSeasonPerformanceMap(gameState).get(playerId);
  const ppJe = s?.averageContribution;
  if (!s || ppJe == null || s.appearances < TRANSFER_BILANZ_MINDEST_EINSAETZE) return null;
  const feld = vergleichsfeld(gameState).get(s.seasonId ?? "") ?? [];
  if (feld.length <= TRANSFER_BILANZ_MINDEST_VERGLEICH) return null;
  const eigen = feld.find((v) => v.playerId === playerId);
  const soll = sollImMarktwertBand(feld, playerId, eigen?.mw ?? null);
  return soll != null && soll > 0 ? ppJe / soll : null;
}

/** `null` = keine Leistungszahl oder (neue Regel) zu wenig Einsaetze bzw. Vergleichsspieler: kein Urteil. */
export function leistungsStufeFuer(gameState: GameState, playerId: string): LeistungsStufe | null {
  const s = getCachedPlayerSeasonPerformanceMap(gameState).get(playerId);
  const ppJe = s?.averageContribution;
  if (!s || ppJe == null) return null;
  if (!moralLeistungAktivFuer(gameState)) {
    if (ppJe >= 18) return "elite";
    if (ppJe >= 12) return "gut";
    return s.appearances >= TRANSFER_BILANZ_MINDEST_EINSAETZE && ppJe < 5 ? "schwach" : "normal";
  }
  const anteil = anteilAmSollFuer(gameState, playerId);
  if (anteil == null) return null;
  if (anteil >= MORAL_LEISTUNG_ELITE_AB) return "elite";
  if (anteil >= MORAL_LEISTUNG_GUT_AB) return "gut";
  return anteil < MORAL_LEISTUNG_SCHWACH_UNTER ? "schwach" : "normal";
}
