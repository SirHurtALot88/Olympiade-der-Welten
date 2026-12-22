/**
 * KI-NACHWUCHS (22.12., Stempel `kiNachwuchs`, Doku `docs/regeln/ki-nachwuchs.md`): wie viele junge Spieler ein KI-Klub halten will, und welche er gerade als Nachwuchs haelt.
 *
 * WIE VIELE: nach der Nachwuchs-Ausrichtung des Klubs (`getTeamDevelopmentTendency`). Jeder der zwei Plaetze wird mit Wahrscheinlichkeit 0,3 + 0,7 x Neigung gewollt, ueber einen festen Hash je
 * Klub (die Haltung eines Klubs springt nicht je Saison). Kaderziel = `playerOpt` + gewollte Talente + Neigung x (Normalmaximum - `playerOpt`), hoechstens Normalmaximum + Entwicklungsplaetze.
 * So fuellen Ausbildungsklubs die Plaetze ueber 16, Klubs, die sofort gewinnen wollen, seltener. Kein Zwang: ohne Geld oder ohne passenden Spieler bleibt der Platz leer.
 * Mit `kiGeldNutzen` (Geld soll in den Kader, `playerOpt` ist dort 16) ist die Lust hoeher (0,6 + 0,4 x Neigung), und Talente fuellen schon ab 14 Spielern die Breite auf.
 *
 * WER IST NACHWUCHS: die jungen (bis 23) mit dem niedrigsten Marktwert, so viele wie der Kader ueber der Einstiegsgroesse (`abKader`) bis zum Kaderziel liegt. Abgeleitet, nie gespeichert. Sie sind fuer die KI nicht
 * "ueberzaehlig". Mit 24 faellt der Schutz weg: wer dann zu den Schwaecheren zaehlt, geht den normalen Weg (Transferliste, Vermittler, Vertragsende), wer sich entwickelt hat, bleibt.
 * Rein, ohne node:-Importe.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { darfAufEntwicklungsplatz, entwicklungsKaderVon, entwicklungsplaetzeAnzahl } from "@/lib/foundation/entwicklungsplaetze-kader";
import { zusagenReserviert } from "@/lib/market/kauf-zusage";
import { resolvePlannerRosterTargets } from "@/lib/foundation/roster-limits";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { istKiGeldKlub } from "@/lib/ai/ki-geld-ziel";
import { KI_KADER_ZIEL_UNTEN } from "@/lib/resolve/kader-regel";
import { getTeamDevelopmentTendency } from "@/lib/foundation/team-development-tendency";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { kiNachwuchsAktivFuer } from "@/lib/resolve/ki-nachwuchs";

export const KI_NACHWUCHS = {
  /** Grundlust je Platz, auch bei einem Klub ohne Ausbildungsidee. */
  lustGrund: 0.3,
  /** Anteil der Lust, der an der Neigung haengt. */
  lustNeigung: 0.7,
  /** Dasselbe fuer Klubs, die ihr Geld ausgeben sollen (Stempel `kiGeldNutzen`). */
  lustGrundGeld: 0.6,
  lustNeigungGeld: 0.4,
} as const;

export type NachwuchsWunsch = {
  /** Gewollte Talente (0 bis Zahl der Entwicklungsplaetze). */
  plaetze: number;
  /** Kadergroesse, die der Klub mit Talenten anstrebt. */
  zielKader: number;
  /** Ab so vielen Spielern holt der Klub Talente (`playerOpt`, mit `kiGeldNutzen` schon ab 14). */
  abKader: number;
  neigung: number;
};

function hash01(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

/** Entwicklungsneigung 0 bis 1 (0 bei fehlenden Daten). */
function neigungVon(gameState: GameState, teamId: string): number {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return 0;
  try {
    return getTeamDevelopmentTendency({
      team,
      identity: gameState.teamIdentities.find((i) => i.teamId === teamId),
      profile: getTeamStrategyProfile(gameState, teamId),
      gmArchetype: getTeamGeneralManager(gameState, teamId)?.profile.archetype ?? null,
    }).score;
  } catch {
    return 0;
  }
}

/** Steuert die KI den Markt dieses Teams? Menschen-Teams fasst die Regel nie an. */
export function istNachwuchsKiTeam(gameState: GameState, teamId: string): boolean {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return false;
  return (getTeamControlSettings(gameState, teamId)?.controlMode ?? (team.humanControlled ? "manual" : "ai")) === "ai";
}

/** Nachwuchs-Wunsch eines Klubs; `null` ohne Regel, ohne Entwicklungsplaetze oder fuer Menschen-Teams. */
export function nachwuchsWunschVon(gameState: GameState, teamId: string, matchdayId?: string | null): NachwuchsWunsch | null {
  const plaetzeRegel = entwicklungsplaetzeAnzahl(gameState);
  if (plaetzeRegel <= 0 || !kiNachwuchsAktivFuer(gameState, matchdayId) || !istNachwuchsKiTeam(gameState, teamId)) return null;
  const neigung = Math.max(0, Math.min(1, neigungVon(gameState, teamId)));
  const geld = istKiGeldKlub(gameState, teamId);
  const lust = geld ? KI_NACHWUCHS.lustGrundGeld + KI_NACHWUCHS.lustNeigungGeld * neigung : KI_NACHWUCHS.lustGrund + KI_NACHWUCHS.lustNeigung * neigung;
  let plaetze = 0;
  for (let i = 0; i < plaetzeRegel; i += 1) if (hash01(`nachwuchs|${i}|${teamId}`) < lust) plaetze += 1;
  const normalMax = entwicklungsKaderVon(gameState, teamId).normalMax;
  const playerOpt = resolvePlannerRosterTargets(gameState, teamId).playerOpt;
  const zielKader = plaetze === 0 ? playerOpt : Math.min(normalMax + plaetzeRegel, playerOpt + plaetze + Math.round(neigung * Math.max(0, normalMax - playerOpt)));
  return { plaetze, zielKader, abKader: geld ? Math.min(playerOpt, KI_KADER_ZIEL_UNTEN) : playerOpt, neigung };
}

/**
 * Spieler, die fuer die KI nicht "ueberzaehlig" sind: die auf Entwicklungsplaetzen (wie bisher) und, mit Regel, die Nachwuchsspieler eines KI-Klubs.
 */
export function nachwuchsSchutzIds(gameState: GameState, teamId: string): Set<string> {
  const geschuetzt = new Set(entwicklungsKaderVon(gameState, teamId).belegtIds);
  for (const playerId of nachwuchsTalentIds(gameState, teamId)) geschuetzt.add(playerId);
  return geschuetzt;
}

/** Die Nachwuchsspieler eines KI-Klubs (leer ohne Regel und fuer Menschen-Teams). */
export function nachwuchsTalentIds(gameState: GameState, teamId: string): Set<string> {
  const wunsch = nachwuchsWunschVon(gameState, teamId);
  if (!wunsch) return new Set();
  const kader = entwicklungsKaderVon(gameState, teamId);
  return new Set(kader.jungeIds.slice(0, Math.max(0, Math.min(kader.groesse, wunsch.zielKader) - wunsch.abKader)));
}

/** Braucht der Klub noch ein Talent? Hauptkader voll genug (`abKader`), Kaderziel nicht erreicht. */
export function klubSuchtNachwuchs(gameState: GameState, teamId: string): boolean {
  const wunsch = nachwuchsWunschVon(gameState, teamId);
  if (!wunsch || wunsch.plaetze <= 0) return false;
  const groesse = entwicklungsKaderVon(gameState, teamId).groesse + zusagenReserviert(gameState, teamId).kader;
  return groesse >= wunsch.abKader && groesse < wunsch.zielKader;
}

/**
 * Darf ein Klub mit vollem Normalkader trotzdem um diesen Spieler anfragen? Nur wenn er Nachwuchs sucht und der Spieler jung genug fuer einen freien Entwicklungsplatz ist.
 */
export function nachwuchsDarfAnfragen(gameState: GameState, teamId: string, playerId: string): boolean {
  return klubSuchtNachwuchs(gameState, teamId) && darfAufEntwicklungsplatz(gameState, teamId, playerId);
}
