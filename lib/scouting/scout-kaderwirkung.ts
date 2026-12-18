/**
 * SCOUTING-AUFTRÄGE: WIRKUNG EINES FUNDS AUF DEINEN KADER JE DISZIPLIN (18.12.).
 *
 * Chris, 18.12.: „ich hätte halt gerne wieder die einzelnen Disziplinen, wie da, wo ich den Spieler kaufe … Natürlich auch nicht aufgedeckt,
 * sondern wieder: wenn der in mein Team käme, wäre er Platz 3 im Battlefield und könnte mein Team in der Liga von Platz 8 auf Platz 6 anheben.“
 *
 * Reine Anzeige. EINE Rechnung mit dem Transfermarkt: Ligarang vor und nach dem Zugang kommt aus `transfermarkt-kaderstaerke.ts`
 * (Stärke = Ø der besten sechs, verletzte zählen nicht, Rang gegen die Teams der eigenen Liga). NEBEL: der Kandidat geht mit dem Bereich
 * in die Rechnung, den der Scout JETZT sieht (`sichtbarerBereich`: 10er unbekannt, 5er beobachtet, genau ab Stufe 5); daraus entstehen
 * ein bester und ein schlechtester Rang, nie „~Zahl“ um den wahren Wert. MEHRSPIELER: alles für das übergebene Team.
 */
import { isPlayerAvailabilityInjured } from "@/lib/fatigue/fatigue-injury-service";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import {
  baueLigaStaerken,
  bereiteTeamVor,
  wirkungMitKandidat,
  type RangWirkung,
  type StaerkeSpieler,
  type TeamVorbereitung,
} from "@/lib/market/transfermarkt-kaderstaerke";
import { getLeagueOf, getLeagueTeamIds } from "@/lib/season/league-split";
import { sichtbarerBereich } from "@/lib/scouting/scout-auftraege";

export type ScoutKaderKontext = {
  teamId: string;
  disziplinIds: string[];
  namen: Record<string, string>;
  vorbereitung: TeamVorbereitung;
  /** Eignungswerte deines Kaders je Disziplin (verletzte zählen nicht), absteigend. */
  eigene: Record<string, number[]>;
  kaderGroesse: number;
};

/** Die Kaderrechnung des Teams einmal vorbereiten (teuer, je Team und Spielstand; die Seite hält sie in einem `useMemo`). */
export function baueScoutKaderKontext(gameState: GameState, teamId: string): ScoutKaderKontext {
  const disziplinIds = gameState.disciplines.map((d) => d.id);
  const namen: Record<string, string> = {};
  for (const d of gameState.disciplines) namen[d.id] = d.name;
  const tier = getLeagueOf(gameState, teamId);
  const ligaTeams = new Set(tier ? getLeagueTeamIds(gameState, tier) : gameState.teams.map((t) => t.teamId));
  ligaTeams.add(teamId);
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const staerkeSpieler: StaerkeSpieler[] = [];
  for (const eintrag of gameState.rosters ?? []) {
    if (!ligaTeams.has(eintrag.teamId)) continue;
    const spieler = spielerVon.get(eintrag.playerId);
    if (spieler) staerkeSpieler.push({ playerId: eintrag.playerId, teamId: eintrag.teamId, ratings: spieler.disciplineRatings });
  }
  const verletzt = new Set((gameState.seasonState.playerAvailabilityState ?? []).filter((e) => isPlayerAvailabilityInjured(e)).map((e) => e.playerId));
  const staerken = baueLigaStaerken({ spieler: staerkeSpieler, teamIds: [...ligaTeams], disziplinIds, ausgeschlossen: verletzt });
  const vorbereitung = bereiteTeamVor({ spieler: staerkeSpieler, staerken, teamId, disziplinIds, ausgeschlossen: verletzt });
  const eigene: Record<string, number[]> = {};
  for (const id of disziplinIds) eigene[id] = [...(vorbereitung.werte[id] ?? [])];
  const kaderGroesse = staerkeSpieler.filter((s) => s.teamId === teamId).length;
  return { teamId, disziplinIds, namen, vorbereitung, eigene, kaderGroesse };
}

export type ScoutKaderWirkungZeile = {
  disziplinId: string;
  name: string;
  /** Bester und schlechtester Platz, den der Fund in deinem Kader dieser Disziplin hätte (1 = bester); gleich, wenn der Wert genau bekannt ist. */
  kaderBest: number;
  kaderSchlecht: number;
  /** Platz zählt zur Kaderstärke (unter den besten sechs). */
  zaehlt: boolean;
  /** Ligarang deines Teams in dieser Disziplin vor und nach dem Zugang (bester und schlechtester Fall). */
  liga: RangWirkung;
  /** Um wie viele Ränge das Team im besten Fall steigt (0 = nichts). */
  gewinn: number;
  /** Der Wert des Funds in dieser Disziplin ist nur ein Bereich. */
  bereich: { von: number; bis: number; exakt: boolean };
};

/**
 * Wirkung des Funds in allen Disziplinen. `wissensStufe` 0 bis 5 bestimmt die Breite des Bereichs; `eigen` (er steht schon in deinem Kader) und
 * `nebelAus` zeigen genau. Der Fund wird als ZUGANG gerechnet, auch wenn er schon in deinem Kader steht (dann bleibt der Rang gleich).
 */
export function scoutKaderWirkung(kontext: ScoutKaderKontext, player: Player, wissensStufe: number, nebelAus: boolean, eigen = false): ScoutKaderWirkungZeile[] {
  const zeilen: ScoutKaderWirkungZeile[] = [];
  for (const id of kontext.disziplinIds) {
    const roh = player.disciplineRatings?.[id];
    if (typeof roh !== "number" || !Number.isFinite(roh)) continue;
    const bereich = sichtbarerBereich(roh, eigen ? 5 : wissensStufe, nebelAus);
    const liga = eigen
      ? wirkungMitKandidat(kontext.vorbereitung, id, null)
      : wirkungMitKandidat(kontext.vorbereitung, id, { von: bereich.von, mitte: (bereich.von + bereich.bis) / 2, bis: bereich.bis });
    const werte = kontext.eigene[id] ?? [];
    const kaderBest = 1 + werte.filter((w) => w > bereich.bis).length;
    const kaderSchlecht = 1 + werte.filter((w) => w > bereich.von).length;
    zeilen.push({
      disziplinId: id,
      name: kontext.namen[id] ?? id,
      kaderBest,
      kaderSchlecht,
      zaehlt: kaderBest <= 6,
      liga,
      gewinn: Math.max(0, liga.vorher - liga.nachherBest),
      bereich: { von: bereich.von, bis: bereich.bis, exakt: bereich.exakt },
    });
  }
  return zeilen;
}
