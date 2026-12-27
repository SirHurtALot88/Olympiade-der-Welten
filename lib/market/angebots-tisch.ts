/**
 * VERHANDLUNGSTISCH FÜR ANGEBOTE (26.12., Stempel `angebotsTisch`, Doku `docs/regeln/angebots-tisch.md`). Nur reine Rechnungen und Typen, ohne schwere Abhängigkeiten:
 * der Tisch im Browser und der Server rechnen Preis, Wert und Zahlweise mit DENSELBEN Funktionen (gezeigt = gebucht). Gebucht wird in `angebots-tisch-zug.ts`.
 *
 * Chris 26.12.: fünf große Geduldspunkte, der Preis jeder Aktion steht VOR dem Klick, gefährdete Punkte sind schraffiert.
 */

import type { AngebotRueckkauf } from "@/lib/data/olyDataTypes";
import { rueckkaufAnteil } from "@/lib/market/rueckkauf";

export const TISCH = {
  punkte: 5,
  geduldJePunkt: 20,
  /** Abstand zum Angebot der Gegenseite bis hier kostet 1 Punkt, bis `preisMittel` 2, darüber 3; kein Nachgeben kostet 1 extra. */
  preisNah: 0.08,
  preisMittel: 0.2,
  /** Bis zu diesem Abstand gilt das Paket als ihr Angebot (kostet nichts, sie schlagen ein). */
  kostenlos: 0.005,
  /** Sind die Punkte weg, platzt es nur bei diesem Abstand; darunter kommt ihr letztes Angebot. */
  platztAb: 0.25,
  /** Höchstens so viel vom Marktwert zählt mein Tauschspieler (beim Verkauf: mindestens so viel kostet ihrer). */
  tauschFaktor: 0.95,
  /** So viel vom Marktwert zählt mein Spieler, wenn sie genug bessere haben. */
  tauschMindest: 0.5,
  /** So viele der Besten eines Klubs gibt er nicht im Tausch her. */
  unverkaeuflichBeste: 3,
  /** Anteil am Gehalt, den der abgebende Klub beim Zuschuss bis Saisonende trägt. */
  zuschussAnteil: 0.5,
  /** Einsätze, nach denen der Bonus fällig ist. */
  bonusEinsaetze: 10,
  /** Wie weit ein KI-Käufer je Runde an sein Limit geht. */
  verkaufStufen: [0.5, 0.8, 1],
} as const;

export type TischRichtung = "verkauf" | "kauf";

/** 0 = alles sofort, 1 = die Hälfte jetzt und eine Rate, 2 = ein Drittel jetzt und zwei Raten. */
export type TischRaten = 0 | 1 | 2;

export type TischTausch = { playerId: string; wert: number };

/** Was ich auf den Tisch lege. `abloese` ist das Bargeld (ohne Tauschspieler). */
export type TischPaket = {
  abloese: number;
  raten: TischRaten;
  weiterverkauf: number;
  bonus: number;
  zuschuss: boolean;
  tausch: TischTausch | null;
  /** Rückkaufrecht (Stempel `klauselRueckkauf`): beim Verkauf verlange ich es, beim Kauf gebe ich es. */
  rueckkauf?: AngebotRueckkauf | null;
};

export type TischWerte = {
  /** Sofortwert je 1 C Bargeld für die Gegenseite, je Zahlweise (0, 1, 2). */
  ratenFaktor: [number, number, number];
  /** Wert je Prozent Weiterverkaufsanteil und je 1 C Bonus. */
  wvJeProzent: number;
  bonusJeC: number;
  /** Mehr als so viel sind Klauseln zusammen nie wert. */
  klauselMax: number;
  /** Was der Gehaltszuschuss die Gegenseite kostet (nur beim Kauf, sonst 0). */
  zuschussWert: number;
  bonusMax: number;
  ratenErlaubt: boolean;
  klauselnErlaubt: boolean;
  /** Nur mit Rückkaufrecht: sein Potenzial (0 bis 1), daraus folgt, was das Recht wert ist. `null` = gibt es nicht. */
  rueckkaufPotenzial?: number | null;
};

const r2 = (wert: number) => Math.round(wert * 100) / 100;
const halbe = (wert: number) => Math.round(wert * 2) / 2;

/** Gesamtpreis, Sofortbetrag und Ratenzahl für den Spielstand. Der Tauschspieler zählt sofort, Raten gibt es nur auf das Bargeld. */
export function tischBetrag(paket: Pick<TischPaket, "abloese" | "raten" | "tausch">): { betrag: number; sofort: number; raten: number } {
  const wert = paket.tausch?.wert ?? 0;
  const betrag = r2(paket.abloese + wert);
  if (paket.raten === 0 || paket.abloese <= 0) return { betrag, sofort: betrag, raten: 0 };
  const jetzt = halbe(paket.abloese / (paket.raten + 1));
  return { betrag, sofort: r2(wert + jetzt), raten: paket.raten };
}

/** Was die Klauseln des Pakets der Gegenseite wert sind (gedeckelt wie beim Richtpreis). */
export function tischKlauselWert(paket: Pick<TischPaket, "weiterverkauf" | "bonus"> & Partial<Pick<TischPaket, "abloese" | "tausch" | "rueckkauf">>, werte: TischWerte): number {
  const rueckkauf = paket.rueckkauf && werte.rueckkaufPotenzial != null ? rueckkaufAnteil(werte.rueckkaufPotenzial, paket.rueckkauf) * Math.max(0, (paket.abloese ?? 0) + (paket.tausch?.wert ?? 0)) : 0;
  return r2(Math.min(werte.klauselMax, paket.weiterverkauf * werte.wvJeProzent + paket.bonus * werte.bonusJeC + rueckkauf));
}

/** Der Sofortwert des ganzen Pakets: beim Verkauf das, was sie mein Preis kostet; beim Kauf das, was ihnen mein Angebot bringt. */
export function tischPaketWert(paket: TischPaket, werte: TischWerte, richtung: TischRichtung): number {
  const faktor = paket.abloese > 0 ? werte.ratenFaktor[paket.raten] : 1;
  const zuschuss = richtung === "kauf" && paket.zuschuss ? werte.zuschussWert : 0;
  return r2(paket.abloese * faktor + (paket.tausch?.wert ?? 0) + tischKlauselWert(paket, werte) - zuschuss);
}

export type TischPreis = { preis: number; abstand: number; stur: boolean };

/** Was ein Angebot an Geduld kostet, wenn die Gegenseite Nein sagt. Vor dem Klick sichtbar, derselbe Preis wird gebucht. */
export function tischPreis(richtung: TischRichtung, meinWert: number, ihrWert: number, letzterWert: number | null): TischPreis {
  const basis = Math.max(ihrWert, 0.5);
  const abstand = richtung === "verkauf" ? (meinWert - ihrWert) / basis : (ihrWert - meinWert) / basis;
  if (abstand <= TISCH.kostenlos) return { preis: 0, abstand: Math.max(0, abstand), stur: false };
  const stur = letzterWert != null && (richtung === "verkauf" ? meinWert >= letzterWert - 0.05 : meinWert <= letzterWert + 0.05);
  const stufe = abstand <= TISCH.preisNah ? 1 : abstand <= TISCH.preisMittel ? 2 : 3;
  return { preis: stufe + (stur ? 1 : 0), abstand, stur };
}

/** Was bei einem Nein passiert: weiter, ihr letztes Angebot oder sie stehen auf. */
export function tischNeinFolge(punkte: number, preis: TischPreis): "weiter" | "letztes" | "geplatzt" {
  if (punkte - preis.preis > 0) return "weiter";
  return preis.abstand > TISCH.platztAb ? "geplatzt" : "letztes";
}

/** Die erste Nachfrage je Tisch ist frei, danach kostet jede 1 Punkt. */
export function tischFragePreis(fragen: number): number {
  return fragen === 0 ? 0 : 1;
}
