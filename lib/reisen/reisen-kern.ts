/**
 * AUSWÄRTSREISEN, Kern (28.12., Schritt 3 von „Heimat, Reisen und die Pause“; Teil `reisen` der Spur Menschen, docs/regeln/menschen.md).
 *
 * Jedes Auswärtsspiel kostet nach der Entfernung auf der Weltkarte. Nur bei weiten Fahrten wählt man günstig, normal oder
 * komfortabel; ohne Wahl gilt normal, nichts sperrt „Weiter“. Die Müdigkeit kommt NACH dem Spiel und nur für Eingesetzte.
 * Alle Fahrten zahlen in einen Reisetopf je Liga, der alle vier Spieltage ganz zurückfließt (lib/reisen/reisen-buch.ts).
 * Zahlen aus dem Konzept vom 28.12., ungemessen.
 *
 * Browser-tauglich (nur Lesen): die Einsatzliste zeigt dieselbe Rechnung, die der Abschluss bucht.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { getLeagueOf } from "@/lib/season/league-split";
import { heimatEntfernung, heimatVon } from "@/lib/welt/klub-heimat";

export const REISE = {
  /** Grundpreis je Fahrt in Liga 2 (C) und Aufschlag je 100 Meilen. */
  grund: 0.06,
  je100: 0.012,
  liga1Faktor: 1.75,
  /** Ab dieser Entfernung (Meilen = Karteneinheiten, mehr als) gibt es die Wahl. */
  weitAb: 600,
  /** So viele Spieltage sammelt der Topf, bevor er zurückfließt. */
  block: 4,
  /** Anteil des Topfs, der nach dem gefahrenen Weg zurückfließt; der Rest geht zu gleichen Teilen an alle. */
  anteilNachWeg: 0.75,
  /** Automatik (KI und delegiert): unter dieser Kasse wird günstig gereist. */
  kasseKnapp: 10,
  /** Automatik: komfortabel ab dieser Kasse, wenn so viele Eingesetzte so müde sind. */
  kasseKomfort: 20,
  muedeAb: 40,
  muedeSpieler: 3,
} as const;

export type ReiseStufe = "guenstig" | "normal" | "komfort";
export const REISE_STUFEN: Record<ReiseStufe, { label: string; faktor: number; erschoepfung: number; gefuehl: string }> = {
  guenstig: { label: "Günstig", faktor: 0.6, erschoepfung: 3, gefuehl: "eng und lang, die Spieler kommen deutlich müder heim" },
  normal: { label: "Normal", faktor: 1, erschoepfung: 1, gefuehl: "die Spieler kommen etwas müder heim" },
  komfort: { label: "Komfortabel", faktor: 1.6, erschoepfung: 0, gefuehl: "die Spieler kommen ausgeruht heim" },
};

export function istReiseStufe(wert: unknown): wert is ReiseStufe {
  return wert === "guenstig" || wert === "normal" || wert === "komfort";
}

/** Preis einer Fahrt in Cent. */
export function reisekostenCent(entfernung: number, liga1: boolean, stufe: ReiseStufe): number {
  const basis = (REISE.grund + (REISE.je100 * entfernung) / 100) * (liga1 ? REISE.liga1Faktor : 1);
  return Math.round(basis * REISE_STUFEN[stufe].faktor * 100);
}

export type Auswaertsfahrt = {
  gegnerId: string;
  /** Name des Zielorts auf der Karte. */
  ort: string;
  entfernung: number;
  liga: string;
  weit: boolean;
};

/** Die Auswärtsfahrt eines Klubs an diesem Spieltag; `null` bei Heimspiel, spielfrei, Spiel über Ligagrenzen oder ohne Heimatort. */
export function auswaertsfahrt(gameState: GameState, teamId: string, matchdayId: string): Auswaertsfahrt | null {
  const spiel = (gameState.seasonState.schedule ?? []).find((f) => f.matchdayId === matchdayId && f.awayTeamId === teamId);
  if (!spiel) return null;
  const liga = getLeagueOf(gameState, teamId) ?? "liga";
  if ((getLeagueOf(gameState, spiel.homeTeamId) ?? "liga") !== liga) return null;
  const entfernung = heimatEntfernung(teamId, spiel.homeTeamId);
  const ziel = heimatVon(spiel.homeTeamId);
  if (entfernung == null || !ziel) return null;
  return { gegnerId: spiel.homeTeamId, ort: ziel.name, entfernung: Math.round(entfernung), liga, weit: entfernung > REISE.weitAb };
}

export function reisenAktiv(gameState: GameState | null | undefined, matchdayId?: string | null): boolean {
  return gameState != null && menschenTeilAktiv(gameState, "reisen", matchdayId);
}

export const wahlSchluessel = (seasonId: string, matchdayId: string) => `${seasonId}:${matchdayId}`;

/** Was der Mensch selbst festgelegt hat (für diesen Spieltag oder „immer so“); `null` ohne eigene Wahl. */
export function eigeneReiseWahl(gameState: GameState, teamId: string, matchdayId: string): ReiseStufe | null {
  const wahl = gameState.seasonState.reisen?.wahl?.[teamId];
  return wahl?.spieltag?.[wahlSchluessel(gameState.seasonState.seasonId, matchdayId)] ?? wahl?.immer ?? null;
}

/** Entscheidet bei diesem Klub die Automatik (KI-Klub oder delegierte Einsatzliste)? */
export function reisenAutomatisch(gameState: GameState, teamId: string): boolean {
  const settings = gameState.seasonState.teamControlSettings?.[teamId];
  const controlMode = settings?.controlMode ?? (gameState.teams.find((t) => t.teamId === teamId)?.humanControlled ? "manual" : "ai");
  return controlMode !== "manual" || isBereichDelegiert(settings, "einsatzliste");
}

/** Die Wahl der Automatik: günstig bei leerer Kasse, komfortabel bei müden Spielern und genug Geld, sonst normal. */
export function automatischeReiseStufe(kasse: number, erschoepfungen: readonly number[]): ReiseStufe {
  if (kasse < REISE.kasseKnapp) return "guenstig";
  const muede = erschoepfungen.filter((wert) => wert >= REISE.muedeAb).length;
  return kasse >= REISE.kasseKomfort && muede >= REISE.muedeSpieler ? "komfort" : "normal";
}
