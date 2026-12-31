/**
 * WANN EIN GEHALT EINE BESCHWERDE IST (Chris 31.12., docs/regeln/menschen.md). Chris: „nicht dass das zu krasser inflation führt oder
 * negativer moral weil alle das ablehnen“ und „sonst könnte das zu krassen probleemen führen falls mal ein spieler überbezahlt ist, dann
 * wäre man nur doppelt gestraft“.
 *
 * Der Mitspieler ist nur noch der Anlass, auch ein ueberbezahlter. Gewollt wird hoechstens, was der Spieler bei einer normalen
 * Verlaengerung selbst verlangen wuerde. Wer fair bezahlt ist, ist hoechstens neidisch (`neid.ts`). Alle Zahlen sind Vorschlaege. Geprueft wird erst, wenn jemand wirklich kommen wuerde
 * (die Verlaengerungs-Rechnung kostet je Spieler rund 15 ms).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { BESCHWERDE, charakterVon, type Beschwerde } from "@/lib/morale/beschwerde-vergleich";

export const GEHALT_WERT_TEIL = "gehalt-wert";

export const GEHALTS_BESCHWERDE = {
  /** Der Wunsch liegt mindestens um diesen Anteil UND diesen Betrag (C) ueber dem heutigen Gehalt. */
  mehrAnteil: 0.15,
  mehrBetrag: 0.5,
  /** Wer mehr als das Vielfache seiner eigenen Forderung bekommt, gilt als ueberbezahlt und macht fair Bezahlte neidisch. */
  ueberbezahlt: 1.25,
} as const;

const rund = (x: number) => Math.round(x * 100) / 100;
const gemerkt = new WeakMap<GameState, Map<string, number | null>>();

/** Die Verlaengerungs-Rechnung. Sie laeuft nur auf dem Server, der Brief-Katalog liegt auch im Browser-Paket: deshalb wird sie
 *  von `beschwerde-gehalt-server.ts` hier eingehaengt. Ohne sie gibt es keine Gehaltsbeschwerde. */
type Rechner = (gameState: GameState, saveId: string, teamId: string, playerId: string) => number | null;
let rechner: Rechner | null = null;
export const setzeForderungsRechner = (r: Rechner) => {
  rechner = r;
};

/** Seine normale Forderung bei einer Verlaengerung; `null`, wenn nichts gerechnet werden kann. */
export function eigeneForderungVon(gameState: GameState, saveId: string, teamId: string, playerId: string): number | null {
  if (!rechner) {
    // Im Browser werden keine Briefe gebaut; fehlt die Rechnung auf dem Server, ist ein Import vergessen.
    if (typeof window === "undefined") console.warn("beschwerde-gehalt: Rechner fehlt (beschwerde-gehalt-server nicht importiert)");
    return null;
  }
  const je = gemerkt.get(gameState) ?? new Map<string, number | null>();
  gemerkt.set(gameState, je);
  const key = `${teamId}|${playerId}`;
  if (!je.has(key)) je.set(key, rechner(gameState, saveId, teamId, playerId));
  return je.get(key)!;
}

/** Der Fund, wie er vorgetragen wird, oder `null`. Andere Gruende als Gehalt gehen unveraendert durch. */
export function pruefeGehaltsFund(gameState: GameState, saveId: string, teamId: string, fund: Beschwerde): Beschwerde | null {
  // Nur Spiele mit dem Teil "gehalt-wert" (neue Spiele, laufende ab dem Saisonwechsel): sonst gilt der alte Vergleich.
  if (fund.grund !== "gehalt" || !menschenTeilAktiv(gameState, GEHALT_WERT_TEIL)) return fund;
  const eigen = eigeneForderungVon(gameState, saveId, teamId, fund.playerId);
  const mindestens = Math.max(fund.gehalt * (1 + GEHALTS_BESCHWERDE.mehrAnteil), fund.gehalt + GEHALTS_BESCHWERDE.mehrBetrag);
  if (eigen == null || eigen < mindestens - 0.005) return null;
  // Auch ein Ueberbezahlter ist ein Anlass (Chris 31.12.); die Hoehe bestimmt allein der eigene Wert.
  const anlass = fund.gehaltsVergleiche?.[0] ?? fund;
  const wunsch = rund(Math.min(anlass.vergleichGehalt, eigen));
  if (wunsch < mindestens - 0.005) return null;
  const stark = wunsch / fund.gehalt >= BESCHWERDE.starkGehaltFaktor;
  const player = gameState.players.find((p) => p.id === fund.playerId);
  if (!stark && fund.stufe === "gespraech" && player && charakterVon(player).ruhig) return null;
  return { ...fund, vergleichId: anlass.vergleichId, vergleichRang: anlass.vergleichRang, vergleichEinsaetze: anlass.vergleichEinsaetze, vergleichGehalt: anlass.vergleichGehalt, wunsch, stark };
}
