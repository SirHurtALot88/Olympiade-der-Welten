/**
 * LEISTUNGSURTEIL DER VERKAUFSBEWERTUNG (23.12., Doku `docs/regeln/ki-verkauf-leistung.md`).
 *
 * "neu": Anteil am Liga-Median der Marktwert-Klasse (`anteilAmSollFuer`, dieselbe Rechnung wie die Leistungs-Moral), ab 3 Einsaetzen.
 * "alt": die festen PP-Zahlen von vorher (unter 12 / unter 25 / ab 40, Verlauf ueber 75). Bleibt fuer laufende Spiele, damit die KI dort
 *        unveraendert handelt; nur die Saetze im Verkaufsfenster liest `verkaufsGruendeFuerAnzeige` auch dort nach der neuen Rechnung.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { anteilAmSollFuer } from "@/lib/morale/leistung-vergleich";
import { kiVerkaufLeistungAktivFuer } from "@/lib/resolve/ki-verkauf-leistung";

export const VERKAUF_SCHWACH_UNTER = 0.5;
export const VERKAUF_STARK_AB = 1.5;
/** Anteil, ab dem die stufenlose Leistungswertung voll ist; der Liga-Median liegt damit in der Mitte. */
const VERKAUF_VOLL_BEI = 2;

export const GRUND_SCHWACH = "schwache lokale Score-Beiträge";
export const GRUND_STARK = "starke lokale Score-Beiträge";
export const GRUND_UNTER_ERWARTUNG = "Performance blieb unter Erwartung";

export type VerkaufsLeistung = {
  /** 0..1, hebt die Verkaufsprioritaet. */
  tief: number;
  /** 0..1, senkt die Verkaufsprioritaet. */
  hoch: number;
  /** Erste Bedingung von „Performance blieb unter Erwartung“ (die zweite ist der Tagesscore gegen die Staerke). */
  unterErwartung: boolean;
  schwach: boolean;
  stark: boolean;
};

const klemme = (x: number) => Math.max(0, Math.min(1, x));

export function verkaufsLeistungFuer(gameState: GameState, playerId: string, ppJeEinsatz: number | null): VerkaufsLeistung {
  if (!kiVerkaufLeistungAktivFuer(gameState)) {
    const pp = ppJeEinsatz;
    return {
      tief: pp != null ? klemme(1 - pp / 75) : 0,
      hoch: pp != null ? klemme(pp / 75) : 0,
      unterErwartung: pp != null && pp < 12,
      schwach: pp != null && pp < 25,
      stark: pp != null && pp >= 40,
    };
  }
  const anteil = anteilAmSollFuer(gameState, playerId);
  if (anteil == null) return { tief: 0, hoch: 0, unterErwartung: false, schwach: false, stark: false };
  const hoch = klemme(anteil / VERKAUF_VOLL_BEI);
  const schwach = anteil < VERKAUF_SCHWACH_UNTER;
  return { tief: 1 - hoch, hoch, unterErwartung: schwach, schwach, stark: anteil >= VERKAUF_STARK_AB };
}

/**
 * NUR ANZEIGE (Verkaufsfenster, alle Spielstaende): die Leistungssaetze nach der neuen Rechnung. Aendert weder Prioritaet noch Vorstand
 * noch KI. Im Spiel mit Regel "neu" passen die Saetze schon, dort ist der Durchlauf wirkungslos.
 */
export function verkaufsGruendeFuerAnzeige(
  gameState: GameState,
  playerId: string,
  gruende: { dafuer: readonly string[]; dagegen: readonly string[] },
): { dafuer: string[]; dagegen: string[] } {
  const anteil = anteilAmSollFuer(gameState, playerId);
  const schwach = anteil != null && anteil < VERKAUF_SCHWACH_UNTER;
  const stark = anteil != null && anteil >= VERKAUF_STARK_AB;
  const dafuer = gruende.dafuer.filter((g) => schwach || (g !== GRUND_SCHWACH && g !== GRUND_UNTER_ERWARTUNG));
  const dagegen = gruende.dagegen.filter((g) => stark || g !== GRUND_STARK);
  if (stark && !dagegen.includes(GRUND_STARK)) dagegen.push(GRUND_STARK);
  return { dafuer, dagegen };
}
