/**
 * Auslandspreis dynamisch (Stempel `auslandsPreis`, Chris 20.12.): kein pauschaler Aufschlag auf den Verkaufswert mehr. Die Obergrenze richtet sich nach der alten Bracket-Tabelle
 * (billige Spieler hoeherer Faktor als teure), eher darunter: ein 12-C-Spieler bringt hoechstens ~1,4 ×, ein 100-C-Spieler nicht 1,65 sondern hoechstens ~1,16 ×. Mehr als der Grundanteil kommt nur, wenn der Spieler
 * eine Luecke im Top-6 des Kaeufers fast perfekt fuellt. Reine Rechnung, gezeigt = gebucht (Angebot, Anzeige und KI lesen dieselbe Funktion).
 */
import { getBracketRange } from "@/lib/market/verkaufsfaktor-kern";
import { getTransfermarktBracket } from "@/lib/market/transfermarkt-fit";
import { summeBesteSechs } from "./schatten-kern";
import {
  AUSLAND_ANTEIL_GRUND,
  AUSLAND_KI_ANNAHME_ANTEIL,
  AUSLAND_LUECKE_BIS,
  AUSLAND_LUECKE_VON,
  AUSLAND_SPANNE_ANTEIL_AN_BRACKET,
} from "./schatten-parameter";
import type { KontinentId } from "./schatten-typen";

/** Groesster denkbarer Aufschlag (Anteil des MW) bei diesem Marktwert: Aufschlag des Bracket-Hoechstfaktors (billig 0,5 … teuer 0,2) mal 0,8. */
export function auslandsSpanne(mw: number): number {
  const hoechst = getBracketRange(getTransfermarktBracket(mw)).maxFactor;
  return (hoechst - 1) * AUSLAND_SPANNE_ANTEIL_AN_BRACKET;
}

/**
 * Wie sehr der Spieler die Top-6 des Kaeufers wirklich verstaerkt: Anteil seines MW, der in die Summe der besten sechs geht (0..1).
 * Hat der Klub weniger als sechs Spieler (oder sind die schwaechsten Plaetze weit darunter), ist es fast 1: eine echte Luecke.
 * `kaderMw` ist der Kader des Klubs nach dem Abgang des Spielers, der fuer den Neuen geht.
 */
export function lueckenNutzen(kaderMw: number[], mwNeu: number): number {
  if (!(mwNeu > 0)) return 0;
  const gewinn = summeBesteSechs([...kaderMw, mwNeu]) - summeBesteSechs(kaderMw);
  return Math.min(1, Math.max(0, gewinn / mwNeu));
}

function glatt(x: number, von: number, bis: number): number {
  const t = Math.min(1, Math.max(0, (x - von) / (bis - von)));
  return t * t * (3 - 2 * t);
}

/** Anteil an der Spanne: Grundanteil des Kontinents, bei einer fast perfekten Luecke bis 1. */
export function auslandsAnteil(kontinent: KontinentId, nutzen: number): number {
  const grund = AUSLAND_ANTEIL_GRUND[kontinent];
  return grund + (1 - grund) * glatt(nutzen, AUSLAND_LUECKE_VON, AUSLAND_LUECKE_BIS);
}

/** Der Preis in C (ungerundet). */
export function auslandsPreisFuerSpieler(mw: number, kontinent: KontinentId, nutzen: number): number {
  return mw * (1 + auslandsSpanne(mw) * auslandsAnteil(kontinent, nutzen));
}

/** Ab diesem Preis nimmt die KI ein Angebot an (statt fest 1,4 × MW). */
export function auslandsKiAnnahmeSchwelle(mw: number): number {
  return mw * (1 + AUSLAND_KI_ANNAHME_ANTEIL * auslandsSpanne(mw));
}
