/**
 * DER SAISONKALENDER IN WOCHEN (26.12., Gesamtkonzept Etappe 1, Paket P2). Rein, ohne Bildschirm.
 *
 * Aufbau einer Saison: 3 Wochen Preseason, die erste Hälfte der Spieltage, 3 Wochen Winterpause, die zweite Hälfte,
 * 3 Wochen Postseason. Bei 20 Spieltagen sind das 29 Wochen; die Zahl folgt immer der Länge von `season.matchdayIds`.
 *
 * WO STEHT DIE SAISON? Spieltag-Wochen ergeben sich allein aus dem Spielstand (aktueller Spieltag, gebuchte Ergebnisse,
 * Phase), damit kein Rechenweg (Quick-Sim, Server, Skripte) den Kalender nachpflegen muss. Gemerkt wird nur, welche Wochen
 * OHNE Spiel abgeschlossen sind (`seasonState.kalender`); weiter geht es dort allein über `schliesseKalenderWocheAb`.
 * Ein gespielter Spieltag beendet die Pause davor in jedem Fall.
 *
 * Ob ein Spielstand überhaupt einen Kalender hat, sagt allein der Stempel `saisonKalender` (nur neue Spiele,
 * `lib/resolve/saison-kalender.ts`). Ohne ihn ist `kalenderFuer` `null` und alles bleibt wie bisher.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { saisonKalenderFuer } from "@/lib/resolve/saison-kalender";
import { istPlayoffSpieltagId } from "@/lib/season/playoff-spielstand";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

export const WOCHEN_JE_PAUSE = 3;

export type KalenderWocheArt = "preseason" | "spieltag" | "winterpause" | "postseason";

export type KalenderWoche = {
  /** Laufende Nummer in der Saison, ab 1. */
  nr: number;
  art: KalenderWocheArt;
  /** Stelle im Block, ab 1 (Preseason Woche 2, Winterpause Woche 3 …); bei Spieltagen die Nummer des Spieltags. */
  imBlock: number;
  /** Nur bei `art: "spieltag"`. */
  spieltag: number | null;
  matchdayId: string | null;
};

export type Saisonkalender = {
  seasonId: string;
  wochen: KalenderWoche[];
  aktuell: KalenderWoche;
  naechsteWoche: KalenderWoche | null;
  /** Die nächste Woche ohne Spiel NACH der aktuellen (gemeinsamer Halt); `null` in der letzten Woche. */
  naechsterHalt: KalenderWoche | null;
  /** Auch die letzte Postseason-Woche ist abgeschlossen; es fehlt nur noch die neue Saison. */
  abgeschlossen: boolean;
};

/** Eine Woche ohne Spiel: hier halten alle, bis jeder fertig ist. */
export function istHaltWoche(woche: Pick<KalenderWoche, "art">): boolean {
  return woche.art !== "spieltag";
}

/** Die Spieltage des Spielplans, ohne die Playoff-Spieltage, die nur in Kopien des Spielstands stehen. */
function spielplanIds(gameState: GameState): string[] {
  return (gameState.season.matchdayIds ?? []).filter((id) => !istPlayoffSpieltagId(id));
}

/**
 * Alle Wochen einer Saison mit diesen Spieltagen. Die Winterpause liegt nach derselben Hälfte wie das Fenster zur
 * Saisonmitte; bei weniger als vier Spieltagen gibt es keine.
 */
export function baueKalenderWochen(matchdayIds: readonly string[]): KalenderWoche[] {
  const haelfte = mittelSpieltagNummer({ season: { matchdayIds: [...matchdayIds] } as GameState["season"] });
  const wochen: KalenderWoche[] = [];
  const pause = (art: Exclude<KalenderWocheArt, "spieltag">) => {
    for (let i = 1; i <= WOCHEN_JE_PAUSE; i += 1) wochen.push({ nr: wochen.length + 1, art, imBlock: i, spieltag: null, matchdayId: null });
  };
  pause("preseason");
  matchdayIds.forEach((matchdayId, index) => {
    wochen.push({ nr: wochen.length + 1, art: "spieltag", imBlock: index + 1, spieltag: index + 1, matchdayId });
    if (haelfte != null && index + 1 === haelfte) pause("winterpause");
  });
  pause("postseason");
  return wochen;
}

/** Die erste noch offene Woche eines Pausenblocks; `null`, wenn er abgeschlossen ist. */
function offeneWoche(wochen: KalenderWoche[], art: KalenderWocheArt, erledigtBis: number): KalenderWoche | null {
  return wochen.find((woche) => woche.art === art && woche.nr > erledigtBis) ?? null;
}

function aktuelleWoche(gameState: GameState, wochen: KalenderWoche[], ids: string[], erledigtBis: number): KalenderWoche {
  const letzte = wochen[wochen.length - 1]!;
  const spieltagWoche = (nummer: number) => wochen.find((woche) => woche.spieltag === nummer)!;

  const phase = gameState.gamePhase ?? "season_active";
  if (isSeasonEndPhase(phase) || istPlayoffSpieltagId(gameState.matchdayState.matchdayId) || ids.length === 0) {
    return offeneWoche(wochen, "postseason", erledigtBis) ?? letzte;
  }

  const gewertet = new Set(
    (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).map((r) => r.matchdayId),
  );
  const nummer = Math.min(Math.max(gameState.season.currentMatchday ?? 1, 1), ids.length);
  const offen = gameState.matchdayState.status !== "resolved";

  if (nummer === 1 && offen && !ids.some((id) => gewertet.has(id))) {
    return offeneWoche(wochen, "preseason", erledigtBis) ?? spieltagWoche(1);
  }
  const haelfte = mittelSpieltagNummer({ season: { matchdayIds: ids } as GameState["season"] });
  if (haelfte != null && nummer === haelfte + 1 && offen && !ids.slice(haelfte).some((id) => gewertet.has(id))) {
    return offeneWoche(wochen, "winterpause", erledigtBis) ?? spieltagWoche(nummer);
  }
  return spieltagWoche(nummer);
}

/** Der Kalender des Spielstands, oder `null`, wenn er keinen hat (alter Spielstand oder Rückweg). */
export function kalenderFuer(gameState: GameState): Saisonkalender | null {
  if (!gameState?.seasonState || saisonKalenderFuer(gameState, gameState.matchdayState?.matchdayId) !== "neu") return null;
  const seasonId = gameState.season.id;
  const ids = spielplanIds(gameState);
  const wochen = baueKalenderWochen(ids);
  const gemerkt = gameState.seasonState.kalender;
  const erledigtBis = gemerkt && gemerkt.seasonId === seasonId ? gemerkt.erledigtBis : 0;
  const aktuell = aktuelleWoche(gameState, wochen, ids, erledigtBis);
  const danach = wochen.slice(aktuell.nr);
  return {
    seasonId,
    wochen,
    aktuell,
    naechsteWoche: danach[0] ?? null,
    naechsterHalt: danach.find(istHaltWoche) ?? null,
    abgeschlossen: aktuell.nr === wochen.length && erledigtBis >= wochen.length,
  };
}

/** Alle Wochen der Saison sind zu, jeder Mensch hat „Fertig“ gemeldet: jetzt fehlt nur noch „Neue Saison beginnen“. */
export function neueSaisonFrei(gameState: GameState): boolean {
  return isSeasonEndPhase(gameState.gamePhase) && kalenderFuer(gameState)?.abgeschlossen === true;
}

/**
 * Schließt die Woche ohne Spiel `wocheNr` ab. Wirkt nur, wenn genau sie gerade dran ist: ein zweiter Klick oder der
 * Klick des Mitspielers auf dieselbe Woche überspringt nichts. Sonst (auch bei Spieltag-Wochen und ohne Kalender)
 * kommt derselbe Spielstand zurück. Wer wann fertig ist, entscheidet der Aufrufer (gemeinsame Halte, P3).
 */
export function schliesseKalenderWocheAb(gameState: GameState, wocheNr: number): GameState {
  const kalender = kalenderFuer(gameState);
  if (!kalender || kalender.abgeschlossen || kalender.aktuell.nr !== wocheNr || !istHaltWoche(kalender.aktuell)) return gameState;
  return {
    ...gameState,
    seasonState: { ...gameState.seasonState, kalender: { seasonId: kalender.seasonId, erledigtBis: wocheNr } },
  };
}
