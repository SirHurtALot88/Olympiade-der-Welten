/**
 * UEBERSCHUSS-KAUF (Stempel `kiUeberschussKauf`, Doku `docs/regeln/ki-ueberschuss-kauf.md`). Chris 01.01.: die KI sitzt auf Geld, statt bessere Spieler zu kaufen.
 *
 * Ueberschuss = Kasse minus ein Jahresgehalt des Kaders (die Reserve bleibt). Je mehr davon, desto mehr Aufschlag zahlt ein KI-Klub und desto eher kauft er eine
 * klare Verstaerkung. Beides laeuft weich gegen einen Grenzwert, keine Stufe und kein Deckel. Gehalt, Vorstandsrahmen und Kaderplatz bleiben, wie sie sind.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { istGeldverleiher } from "@/lib/finance/geldverleiher";
import { kiUeberschussKaufAktivFuer } from "@/lib/resolve/ki-ueberschuss-kauf";
import { getLeagueOf } from "@/lib/season/league-split";

export const UEBERSCHUSS_KAUF = {
  /** Dahin strebt der Preisfaktor (Vielfaches des Marktwerts), so viel verlangt eine KI hoechstens. */
  preisZiel: 2,
  /** Verstaerkung = so viel wertvoller als der so vielte eigene Spieler. */
  rang: 8,
  klarBesser: 1.15,
  /** Die 2. Liga muss wirtschaften: dort zaehlt der Ueberschuss nur so viel. */
  anteilZweiteLiga: 0.5,
} as const;

export function lage(gameState: GameState, teamId: string): { ueberschuss: number; gehaelter: number } {
  const gehaelter = gameState.rosters.filter((r) => r.teamId === teamId).reduce((s, r) => s + (r.salary ?? 0), 0);
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  if (!(gehaelter > 0) || istGeldverleiher(gameState, teamId)) return { ueberschuss: 0, gehaelter };
  const anteil = getLeagueOf(gameState, teamId) === "liga2" ? UEBERSCHUSS_KAUF.anteilZweiteLiga : 1;
  return { ueberschuss: Math.max(0, kasse - gehaelter) * anteil, gehaelter };
}

/** Preisfaktor ueber dem Grundfaktor: waechst mit dem Ueberschuss in Spielerpreisen. Ohne Regel oder Ueberschuss der Grundfaktor. */
export function ueberschussPreisFaktor(gameState: GameState, teamId: string, marktwert: number, grund: number): number {
  if (!kiUeberschussKaufAktivFuer(gameState) || !(marktwert > 0) || grund >= UEBERSCHUSS_KAUF.preisZiel) return grund;
  const r = lage(gameState, teamId).ueberschuss / marktwert;
  return grund + (UEBERSCHUSS_KAUF.preisZiel - grund) * (r / (r + 1));
}

/** Teiler der Lohnt-sich-Schwelle fuer einen Spieler mit diesem Marktwert (1 = wie sonst): nur fuer klare Verstaerkungen. */
export function verstaerkungsEifer(gameState: GameState, teamId: string): (marktwert: number) => number {
  if (!kiUeberschussKaufAktivFuer(gameState)) return () => 1;
  const { ueberschuss, gehaelter } = lage(gameState, teamId);
  if (!(ueberschuss > 0)) return () => 1;
  const eigene = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const werte = gameState.players.filter((p) => eigene.has(p.id)).map((p) => marktwertFuer(gameState, p)).sort((a, b) => b - a);
  const schwelle = (werte[UEBERSCHUSS_KAUF.rang - 1] ?? 0) * UEBERSCHUSS_KAUF.klarBesser;
  return (marktwert) => (marktwert > schwelle ? 1 + ueberschuss / gehaelter : 1);
}

/** Darf dieser Klub den Ersetzten notfalls ins Ausland geben? Nur mit Regel und Geld ueber der Reserve. */
export function ersatzAuchInsAusland(gameState: GameState, teamId: string): boolean {
  return kiUeberschussKaufAktivFuer(gameState) && lage(gameState, teamId).ueberschuss > 0;
}
