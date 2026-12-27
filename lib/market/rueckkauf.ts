/**
 * RUECKKAUFRECHT (KM7, Stempel `klauselRueckkauf`, Doku `docs/regeln/klausel-rueckkauf.md`). Rein und ohne schwere Abhaengigkeiten: Tisch im Browser und Server rechnen damit dasselbe.
 *
 * Keine Geldmaschine: zurueck gibt es ihn nur fuer mindestens 125 % des Verkaufspreises, und dafuer gibt es beim Verkauf hoechstens 12 % weniger. Alle Zahlen sind Startwerte, ungemessen.
 */
import type { AngebotKlauseln, AngebotRueckkauf } from "@/lib/data/olyDataTypes";

export const RUECKKAUF = {
  faktorMin: 1.25,
  faktorMax: 1.75,
  faktorSchritt: 0.05,
  /** So viel vom Preis ist das Recht wert (bei 125 % und zwei Sommern), je nach Potenzial. */
  anteilMin: 0.05,
  anteilMax: 0.12,
  /** Nur ein Sommer ist weniger wert. */
  einSommer: 0.75,
  /** Ab so viel Potenzial (0 bis 1) und bis zu diesem Alter gilt er als Talent, fuer das die KI selbst ein Rueckkaufrecht verlangt. */
  talentPotenzial: 0.3,
  talentAlter: 23,
  /** Das verlangt die KI. */
  kiVerlangt: { faktor: 1.5, sommer: 2 },
} as const;

export function rueckkaufBegrenzen(eingabe: AngebotRueckkauf | null | undefined): AngebotRueckkauf | null {
  if (!eingabe || (eingabe.sommer !== 1 && eingabe.sommer !== 2)) return null;
  const roh = Number(eingabe.faktor);
  const faktor = Number.isFinite(roh) ? Math.round(roh / RUECKKAUF.faktorSchritt) * RUECKKAUF.faktorSchritt : RUECKKAUF.faktorMin;
  return { faktor: Math.round(Math.min(RUECKKAUF.faktorMax, Math.max(RUECKKAUF.faktorMin, faktor)) * 100) / 100, sommer: eingabe.sommer };
}

/** Anteil am Verkaufspreis, den das Recht wert ist: mehr bei Potenzial (0 bis 1), weniger bei nur einem Sommer und hohem Rueckkaufpreis (175 %: die Haelfte). */
export function rueckkaufAnteil(potenzial: number, klausel: AngebotRueckkauf): number {
  const p = Math.max(0, Math.min(1, potenzial));
  const basis = RUECKKAUF.anteilMin + (RUECKKAUF.anteilMax - RUECKKAUF.anteilMin) * p;
  const preis = 1 - (klausel.faktor - RUECKKAUF.faktorMin);
  return basis * (klausel.sommer === 1 ? RUECKKAUF.einSommer : 1) * Math.max(0.5, preis);
}

/** Worauf der Rückkaufpreis rechnet: Kaufpreis plus alle vereinbarten Boni (sonst wäre „billig verkaufen, Rest als Bonus“ ein billiger Rückkauf). */
export function rueckkaufBasis(kaufpreis: number, klauseln: Pick<AngebotKlauseln, "einsatzBonus" | "spieltagBonus"> | null | undefined): number {
  const boni = (klauseln?.einsatzBonus?.betrag ?? 0) + (klauseln?.spieltagBonus ? klauseln.spieltagBonus.spieltage * klauseln.spieltagBonus.betrag : 0);
  return Math.round((kaufpreis + Math.max(0, boni)) * 100) / 100;
}

export function rueckkaufPreis(verkaufspreis: number, klausel: Pick<AngebotRueckkauf, "faktor">): number {
  return Math.ceil(verkaufspreis * klausel.faktor * 2 - 1e-9) / 2;
}

export function rueckkaufSatz(klausel: AngebotRueckkauf): string {
  return `Rückkaufrecht für ${Math.round(klausel.faktor * 100)}\u00a0% des Preises samt Boni, ${klausel.sommer === 1 ? "im nächsten Sommer" : "in den nächsten zwei Sommern"}`;
}
