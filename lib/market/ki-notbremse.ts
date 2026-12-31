/**
 * NOTBREMSE FUER TEURE KI-KLUBS (31.12., Stempel `kiNotbremse`, Doku `docs/regeln/ki-notbremse.md`).
 *
 * Befund an fuenf Testsaisons: teure Klubs verlieren vor allem laufendes Geld (Apron), dazu Wert alter Spieler. Ein Klub, der teuer ist
 * (Gehalt ueber der Grenze des Geldplans oder mit erwarteter Apron-Abgabe), setzt darum frueher gegen:
 *   1. ALTE STARS: hoechstens einen ab `alterAb` unter den teuersten Gehaeltern auf die Liste, solange er noch etwas bringt.
 *   2. WINTER: steht er deutlich schlechter als sein Gehalt verspricht, gibt er bis zu `winterAbgaben` teure Spieler je Marktwert ab.
 * Junge bis `jungBis` bleiben. Nur Angebote auf die Liste; ob jemand kauft, entscheidet wie immer der Markt.
 */
import { estimateApronLevyAtSalary } from "@/lib/ai/ai-apron-cost-service";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState } from "@/lib/data/olyDataTypes";
import { gehaltUeberGrenze } from "@/lib/finance/klub-geldplan";
import { kiNotbremseFuer } from "@/lib/resolve/ki-notbremse";

/** `@stellschraube` */
export const KI_NOTBREMSE_WERTE = {
  alterAb: 33,
  /** Als teures Gehalt zaehlen die so vielen hoechsten im Kader. */
  alterGehaltsRang: 5,
  jungBis: 23,
  /** So viele Plaetze muss der Tabellenplatz hinter dem Gehaltsplatz der Liga liegen. */
  rueckstand: 4,
  winterAbgaben: 2,
  /** Winter: ab so vielen Spieltagen vor der Saisonmitte bis zum ersten Spieltag danach. */
  winterVorMitte: 3,
  /** Wie dringend der Klub abgibt (0 bis 1, wie die uebrigen Listengruende). */
  drang: 0.85,
} as const;

export type NotbremseSpieler = { activePlayerId: string; playerId: string; mw: number; gehalt: number; entwicklung: boolean; unverkaeuflich: boolean };

const gehaltsSumme = (gameState: GameState, teamId: string) =>
  gameState.rosters.reduce((summe, r) => (r.teamId === teamId ? summe + (r.salary ?? 0) : summe), 0);

/** Ist der Klub teuer, also ueber der Gehaltsgrenze oder mit Apron-Abgabe? */
export function klubIstTeuer(gameState: GameState, teamId: string): boolean {
  return estimateApronLevyAtSalary(gameState, gehaltsSumme(gameState, teamId), undefined, teamId) > 0 || gehaltUeberGrenze(gameState, teamId);
}

/** Liegt der Klub im Winter deutlich hinter dem Platz, den seine Gehaelter in der Liga erwarten lassen? */
export function winterLaeuftSchlecht(gameState: GameState, teamId: string): boolean {
  const tage = gameState.season.matchdayIds ?? [];
  const tag = tage.indexOf(gameState.matchdayState?.matchdayId ?? "") + 1;
  const mitte = Math.floor(tage.length / 2);
  if (tag <= 0 || mitte <= 0 || tag < mitte - KI_NOTBREMSE_WERTE.winterVorMitte || tag > mitte + 1) return false;
  const liga = gameState.seasonState.leagueByTeamId ?? {};
  const platz = gameState.seasonState.standings?.[teamId]?.rank;
  if (platz == null) return false;
  const eigene = gehaltsSumme(gameState, teamId);
  const gehaltsPlatz = 1 + gameState.teams.filter((t) => t.teamId !== teamId && (liga[t.teamId] ?? "liga1") === (liga[teamId] ?? "liga1") && gehaltsSumme(gameState, t.teamId) > eigene).length;
  return platz - gehaltsPlatz >= KI_NOTBREMSE_WERTE.rueckstand;
}

/** Wen dieser KI-Klub als Notbremse anbietet. `frei` = so viele darf der Kader bis zum Mindestkader abgeben. */
export function notbremseAbgaben(gameState: GameState, teamId: string, spieler: ReadonlyArray<NotbremseSpieler>, frei: number): Array<{ activePlayerId: string; playerId: string }> {
  if (kiNotbremseFuer(gameState, gameState.matchdayState?.matchdayId ?? null) !== "neu" || frei <= 0 || !klubIstTeuer(gameState, teamId)) return [];
  const alter = (s: NotbremseSpieler) => alterVonSpieler(gameState, s.playerId);
  const nachGehalt = [...spieler].sort((a, b) => b.gehalt - a.gehalt || a.activePlayerId.localeCompare(b.activePlayerId));
  const offen = (s: NotbremseSpieler) => !s.unverkaeuflich && !s.entwicklung;
  const wahl: NotbremseSpieler[] = [];

  const altStar = nachGehalt.slice(0, KI_NOTBREMSE_WERTE.alterGehaltsRang).find((s) => offen(s) && (alter(s) ?? 0) >= KI_NOTBREMSE_WERTE.alterAb);
  if (altStar) wahl.push(altStar);

  if (winterLaeuftSchlecht(gameState, teamId)) {
    const jeWert = (s: NotbremseSpieler) => s.gehalt / Math.max(1, s.mw);
    nachGehalt
      .slice(0, Math.ceil(nachGehalt.length / 2))
      .filter((s) => offen(s) && !wahl.includes(s) && !((alter(s) ?? 99) <= KI_NOTBREMSE_WERTE.jungBis))
      .sort((a, b) => jeWert(b) - jeWert(a) || a.activePlayerId.localeCompare(b.activePlayerId))
      .slice(0, KI_NOTBREMSE_WERTE.winterAbgaben)
      .forEach((s) => wahl.push(s));
  }
  return wahl.slice(0, frei).map((s) => ({ activePlayerId: s.activePlayerId, playerId: s.playerId }));
}
