import type { GameState } from "@/lib/data/olyDataTypes";
import { getLeagueOf, getLeagueTeamIds, isLeagueSplitActive } from "@/lib/season/league-split";
import { DEPTH_PLAETZE, ligaFeldJeKader } from "@/lib/foundation/team-seite-modell";

/**
 * Zwei OVR-Zahlen je Spieler (Chris, 20.12.): der normale OVR ist ABSOLUT (alle Spieler im Spiel, `ovrNormalized`: schwächster
 * Spieler = 0, bester = 100, Wurzelkurve), der OVR „in der Liga“ (im Spiel mit Sternchen, zum Beispiel 50 / 62*) rechnet dieselbe
 * Formel, aber nur gegen die eigene Liga gemessen: 100 = bester Stammspieler (beste sechs je Kader, wie die Skala „Liga“), 0 = schwächster
 * Spieler des Kader-Kerns (beste acht je Kader). Nur die Reserve darunter steht bei 0 (PM-Entscheid 20.12.). Gemessen: nur die besten sechs als
 * Fuß war zu hart (viele 0*), alle Ligaspieler als Fuß fast gleich der absoluten Zahl (höchstens 1,5 Punkte Unterschied).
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

/** Kader-Kern der Liga für den Fuß der Liga-Skala: so viele Spieler je Kader zählen (Mittelweg zwischen Stammspielern (6) und ganzem Kader (10 bis 16)). */
const LIGA_KERN = 8;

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

/** Rechnet einen Rohwert auf die Liga-Skala um (Wurzelkurve). Gilt für JEDEN Spieler, auch für einen im Ausland. */
export function ovrLigaWert(rohwert: number, skala: Pick<OvrLigaSkala, "min" | "max">): number {
  return Math.round(Math.sqrt(Math.max(0, Math.min(1, (rohwert - skala.min) / (skala.max - skala.min)))) * 10000) / 100;
}

/**
 * Wie `ovrLigaWert`, aber OHNE Kappung (Chris, 20.12.): wer besser ist als der Beste unserer Liga, bekommt über 100 (zum Beispiel 112),
 * wer schwächer ist als der Schwächste, unter 0. Gleiche Wurzelkurve, für Werte unter 0 spiegelbildlich (vorzeichenrichtig), damit
 * die Skala ohne Sprung durch 0 und 100 läuft. Für die festgeschriebene Saisonzahl in der Karriere (`lib/season/ovr-liga-festschreiben.ts`).
 */
export function ovrLigaWertOffen(rohwert: number, skala: Pick<OvrLigaSkala, "min" | "max">): number {
  const anteil = (rohwert - skala.min) / (skala.max - skala.min);
  return Math.round(Math.sign(anteil) * Math.sqrt(Math.abs(anteil)) * 10000) / 100;
}

/** Der Maßstab der Liga, in der `teamId` spielt (Kader-Kern, siehe oben); `null` ohne Ligatrennung oder ohne Streuung. */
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
  const jeKader = new Map<string, number[]>();
  for (const e of gameState.rosters) {
    if (!erlaubt.has(e.teamId) || roh.has(e.playerId)) continue;
    const w = zeilen.get(e.playerId)?.rawOvrScore;
    if (!endlich(w)) continue;
    roh.set(e.playerId, w);
    const liste = jeKader.get(e.teamId) ?? [];
    liste.push(w);
    jeKader.set(e.teamId, liste);
  }
  // Maßstab: 100 = bester Stammspieler der Liga (beste sechs je Kader), 0 = schwächster Spieler des Kader-Kerns (beste acht je Kader).
  const sortiert = [...jeKader.values()].map((l) => l.sort((a, b) => b - a));
  const kern = sortiert.flatMap((l) => l.slice(0, LIGA_KERN));
  const werte = kern;
  const min = Math.min(...kern);
  const max = Math.max(...sortiert.flatMap((l) => l.slice(0, DEPTH_PLAETZE)));
  if (werte.length < 2 || !(max > min)) return null;
  return { min, max, roh };
}
