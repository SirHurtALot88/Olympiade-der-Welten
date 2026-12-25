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
import { achsenWert, type AchsenKey } from "@/lib/foundation/achsen-schnitt";
import { staerkeSkalaFuer } from "@/lib/foundation/spielerprofil-potenzial-modell";

export type BereichSkala = (roh: number) => number;

const ACHSEN: readonly AchsenKey[] = ["pow", "spe", "men", "soc"];

/** Rohwert → Skala der Stärke; ohne Spielstand oder ohne Anker der Rohwert (wie im Profil). */
export function bereichSkalaFuer(gameState: GameState | null | undefined): BereichSkala {
  return (gameState ? staerkeSkalaFuer(gameState)?.relativ : null) ?? ((roh) => roh);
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
