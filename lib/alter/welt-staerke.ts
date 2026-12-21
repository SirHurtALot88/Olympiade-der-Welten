/**
 * WELT-STAERKE (21.12., Entwicklung "neu8", Chris/PM: der Korridor gilt dem Welt-Schnitt der Staerke, nicht mehr dem Netto der Liga).
 *
 * Reine Kennzahlen ueber ALLE Spieler der Welt (Kader, Ausland, freier Pool), gemessen als Gesamtwert (`gesamtwertAusAttributen`): Schnitt, schwaechste 10 % (p10), Spitze (Mittel der
 * besten 10) und Zahl der Spieler ab 70. Gedacht fuer den Markt-Monitor und die Messung nach einem Saisonlauf: haelt die Welt ueber viele Saisons ihren Schnitt, ihre Unterkante und ihre Spitze?
 * Orientierung aus dem Rechenmodell (Bericht `talente-21-12.md`, Vorschlag ueber 40 Saisons): Schnitt 55 bis 56 (Start 58,6), p10 etwa 43 bis 45, Top 10 etwa 78, 70er-Spieler 140 bis 170.
 * Keine Spielwirkung, nur Anzeige und Messung; kein harter Deckel und kein Regler hier.
 */
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";
import { playerGeneratorAttributeKeys } from "@/lib/player-generator/official-discipline-weights";
import type { Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";

export type WeltStaerke = {
  /** Anzahl der Spieler mit vollem Attributbogen. */
  n: number;
  schnitt: number;
  /** Wert, unter dem die schwaechsten 10 % liegen. */
  p10: number;
  /** Mittel der besten 10. */
  top10: number;
  /** Spieler mit Gesamtwert ab 70. */
  ab70: number;
};

const runde = (x: number, s = 1) => Math.round(x * 10 ** s) / 10 ** s;

/** Gesamtwert eines Spielers aus dem Attributbogen; `null` ohne vollen Bogen. */
export function gesamtwertVonSpieler(player: Pick<Player, "attributeSheetStats">): number | null {
  const stats = player.attributeSheetStats as Partial<Record<PlayerGeneratorAttributeName, number>> | undefined | null;
  if (!stats) return null;
  for (const a of playerGeneratorAttributeKeys as readonly PlayerGeneratorAttributeName[]) {
    if (typeof stats[a] !== "number" || !Number.isFinite(stats[a])) return null;
  }
  return gesamtwertAusAttributen(stats);
}

/** Kennzahlen aus einer Liste von Gesamtwerten (rein). */
export function weltStaerkeAusWerten(werte: readonly number[]): WeltStaerke {
  const n = werte.length;
  if (n === 0) return { n: 0, schnitt: 0, p10: 0, top10: 0, ab70: 0 };
  const sortiert = [...werte].sort((a, b) => a - b);
  const schnitt = werte.reduce((s, w) => s + w, 0) / n;
  const p10 = sortiert[Math.min(n - 1, Math.floor(0.1 * (n - 1)))]!;
  const spitze = sortiert.slice(-10);
  const top10 = spitze.reduce((s, w) => s + w, 0) / spitze.length;
  return { n, schnitt: runde(schnitt), p10: runde(p10), top10: runde(top10), ab70: werte.filter((w) => w >= 70).length };
}

/** Welt-Staerke aller Spieler eines Spielstands. */
export function weltStaerkeFuer(players: readonly Pick<Player, "attributeSheetStats">[]): WeltStaerke {
  const werte: number[] = [];
  for (const p of players) {
    const w = gesamtwertVonSpieler(p);
    if (w != null) werte.push(w);
  }
  return weltStaerkeAusWerten(werte);
}
