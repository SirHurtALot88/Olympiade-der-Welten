/**
 * DAS VEREINBARTE SAISONZIEL (24.12., Regel `lib/resolve/vorstand-ein-ziel.ts`). Ohne Abhaengigkeiten zum Budget-Gespraech, damit `lib/board`
 * es lesen kann. Nur Vereinbarungen, die unter der Regel unterschrieben wurden (`ersetzt`), verschieben das Ziel.
 */
import type { AlleAufEineKarteRecord, GameState } from "@/lib/data/olyDataTypes";
import { lesVorstandGespraech } from "@/lib/finance/vorstand-gespraech-zustand";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";

/** Teams in der eigenen Liga: tiefer als der letzte Platz geht kein Ziel. */
export function ligaGroesseVon(gameState: GameState, teamId: string): number {
  if (!isLeagueSplitActive(gameState)) return gameState.teams.length;
  const liga = getLeagueOf(gameState, teamId);
  return gameState.teams.filter((t) => getLeagueOf(gameState, t.teamId) === liga).length || gameState.teams.length;
}

/** Hat ein Zieltausch im Gespraech das Rang-Ziel ersetzt, ist das (ohne spaeter Vereinbartes) das Ziel des Vorstands; sonst `null`. */
export function getauschtesRangZiel(gameState: GameState, teamId: string): number | null {
  const o = (gameState.seasonState?.teamSeasonObjectives ?? []).find(
    (x) => x.seasonId === gameState.season?.id && x.teamId === teamId && x.objectiveId === "expectation-rank",
  );
  return o?.lattenTausch ? o.lattenTausch.marke - (o.lattenTausch.verschiebung ?? 0) : null;
}

/** „Alles auf eine Karte“, das das Saisonziel ersetzt (Vereinbarung unter `vorstandEinZiel`), oder `null`. */
export function ersetzendeKarte(gameState: GameState, teamId: string): AlleAufEineKarteRecord | null {
  const z = gameState.seasonState?.vorstandBudget?.[teamId];
  const karte = z && z.seasonId === gameState.season?.id ? z.alleAufEineKarte : null;
  return karte?.ersetzt ? karte : null;
}

/** Um so viele Plaetze verschiebt das Vereinbarte das Rang-Ziel des Vorstands: positiv = leichter (groessere Rangzahl), negativ = hoeher. */
export function vereinbarteZielVerschiebung(gameState: GameState, teamId: string): number {
  const karte = ersetzendeKarte(gameState, teamId);
  if (karte) return karte.zielRang - (karte.basisRang ?? karte.zielRang);
  const z = gameState.seasonState?.vorstandBudget?.[teamId];
  const tief = z && z.seasonId === gameState.season?.id && !z.alleAufEineKarte && z.zielTief?.ersetzt ? (z.zielTief.plaetze ?? 2) : 0;
  const hoch = lesVorstandGespraech(gameState, teamId)
    .zusagen.filter((x) => x.art === "zielhoch" && x.ersetzt)
    .reduce((summe, x) => summe + (x.plaetze ?? 1), 0);
  return tief - hoch;
}
