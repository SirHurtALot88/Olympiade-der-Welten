import type { GameState } from "@/lib/data/olyDataTypes";
import { getLeagueOf, getLeagueTeamIds, isLeagueSplitActive } from "@/lib/season/league-split";
import { ligaFeldJeKader } from "@/lib/foundation/team-seite-modell";

/**
 * Zwei OVR-Zahlen je Spieler (Chris, 20.12.): der normale OVR ist ABSOLUT (alle Spieler im Spiel, `ovrNormalized`: schwächster
 * Spieler = 0, bester = 100, Wurzelkurve), der OVR „in der Liga“ (im Spiel mit Sternchen, zum Beispiel 50 / 62*) rechnet dieselbe
 * Formel, aber nur gegen die eigene Liga gemessen: 100 = bester Spieler der Liga, 0 = schwächster Spieler der Liga, keine Kappung
 * (Chris, 20.12.: vorher stand alles unter dem Kader-Kern, beste acht je Kader, auf 0; jetzt hat nur der Schwächste der Liga 0).
 * Reine Anzeige: nichts davon wird gespeichert oder gewertet.
 */
export type OvrSicht = {
  /** Vergleichsfeld „Absolut“: der OVR aller Spieler im Spiel. */
  absFeld: readonly number[];
  /** OVR in der Liga je Spieler-Id; leer ohne Ligatrennung (dann gibt es nur die eine Zahl). */
  liga: ReadonlyMap<string, number>;
  /** Vergleichsfeld „Liga“ fuer die zweite Zahl: die besten sechs je Kader der Liga. */
  ligaFeld: readonly number[];
  ligaName: string | null;
};

type Zeile = { ovrNormalized: number | null; rawOvrScore?: number | null };

const endlich = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

export function baueOvrSicht(
  gameState: Pick<GameState, "rosters" | "seasonState">,
  teamId: string,
  zeilen: ReadonlyMap<string, Zeile>,
  ligaName: string | null,
): OvrSicht {
  const absWerte = new Map<string, number>();
  for (const [id, z] of zeilen) if (endlich(z.ovrNormalized)) absWerte.set(id, z.ovrNormalized);
  const absFeld = [...absWerte.values()];

  const skala = ovrLigaSkala(gameState, teamId, zeilen);
  if (!skala) {
    return { absFeld, liga: new Map(), ligaFeld: [], ligaName };
  }
  const liga = new Map<string, number>();
  for (const [id, w] of skala.roh) liga.set(id, ovrLigaWert(w, skala));
  return {
    absFeld,
    liga,
    ligaFeld: ligaFeldJeKader(gameState, teamId, (id) => liga.get(id)),
    ligaName,
  };
}

/** Maßstab der Liga-Skala: Rohwert min = 0, max = 100, dazu die Rohwerte der Ligaspieler (je Spieler-Id). */
export type OvrLigaSkala = { min: number; max: number; roh: ReadonlyMap<string, number> };

/** Rechnet einen Rohwert auf die Liga-Skala um (Wurzelkurve, für Ligaspieler: sie liegen zwischen min und max). */
export function ovrLigaWert(rohwert: number, skala: Pick<OvrLigaSkala, "min" | "max">): number {
  return Math.round(Math.sqrt(Math.max(0, Math.min(1, (rohwert - skala.min) / (skala.max - skala.min)))) * 10000) / 100;
}

/**
 * Wie `ovrLigaWert`, aber OHNE Kappung (Chris, 20.12.): wer besser ist als der Beste unserer Liga, bekommt über 100 (zum Beispiel 112),
 * wer schwächer ist als der Schwächste, unter 0. Gleiche Wurzelkurve, für Werte unter 0 spiegelbildlich (vorzeichenrichtig), damit
 * die Skala ohne Sprung durch 0 und 100 läuft. Für die festgeschriebene Saisonzahl in der Karriere (`lib/season/ovr-liga-festschreiben.ts`)
 * und damit für Spieler im Ausland, die gegen unsere Liga gemessen werden.
 */
export function ovrLigaWertOffen(rohwert: number, skala: Pick<OvrLigaSkala, "min" | "max">): number {
  const anteil = (rohwert - skala.min) / (skala.max - skala.min);
  return Math.round(Math.sign(anteil) * Math.sqrt(Math.abs(anteil)) * 10000) / 100;
}

/** Der Maßstab der Liga, in der `teamId` spielt (0 = Schwächster, 100 = Bester der Liga); `null` ohne Ligatrennung oder ohne Streuung. */
export function ovrLigaSkala(
  gameState: Pick<GameState, "rosters" | "seasonState">,
  teamId: string,
  zeilen: ReadonlyMap<string, Zeile>,
): OvrLigaSkala | null {
  const gs = gameState as GameState;
  const tier = isLeagueSplitActive(gs) ? getLeagueOf(gs, teamId) : null;
  if (!tier) return null;
  const erlaubt = new Set(getLeagueTeamIds(gs, tier));
  const roh = new Map<string, number>();
  for (const e of gameState.rosters) {
    if (!erlaubt.has(e.teamId) || roh.has(e.playerId)) continue;
    const w = zeilen.get(e.playerId)?.rawOvrScore;
    if (!endlich(w)) continue;
    roh.set(e.playerId, w);
  }
  // Maßstab (Chris, 20.12.): 0 = schwächster Spieler der ganzen Liga, 100 = bester Spieler der Liga.
  const werte = [...roh.values()];
  const min = Math.min(...werte);
  const max = Math.max(...werte);
  if (werte.length < 2 || !(max > min)) return null;
  return { min, max, roh };
}
