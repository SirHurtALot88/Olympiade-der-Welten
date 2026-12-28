/**
 * FREUNDSCHAFTSSPIEL, LESEN (Stempel `klubAbmachungen`, Doku `docs/regeln/klub-abmachungen.md`): wer darf, wer hat schon, was es
 * eingebracht hat. Leicht und ohne Node-Kram, weil Geldregel und Entwicklung mitlesen. Gebucht wird in `klub-wochen.ts`.
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, KlubSpiel } from "@/lib/data/olyDataTypes";
import { klubWert } from "@/lib/klub/klub-beziehung";
import { klubAbmachungenAktivFuer } from "@/lib/resolve/klub-abmachungen";
import { kalenderFuer } from "@/lib/season/saison-kalender";

/** Startwerte, ungemessen (Konzept 4.6). `@stellschraube` */
export const FREUNDSCHAFTSSPIEL = {
  /** Eintrittsgeld je Klub (C). Die Geldregel zieht es vom TV-Geld ab. */
  einnahme: 0.5,
  /** Ab dieser Beziehung in beide Richtungen („befreundet“). */
  befreundetAb: 3,
  /** Es spielt die zweite Reihe: die Ränge nach Marktwert im eigenen Kader. */
  reiheVon: 7,
  reiheBis: 12,
  /** Bis zu diesem Alter zählt das Spiel als ein Einsatz für die Entfaltung. */
  jungBis: 23,
  /** Müdigkeit, mit der die Mitspielenden in die Saison gehen; mehr Müdigkeit heisst mehr Verletzungsrisiko. */
  muedigkeit: 12,
  /** Zusammenhalt: so viel wächst die Beziehung zwischen zwei Mitspielern desselben Klubs. */
  zusammenhalt: 3,
  /** Höchstens so viele Spiele zwischen zwei KI-Klubs je Saison. */
  kiJeSaison: 5,
} as const;
const F = FREUNDSCHAFTSSPIEL;

export function spieleDerSaison(gameState: GameState): KlubSpiel[] {
  return (gameState.seasonState.klubHandel?.spiele ?? []).filter((s) => s.seasonId === gameState.season.id);
}

export function spielVon(gameState: GameState, teamId: string): KlubSpiel | null {
  return spieleDerSaison(gameState).find((s) => s.a === teamId || s.b === teamId) ?? null;
}

/** Eintrittsgeld, das dieser Klub diese Saison schon bekommen hat (C). */
export function freundschaftsEinnahme(gameState: GameState, teamId: string): number {
  return spieleDerSaison(gameState).reduce((s, x) => s + (x.status === "gespielt" && (x.a === teamId || x.b === teamId) ? (x.einnahmeJeKlub ?? 0) : 0), 0);
}

/** 1, wenn ein junger Spieler diese Saison im Freundschaftsspiel stand, sonst 0. */
export function freundschaftsEinsatz(gameState: GameState, playerId: string): number {
  if (!spieleDerSaison(gameState).some((s) => s.status === "gespielt" && s.spielerIds?.includes(playerId))) return 0;
  return (alterVonSpieler(gameState, playerId) ?? 99) <= F.jungBis ? 1 : 0;
}

/** In den Preseason-Wochen. Ohne Kalender gibt es keine Woche, in der ausgetragen würde, also auch keine Spiele. */
export function istVorDerSaison(gameState: GameState): boolean {
  return kalenderFuer(gameState)?.aktuell.art === "preseason";
}

/** Die zweite Reihe eines Klubs. */
export function zweiteReihe(gameState: GameState, teamId: string, wert: (playerId: string) => number): string[] {
  const kader = gameState.rosters
    .filter((r) => r.teamId === teamId)
    .map((r) => r.playerId)
    .sort((a, b) => wert(b) - wert(a) || (a < b ? -1 : 1));
  return kader.slice(F.reiheVon - 1, F.reiheBis);
}

/** Warum diese beiden kein Freundschaftsspiel vereinbaren können; `null` = sie können. */
export function spielSperre(gameState: GameState, a: string, b: string): string | null {
  if (!klubAbmachungenAktivFuer(gameState)) return "In diesem Spielstand gibt es keine Freundschaftsspiele.";
  if (a === b) return "Gegen sich selbst spielt man nicht.";
  if (!istVorDerSaison(gameState)) return "Freundschaftsspiele gibt es nur vor der Saison.";
  if (klubWert(gameState, a, b) < F.befreundetAb || klubWert(gameState, b, a) < F.befreundetAb) return "Dafür müsst ihr befreundet sein.";
  if (spielVon(gameState, a)) return "Du hast dein Freundschaftsspiel für diese Saison schon.";
  if (spielVon(gameState, b)) return "Sie haben ihr Freundschaftsspiel schon.";
  return null;
}
