/**
 * PRESSE P2 „Gerüchte“, KERN (Menschen-Teil "presse-geruechte"; docs/regeln/menschen.md). Zustand und Lesen, bewusst ohne
 * schwere Importe: der Käufer-Markt (`kaeufer-gebot.ts`) liest hier, wen die Liga gerade im Gespräch hat.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const PRESSE_GERUECHTE_TEIL = "presse-geruechte";

export const GERUECHTE = {
  /** Höchstens so viele neue Gerüchte je Spieltag über beide Ligen. */
  jeSpieltag: 1,
  /** Jedes dritte ist eine Ente. */
  entenAnteil: 3,
  /** So viele Spieltage nach der Ente kommt die Richtigstellung. */
  korrekturNach: 2,
  /** Derselbe Interessent frühestens wieder nach so vielen Spieltagen. */
  klubPause: 3,
  /** So lange schauen Klubs mit Bedarf eher hin (Spieltage nach dem Bericht). */
  blickDauer: 3,
  /** Vorrang beim Ordnen der Ziele, die sich für den Klub ohnehin lohnen. */
  blickFaktor: 1.15,
} as const;

/** `angebot` = liegt auf dem Tisch (wahr), `wunsch` = Klub will ihn (aufgebauscht), `lose` = Blick ohne Geld, `ente` = erfunden. */
export type GeruechtArt = "angebot" | "wunsch" | "lose" | "ente";

/** Die wahre Tatsache zum Spieler, die mitgedruckt wird. Bei `angebot` und `wunsch` darf sie fehlen. */
export type GeruechtKern = { k: "punkte" } | { k: "vertrag" } | { k: "bank"; e: number; nach: number };

export type PresseGeruecht = {
  id: string;
  seasonId: string;
  /** Spieltag, an dem es im Blatt steht (1-basiert). */
  spieltag: number;
  playerId: string;
  besitzerTeamId: string;
  zielTeamId: string;
  art: GeruechtArt;
  kern?: GeruechtKern;
  /** Spieltag der Richtigstellung (nur Enten). */
  korrigiert?: number;
};

export function presseGeruechte(gameState: GameState): PresseGeruecht[] {
  const saison = gameState.seasonState.seasonId;
  return (gameState.seasonState.presseGeruechte ?? []).filter((g) => g.seasonId === saison);
}

/** Wen die Liga gerade im Gespräch hat. Die KI weiß nicht, was Ente ist; der Preis bleibt gleich. */
export function geruechtSpieler(gameState: GameState): ReadonlySet<string> {
  if (!gameState.seasonState.presseGeruechte?.length || !menschenTeilAktiv(gameState, PRESSE_GERUECHTE_TEIL)) return new Set();
  const ids = gameState.season.matchdayIds ?? [];
  const jetzt = ids.indexOf(gameState.matchdayState?.matchdayId ?? "") + 1 || (gameState.season.currentMatchday ?? 1);
  return new Set(
    presseGeruechte(gameState)
      .filter((g) => g.korrigiert == null && jetzt - g.spieltag <= GERUECHTE.blickDauer)
      .map((g) => g.playerId),
  );
}
