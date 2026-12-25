/**
 * BEREICHSWERTE POW / SPE / MEN / SOC eines Spielers, überall wie im Spielerprofil (Chris, 25.12.): der Schnitt der drei
 * Attribute auf der Skala der Stärke (60 = Mitte der Welt, 100 = Ende). Dieselbe Umrechnung wie `modell.staerkeRelativ`
 * im Profil (`staerkeSkalaFuer`), keine zweite Rechnung.
 *
 * REINE ANZEIGE. Spiel, KI, Markt und Scouting-Aufträge rechnen weiter mit den Rohwerten; Team-Bereichswerte bleiben roh.
 * Nebel: erst wie bisher die Spanne bzw. Stufe aus dem Rohwert bilden, DANN ihre Grenzen umrechnen. So zeigt die
 * Anzeige nie mehr als vorher.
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

/** Der genaue Bereichswert eines Spielers, fertig umgerechnet (ungerundet; die Anzeige rundet). */
export function bereichRelativ(skala: BereichSkala, player: Parameters<typeof achsenWert>[0], achse: AchsenKey): number | null {
  const roh = achsenWert(player, achse);
  return roh == null ? null : skala(roh);
}

/** Spanne bzw. Stufe (Grenzen aus dem Rohwert) auf die Anzeige-Skala; alle übrigen Felder bleiben. */
export function bereichSpanneRelativ<T extends { von: number; bis: number }>(skala: BereichSkala, spanne: T): T {
  return { ...spanne, von: Math.round(skala(spanne.von)), bis: Math.round(skala(spanne.bis)) };
}

/** Farbgrenzen der vier Bereiche mitziehen (rangtreu), damit die Stufenfarbe zum gezeigten Wert passt. */
export function bereichGrenzenRelativ<T extends Readonly<Record<string, ReadonlyArray<number> | null>>>(skala: BereichSkala, grenzen: T): T {
  const aus: Record<string, ReadonlyArray<number> | null> = { ...grenzen };
  for (const achse of ACHSEN) {
    const g = aus[achse];
    if (g) aus[achse] = g.map(skala);
  }
  return aus as T;
}

/**
 * FARBE (Chris 25.12.): die Zahl steht auf der Skala aller Spieler, die Farbe vergleicht mit der eigenen Liga. Vergleichsfeld
 * wie überall im Farbkonzept die besten sechs je Kader der Liga von `teamId` (ohne Liga-Teilung alle Kader).
 * Solange die Kader noch fast leer sind (Draft-Beginn, im Schnitt unter drei je Team), ist das Feld leer: sonst verglichen
 * sich die ersten Picks nur untereinander. Der Aufrufer nimmt dann seinen bisherigen Maßstab.
 */
export type BereichLigaFelder = Record<AchsenKey, number[]>;

export function bereichLigaFelder(gameState: GameState, teamId: string | null | undefined): BereichLigaFelder {
  const skala = bereichSkalaFuer(gameState);
  const spielerVon = new Map(gameState.players.map((player) => [player.id, player] as const));
  const liga = isLeagueSplitActive(gameState) && teamId ? getLeagueOf(gameState, teamId) : null;
  const teams = liga ? getLeagueTeamIds(gameState, liga).length : (gameState.teams?.length ?? 0);
  const feld = (achse: AchsenKey) => {
    const werte = ligaFeldJeKader(gameState, teamId ?? "", (id) => {
      const player = spielerVon.get(id);
      return player ? bereichRelativ(skala, player, achse) : null;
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
