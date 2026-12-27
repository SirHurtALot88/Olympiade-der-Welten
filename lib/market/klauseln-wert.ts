/**
 * WAS DEN VERKAEUFER EINE KLAUSEL WERT IST (S7, 21.12.; Doku `docs/regeln/verhandlung-klauseln.md`). Serverseitig (nutzt das verdeckte Potenzial ueber die Marktwert-Prognose).
 *
 *  - Weiterverkaufsanteil: Anteil x erwarteter Gewinn x Unsicherheit 0,6. Gewinn = erwarteter Marktwert in 2 Saisons (Alter, Potenzial) minus Kaufpreis, nie unter 0.
 *    Ein Talent (MW 20, in 2 Saisons etwa 36): 20 % x 16 x 0,6 = rund 1,9 C, also etwa 10 % Rabatt. Ein Veteran, dessen Wert faellt, bringt dem Verkaeufer nichts.
 *  - Einsatz-Bonus: Betrag x Wahrscheinlichkeit, den Meilenstein zu erreichen (0,2 bis 0,9, aus dem Kaderrang im neuen Kader) x Zeitwert 0,95.
 *    Mit Stempel `einsatzBoni` sinkt der Zeitwert mit der Schwelle (`zeitwertFuer`): 30 Einsaetze sind ihm strikt weniger wert als 5.
 *  - Bonus je Spieltag (nur `einsatzBoni`): Betrag x erwartete Zahlungen (Spielanteil x Spieltage zweier Saisons, hoechstens die Obergrenze), jede spaetere Zahlung etwas weniger wert.
 * Die Summe senkt den Preis, den der Verkaeufer verlangt (`richtpreisMitKlauseln`), hoechstens um `KLAUSELN.abschlagMax` des Richtpreises.
 */
import type { AngebotKlauseln, GameState } from "@/lib/data/olyDataTypes";
import { marktwertPrognoseFuer } from "@/lib/marktwert/marktwert-prognose";
import { getPlayerRosterStrength } from "@/lib/morale/player-morale-service";
import { resolveSeasonTotalMatchdays } from "@/lib/training/matchday-training-accumulator";
import { KLAUSELN, zeitwertFuer } from "@/lib/market/klauseln";
import { einsatzBoniAktivFuer } from "@/lib/resolve/einsatz-boni";
import { rueckkaufAnteil } from "@/lib/market/rueckkauf";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";

export type KlauselWerte = { weiterverkauf: number; bonus: number; spieltag: number; rueckkauf: number; summe: number };

const r2 = (wert: number) => Math.round(wert * 100) / 100;

/** Rang der Staerke des Spielers im Kader des Kaeufers (1 = staerkster) und Kadergroesse mit ihm. */
function rangImKader(gameState: GameState, playerId: string, kaeuferTeamId: string): { rang: number; kader: number } | null {
  const spieler = gameState.players.find((p) => p.id === playerId);
  if (!spieler) return null;
  const eigener = gameState.rosters.find((eintrag) => eintrag.playerId === playerId) ?? null;
  const staerke = getPlayerRosterStrength(spieler, eigener);
  let besser = 0;
  let kader = 1;
  for (const eintrag of gameState.rosters) {
    if (eintrag.teamId !== kaeuferTeamId || eintrag.playerId === playerId) continue;
    const andere = gameState.players.find((p) => p.id === eintrag.playerId);
    if (!andere) continue;
    kader += 1;
    if (getPlayerRosterStrength(andere, eintrag) > staerke) besser += 1;
  }
  return { rang: besser + 1, kader };
}

/** Anteil der Spieltage, an denen der Spieler im neuen Kader voraussichtlich spielt (0,2 bis 0,9, nach Kaderrang). */
function spielAnteilFuer(gameState: GameState, playerId: string, kaeuferTeamId: string): number {
  const lage = rangImKader(gameState, playerId, kaeuferTeamId);
  if (!lage) return KLAUSELN.pMin;
  const anteil = lage.kader > 1 ? (lage.rang - 1) / (lage.kader - 1) : 0;
  return KLAUSELN.pMax - (KLAUSELN.pMax - KLAUSELN.pMin) * anteil;
}

/** Wert eines Bonus je Spieltag fuer den Verkaeufer: die erwarteten Zahlungen, jede spaetere etwas weniger wert. */
export function spieltagBonusWert(gameState: GameState, playerId: string, kaeuferTeamId: string, bonus: { spieltage: number; betrag: number }): number {
  const erwartet = Math.min(bonus.spieltage, Math.round(spielAnteilFuer(gameState, playerId, kaeuferTeamId) * resolveSeasonTotalMatchdays(gameState) * 2));
  let wert = 0;
  for (let nr = 1; nr <= erwartet; nr += 1) wert += bonus.betrag * zeitwertFuer(nr);
  return r2(wert);
}

/** Wahrscheinlichkeit, dass der Spieler im neuen Kader `einsaetze` Einsaetze in der ersten Saison erreicht (0,2 bis 0,9, nach Kaderrang). */
export function bonusWahrscheinlichkeit(gameState: GameState, playerId: string, kaeuferTeamId: string, einsaetze: number): number {
  if (!rangImKader(gameState, playerId, kaeuferTeamId)) return KLAUSELN.pMin;
  const erwartet = spielAnteilFuer(gameState, playerId, kaeuferTeamId) * resolveSeasonTotalMatchdays(gameState) * 2;
  return Math.max(KLAUSELN.pMin, Math.min(KLAUSELN.pMax, erwartet / Math.max(1, einsaetze)));
}

/** Wie viel Luft nach oben er hat, 0 bis 1: erwarteter Marktwert in 2 Saisons gegen heute (+60 % und mehr = 1). */
export function rueckkaufPotenzialFuer(gameState: GameState, playerId: string): number {
  const spieler = gameState.players.find((p) => p.id === playerId);
  const heute = spieler ? marktwertFuer(gameState, spieler) : 0;
  if (!spieler || !(heute > 0)) return 0;
  return Math.max(0, Math.min(1, (marktwertPrognoseFuer(gameState as never, spieler, 2) / heute - 1) / 0.6));
}

/** Was die Klauseln dem Verkaeufer wert sind, in C (ohne Deckel). `betrag` = der gebotene Gesamtpreis (= spaeterer Kaufpreis und Basis des Gewinns). */
export function klauselnWertFuer(gameState: GameState, eingabe: { playerId: string; kaeuferTeamId: string; betrag: number; klauseln: AngebotKlauseln | null | undefined }): KlauselWerte {
  const { klauseln } = eingabe;
  const spieler = gameState.players.find((p) => p.id === eingabe.playerId);
  if (!klauseln || !spieler) return { weiterverkauf: 0, bonus: 0, spieltag: 0, rueckkauf: 0, summe: 0 };
  let weiterverkauf = 0;
  if ((klauseln.weiterverkaufProzent ?? 0) > 0) {
    const gewinn = Math.max(0, marktwertPrognoseFuer(gameState as never, spieler, 2) - eingabe.betrag);
    weiterverkauf = ((klauseln.weiterverkaufProzent ?? 0) / 100) * gewinn * KLAUSELN.unsicherheit;
  }
  let bonus = 0;
  const boniNeu = einsatzBoniAktivFuer(gameState);
  if (klauseln.einsatzBonus && klauseln.einsatzBonus.betrag > 0) {
    const zeitwert = boniNeu ? zeitwertFuer(klauseln.einsatzBonus.einsaetze) : KLAUSELN.bonusZeitwert;
    bonus = klauseln.einsatzBonus.betrag * bonusWahrscheinlichkeit(gameState, eingabe.playerId, eingabe.kaeuferTeamId, klauseln.einsatzBonus.einsaetze) * zeitwert;
  }
  const spieltag = boniNeu && klauseln.spieltagBonus && klauseln.spieltagBonus.betrag > 0 ? spieltagBonusWert(gameState, eingabe.playerId, eingabe.kaeuferTeamId, klauseln.spieltagBonus) : 0;
  const rueckkauf = klauseln.rueckkauf ? rueckkaufAnteil(rueckkaufPotenzialFuer(gameState, spieler.id), klauseln.rueckkauf) * eingabe.betrag : 0;
  return { weiterverkauf: r2(weiterverkauf), bonus: r2(bonus), spieltag, rueckkauf: r2(rueckkauf), summe: r2(weiterverkauf + bonus + spieltag + rueckkauf) };
}

/** Der Richtpreis, den der Verkaeufer mit den Klauseln noch verlangt: Preis minus Wert der Klauseln, nie mehr als `abschlagMax` darunter. */
export function richtpreisMitKlauseln(richtpreis: number, werte: KlauselWerte): number {
  const abschlag = Math.min(werte.summe, richtpreis * KLAUSELN.abschlagMax);
  return r2(Math.max(0, richtpreis - abschlag));
}
