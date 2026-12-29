/**
 * DER HANDELSKLUB (Stempel `handelsklub`, 29.12., Doku `docs/regeln/handelsklub.md`): ein Klub, dessen Philosophie „mit Gewinn weiterdrehen“ und „Kasse halten“
 * verlangt (heute die Cash Creators, „Bank der Olympiade“). Haengt am Profil, nicht am Klubnamen. Gilt nur, solange die KI den Klub fuehrt.
 *
 *   Verkaufen  nur ab Einstandspreis plus Gewinn und nie unter Marktwert (ausser Vertrag laeuft aus oder Kasse im Minus)
 *   Kaufen     hoechstens knapp ueber Marktwert
 *   Kasse      ein fester Sockel bleibt liegen (zusaetzlich zum Verleih-Puffer des Geldverleihers)
 */
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { erwarteteEinnahmenFuer } from "@/lib/finance/sponsor-erwartung";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { createDefaultTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { begrenzeForderung } from "@/lib/market/forderungs-obergrenze";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { handelsklubAktivFuer } from "@/lib/resolve/handelsklub";

/** `@stellschraube` */
export const HANDELSKLUB = {
  /** Ab diesen Werten im Strategieprofil (0 bis 10) ist ein Klub Handelsklub: beide muessen erreicht sein. */
  abGewinnDrang: 9,
  abKassenDrang: 9,
  /** Verkauf mindestens zum Einstandspreis mal diesem Faktor. */
  gewinn: 1.1,
  /** Kauf hoechstens zum Marktwert mal diesem Faktor. */
  kaufDeckel: 1.05,
  /** Sockel, der in der Kasse bleibt (Vielfaches der festen Einnahmen). */
  sockel: 0.2,
} as const;

const merker = new Map<string, boolean>();

/** Die Philosophie gehoert dem KLUB (Grundprofil): ein Managerwechsel macht aus der Bank keinen anderen Verein. */
function hatHandelsProfil(gameState: GameState, teamId: string): boolean {
  let wert = merker.get(teamId);
  if (wert === undefined) {
    const team = gameState.teams.find((t) => t.teamId === teamId);
    const bias = team ? createDefaultTeamStrategyProfile(team, null).bias : null;
    wert = (bias?.sellForProfitAggression ?? 0) >= HANDELSKLUB.abGewinnDrang && (bias?.cashPriority ?? 0) >= HANDELSKLUB.abKassenDrang;
    merker.set(teamId, wert);
  }
  return wert;
}

export function istHandelsklub(gameState: GameState, teamId: string): boolean {
  return handelsklubAktivFuer(gameState) && (getTeamControlSettings(gameState, teamId)?.controlMode ?? "ai") === "ai" && hatHandelsProfil(gameState, teamId);
}

/** Geld, das der Handelsklub nie in Spieler oder Gebaeude steckt. */
export function handelsSockelFuer(gameState: GameState, teamId: string): number {
  if (!istHandelsklub(gameState, teamId)) return 0;
  return Math.round(Math.max(0, erwarteteEinnahmenFuer(gameState, teamId)) * HANDELSKLUB.sockel * 10) / 10;
}

/**
 * Unter diesem Betrag gibt der Handelsklub den Spieler nicht her; `null` = keine eigene Grenze (kein Handelsklub, Vertrag laeuft aus, Kasse im Minus).
 * Die Forderungs-Obergrenze (2 x Marktwert, ab 50 C 1,6 x) gilt auch hier.
 */
export function handelsUntergrenze(gameState: GameState, teamId: string, playerId: string): number | null {
  if (!istHandelsklub(gameState, teamId)) return null;
  const eintrag: RosterEntry | undefined = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId);
  if (!eintrag || (eintrag.contractLength ?? 0) <= 1) return null;
  if ((gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0) < 0) return null;
  const spieler = gameState.players.find((p) => p.id === playerId);
  const marktwert = spieler ? marktwertFuer(gameState, spieler) : 0;
  if (!(marktwert > 0)) return null;
  const boden = Math.max(marktwert, Math.max(0, eintrag.purchasePrice ?? 0) * HANDELSKLUB.gewinn);
  return Math.round(begrenzeForderung(gameState, boden, marktwert) * 10) / 10;
}

/** Zahlt der Handelsklub diese Abloese? Nein, wenn sie klar ueber Marktwert liegt oder seinen Kassensockel anbricht. Vertragslose (0) immer. */
export function handelsklubSperrtKauf(gameState: GameState, teamId: string, playerId: string, abloese: number): boolean {
  if (!(abloese > 0) || !istHandelsklub(gameState, teamId)) return false;
  const spieler = gameState.players.find((p) => p.id === playerId);
  const marktwert = spieler ? marktwertFuer(gameState, spieler) : 0;
  if (marktwert > 0 && abloese > marktwert * HANDELSKLUB.kaufDeckel + 0.05) return true;
  return (gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0) - abloese < handelsSockelFuer(gameState, teamId) - 0.05;
}
