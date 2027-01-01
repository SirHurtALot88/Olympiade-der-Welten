/**
 * GEHALTSFALLE (01.01., Stempel `gehaltsFalle`, Doku `docs/regeln/gehalts-falle.md`): ein KI-Klub, dessen Gehälter über den festen Einnahmen
 * liegen („klamm“), hält keine überteuerten Verträge mehr. Rein (nur lesen und rechnen), nur KI-geführte Klubs.
 */
import { kiGeldOffensiv } from "@/lib/ai/ki-geld-ziel";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { festeEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { steuertKiTeam } from "@/lib/market/transferliste";
import { gehaltsFalleFuer } from "@/lib/resolve/gehalts-falle";

export const GEHALTS_FALLE_WERTE = {
  /** Gehalt je Marktwert ab diesem Vielfachen des Liga-Üblichen gilt als überteuert ... */
  faktor: 1.35,
  /** ... bei offensiven Managern dürfen die besten `starRang` (kurzfristige Ziele, auch Veteranen) mehr kosten. */
  faktorStar: 1.8,
  starRang: 3,
  /** Unter diesem Mehrbetrag (C je Saison) lohnt kein Eingreifen. */
  minUeberschuss: 0.8,
  /** So viele überteuerte Verträge bietet ein klammer Klub gleichzeitig an. */
  listeMax: 2,
} as const;
const W = GEHALTS_FALLE_WERTE;

export const gehaltsFalleAktivFuer = (gameState: GameState): boolean => gehaltsFalleFuer(gameState) === "neu";

const ueblichCache = new WeakMap<GameState["rosters"], number>();

/** Übliches Gehalt je Marktwert: Median über alle Kader. */
export function ueblichesGehaltJeMarktwert(gameState: GameState): number {
  let wert = ueblichCache.get(gameState.rosters);
  if (wert == null) {
    const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
    const quoten = gameState.rosters
      .map((r) => {
        const mw = marktwertFuer(gameState, spieler.get(r.playerId));
        return mw > 0 ? (r.salary ?? 0) / mw : 0;
      })
      .filter((q) => q > 0)
      .sort((a, b) => a - b);
    wert = quoten[Math.floor(quoten.length / 2)] ?? 0;
    ueblichCache.set(gameState.rosters, wert);
  }
  return wert;
}

/** KI-Klub, dessen Gehaltssumme über seinen festen Einnahmen liegt. Ohne Regel immer `false`. */
export function istKlamm(gameState: GameState, teamId: string): boolean {
  if (!gehaltsFalleAktivFuer(gameState) || !steuertKiTeam(gameState, teamId)) return false;
  const fest = festeEinnahmenFuer(gameState, teamId);
  const gehaelter = gameState.rosters.reduce((summe, r) => (r.teamId === teamId ? summe + (r.salary ?? 0) : summe), 0);
  return fest > 0 && gehaelter > fest;
}

/** Marktwert, ab dem ein Spieler bei diesem Klub zu den besten `starRang` zählt. */
function starSchwelle(gameState: GameState, teamId: string): number {
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const werte = gameState.rosters
    .filter((r) => r.teamId === teamId)
    .map((r) => marktwertFuer(gameState, spieler.get(r.playerId)))
    .sort((a, b) => b - a);
  return werte[W.starRang - 1] ?? 0;
}

/** Ist dieses Gehalt bei diesem Marktwert für DIESEN Klub zu teuer? Taktik zählt, das Alter nicht. */
export function gehaltZuTeuer(gameState: GameState, teamId: string, gehalt: number, marktwert: number): boolean {
  const ueblich = ueblichesGehaltJeMarktwert(gameState);
  if (!(ueblich > 0) || !(marktwert > 0)) return false;
  const faktor = kiGeldOffensiv(gameState, teamId) && marktwert >= starSchwelle(gameState, teamId) ? W.faktorStar : W.faktor;
  return gehalt > ueblich * marktwert * faktor && gehalt - ueblich * marktwert >= W.minUeberschuss;
}

/** Die überteuerten Verträge eines klammen Klubs, der größte Mehrbetrag zuerst. Leer, wenn der Klub nicht klamm ist. */
export function ueberteuerteVertraege(gameState: GameState, teamId: string): RosterEntry[] {
  if (!istKlamm(gameState, teamId)) return [];
  const ueblich = ueblichesGehaltJeMarktwert(gameState);
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const mehr = (r: RosterEntry) => (r.salary ?? 0) - ueblich * marktwertFuer(gameState, spieler.get(r.playerId));
  return gameState.rosters
    .filter((r) => r.teamId === teamId && gehaltZuTeuer(gameState, teamId, r.salary ?? 0, marktwertFuer(gameState, spieler.get(r.playerId))))
    .sort((a, b) => mehr(b) - mehr(a) || (a.playerId < b.playerId ? -1 : 1));
}
