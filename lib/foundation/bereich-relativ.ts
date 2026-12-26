/**
 * FARBE der Bereichswerte POW / SPE / MEN / SOC (Chris, 25.12.): die Zahl ist der Schnitt der fünf Disziplinen
 * (`achsen-schnitt.ts`), die Farbe vergleicht sie mit der eigenen Liga.
 *
 * `bereichSkalaFuer` ist die Skala der Stärke (60 = Mitte der Welt, 100 = Ende) für die Kästen, die aus den ATTRIBUTEN
 * rechnen (Attribute und Potenzial im Profil), nicht für die Bereichswerte selbst.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { stufe7GrenzenAusFeld, stufenSchwellenAusPool, type StufenSchwellen } from "@/lib/foundation/stufen-farbe";
import { ligaFeldJeKader } from "@/lib/foundation/team-seite-modell";
import { getLeagueOf, getLeagueTeamIds, isLeagueSplitActive } from "@/lib/season/league-split";
import { achsenWert, type AchsenKey } from "@/lib/foundation/achsen-schnitt";
import { staerkeSkalaFuer } from "@/lib/foundation/spielerprofil-potenzial-modell";

export type BereichSkala = (roh: number) => number;

const ACHSEN: readonly AchsenKey[] = ["pow", "spe", "men", "soc"];

/**
 * Rohwert → Skala der Stärke; ohne Spielstand oder ohne Anker der Rohwert. Nie unter 0: ein Bereich (drei Attribute) kann
 * unter dem schwächsten Zwölfer-Schnitt der Welt liegen, die verlängerte Skala gäbe dann Minuszahlen. Nach oben endet sie
 * schon selbst bei 100. Auch das Profil nimmt genau diese Funktion.
 */
export function bereichSkalaFuer(gameState: GameState | null | undefined): BereichSkala {
  const relativ = gameState ? staerkeSkalaFuer(gameState)?.relativ : null;
  return relativ ? (roh) => Math.max(0, relativ(roh)) : (roh) => roh;
}

/**
 * Vergleichsfeld der Farbe wie überall im Farbkonzept die besten sechs je Kader der Liga von `teamId` (ohne Liga-Teilung alle Kader).
 * Solange die Kader noch fast leer sind (Draft-Beginn, im Schnitt unter drei je Team), ist das Feld leer: sonst verglichen
 * sich die ersten Picks nur untereinander. Der Aufrufer nimmt dann seinen bisherigen Maßstab.
 */
export type BereichLigaFelder = Record<AchsenKey, number[]>;

export function bereichLigaFelder(gameState: GameState, teamId: string | null | undefined): BereichLigaFelder {
  const spielerVon = new Map(gameState.players.map((player) => [player.id, player] as const));
  const liga = isLeagueSplitActive(gameState) && teamId ? getLeagueOf(gameState, teamId) : null;
  const teams = liga ? getLeagueTeamIds(gameState, liga).length : (gameState.teams?.length ?? 0);
  const feld = (achse: AchsenKey) => {
    const werte = ligaFeldJeKader(gameState, teamId ?? "", (id) => {
      const player = spielerVon.get(id);
      return achsenWert(player, achse);
    });
    return werte.length >= teams * 3 ? werte : [];
  };
  return { pow: feld("pow"), spe: feld("spe"), men: feld("men"), soc: feld("soc") };
}

/** Farbgrenzen der Liga für Listen. Eine Achse ohne brauchbares Feld (Draft-Beginn, leere Kader) fehlt: dort gilt der alte Maßstab. */
export function bereichLigaGrenzen(gameState: GameState, teamId: string | null | undefined): Partial<Record<AchsenKey, number[]>> {
  const felder = bereichLigaFelder(gameState, teamId);
  const aus: Partial<Record<AchsenKey, number[]>> = {};
  for (const achse of ACHSEN) {
    const grenzen = stufe7GrenzenAusFeld(felder[achse]);
    if (grenzen) aus[achse] = grenzen;
  }
  return aus;
}

/** Dasselbe Liga-Feld als Fünf-Stufen-Schwellen (Draft-Tisch). Fehlende Achsen: alter Maßstab. */
export function bereichLigaSchwellen(gameState: GameState, teamId: string | null | undefined): StufenSchwellen {
  const felder = bereichLigaFelder(gameState, teamId);
  const aus: Record<string, NonNullable<StufenSchwellen[string]>> = {};
  for (const achse of ACHSEN) {
    const schwellen = stufenSchwellenAusPool(felder[achse]);
    if (schwellen) aus[achse] = schwellen;
  }
  return aus;
}

/** Kurzer Hover-Satz zur Farbe. */
export const bereichFarbTip = (liga = "deiner Liga") => `Farbe: Vergleich mit ${liga}`;
