/**
 * AUSLAND-GELD (Stempel `auslandGeld`, 21.12., Doku `docs/regeln/schatten-welt.md`): die Einnahmen eines Auslandsklubs nach denselben Regeln wie bei uns. Reine Rechnung, kein Spielstand.
 *
 *   TV-Geld   = Ligageld wie bei uns (Sockel + Preisgeld nach Platz, Liga 2 halb), mal Vielfaches des Kontinents (`AUSLAND_TV_VIELFACHES`)
 *   Sponsoren = fester Topf, fuer alle Kontinente gleich (`AUSLAND_SPONSOR_MITTE`), nach Ruf-Gewicht verteilt, Liga 2 halb
 *   Fans      = Puffer (`AUSLAND_PUFFER_JE_KLUB`), fuer alle gleich, zaehlt nicht zum Gehaltsrahmen
 *
 * FESTE Einnahmen (TV + Sponsoren) bestimmen den Gehaltsrahmen (`AUSLAND_GEHALT_ZIELQUOTE` = 100 %), nicht mehr die Summe der Ligagehaelter.
 */
import { LIGAGELD, ligageldMitte, ligageldPreisgeld, ligageldSockel } from "@/lib/sponsors/ligageld-modell";
import { AUSLAND_PUFFER_JE_KLUB, AUSLAND_SPONSOR_MITTE, AUSLAND_TV_VIELFACHES, AUSLAND_UEBERSCHUSS_ELASTIZITAET, LIGA2_EINNAHMEN_FAKTOR } from "./schatten-parameter";
import type { KontinentId } from "./schatten-typen";

export type AuslandGeldTeile = {
  /** Feste Einnahmen bei Weltfaktor 1 und Ligamitte (TV-Geld + Sponsoren): Bezug des Gehaltsrahmens. */
  fest: number;
  /** Alle Einnahmen der Saison (mit Weltfaktor, Platz und Puffer). */
  ist: number;
  /** TV-Geld der Saison (Anzeige/Messung). */
  tv: number;
  /** Sponsoren der Saison. */
  sponsor: number;
  /** Puffer der Saison (Fans, Marketing). */
  puffer: number;
};

export function auslandGeldTeile(i: {
  kontinent: KontinentId;
  liga: 1 | 2;
  /** Klubzahl der beiden Ligen DESSELBEN Kontinents (wie `ligageldMitte`). */
  n1: number;
  n2: number;
  /** Ruf-Gewicht dieses Klubs und Summe der Gewichte seiner Liga (Verteilung der Sponsoren). */
  gewicht: number;
  summeGewicht: number;
  /** Platz in der eigenen Liga (fehlt: Ligamitte). */
  platz?: number;
  faktor: number;
  /** TV-Vielfaches des Kontinents (Stempel `geldGebiet`); ohne Angabe `AUSLAND_TV_VIELFACHES`. */
  tvVielfaches?: number;
  /** Liga 2 im Verhaeltnis zu Liga 1 bei TV-Geld und Sponsoren (Stempel `geldVerteilung`); ohne Angabe 0,5. */
  liga2Anteil?: number;
}): AuslandGeldTeile {
  const groesse = i.liga === 2 ? i.n2 : i.n1;
  const platz = i.platz ?? (groesse + 1) / 2;
  const tvMitte = ligageldMitte({ liga: i.liga, n1: i.n1, n2: i.n2, faktor: 1, geldkraft: i.tvVielfaches ?? AUSLAND_TV_VIELFACHES[i.kontinent], liga2Anteil: i.liga2Anteil });
  const sponsorMitte = (ligageldMitte({ liga: i.liga, n1: i.n1, n2: i.n2, faktor: 1, geldkraft: 1, liga2Anteil: i.liga2Anteil }) * AUSLAND_SPONSOR_MITTE) / LIGAGELD.summeJeKlub;
  const mittelGewicht = i.summeGewicht > 0 && groesse > 0 ? i.summeGewicht / groesse : 1;
  const sponsorPlan = (sponsorMitte * i.gewicht) / mittelGewicht;
  const pufferPlan = AUSLAND_PUFFER_JE_KLUB * (i.liga === 2 ? LIGA2_EINNAHMEN_FAKTOR : 1) * i.gewicht;
  const tv = (ligageldSockel(tvMitte) + ligageldPreisgeld(tvMitte, platz, groesse)) * i.faktor;
  const sponsor = sponsorPlan * i.faktor;
  const puffer = pufferPlan * (1 + AUSLAND_UEBERSCHUSS_ELASTIZITAET * (i.faktor - 1));
  return { fest: tvMitte + sponsorPlan, ist: tv + sponsor + puffer, tv, sponsor, puffer };
}

/** Feste Einnahmen eines Klubs in der Ligamitte bei Weltfaktor 1 (Rahmen der Erstverteilung; Ruf-Gewicht 1 = Mittel). */
export function auslandFesteEinnahmen(kontinent: KontinentId, liga: 1 | 2, n1: number, n2: number, gewicht = 1, tvVielfaches?: number, liga2Anteil?: number): number {
  return auslandGeldTeile({ kontinent, liga, n1, n2, gewicht, summeGewicht: 0, faktor: 1, tvVielfaches, liga2Anteil }).fest;
}
