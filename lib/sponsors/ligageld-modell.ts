/**
 * LIGAGELD: REINE RECHENSCHICHT (20.12., Gehaltskonzept Schritt 1, Doku `docs/regeln/ligageld.md`).
 *
 * Kein GameState, kein IO, kein Zufall. Der Sponsor-Topf bekommt einen Partner: das Ligageld (unser TV-Geld). Es haengt an Weltfaktor und Geldkraft, NICHT mehr an den
 * Gehaeltern der Liga, und besteht aus zwei Teilen:
 *
 *   Sockel       `LIGAGELD.sockelAnteil` (50 %) der Liga-Mitte, GLEICH fuer alle Klubs der Liga, je Spieltag zu 1/N gezahlt.
 *   Preisgeld    der Rest, am SAISONENDE nach dem in DIESER Saison in DIESER Liga erreichten Platz, linear vom Ersten bis zum Letzten
 *                (Platz 1 bekommt mit dem Sockel das Dreifache von Platz 20).
 *
 * Liga 2 bekommt die Haelfte von Liga 1. Kein Fallschirm, keine Aufsteiger-Praemie, keine Sonderrolle fuer Neulinge: ein Absteiger bekommt in seinem Abstiegsjahr noch
 * den vollen Liga-1-Sockel, ein Aufsteiger in der ersten Liga-1-Saison den Liga-1-Sockel und am Ende das Preisgeld seines Platzes oben.
 *
 * Kein harter Deckel: alles ist ein Verhaeltnis (Chris, 20.12.). Dieselben Funktionen rechnen unsere Ligen und die Auslandsligen (Geldkraft des Kontinents).
 */

export const LIGAGELD = {
  /**
   * C je Klub (Mittel BEIDER Ligen) bei Weltfaktor 1 und Geldkraft 1. Eichung: der heutige Sponsor-Topf liegt im 40-Klub-Spiel bei rund 54 C je Klub und Faktor 1
   * (Abbild 20.12.: Topf 2339 C bei Faktor 1,08); zwei Drittel davon sind Ligageld, ein Drittel bleibt als "eigener" Sponsor-Topf (Konzept 20.12., Abschnitt 3 und 15.9:
   * "zwei Drittel Ligageld, ein Drittel eigenes Geld, kein zusaetzliches Geld im Spiel").
   */
  summeJeKlub: 36,
  /** Anteil des Sponsor-Topfs, der als "eigener" Topf (Vertraege, Farb-Partner, Ziel) bleibt; der Rest ist Ligageld. */
  eigenAnteil: 1 / 3,
  /** Liga 2 bekommt diesen Anteil von Liga 1 (Chris 20.12.: "mach 2:1"). */
  liga2Anteil: 0.5,
  /** Anteil der Liga-Mitte, der als gleicher Sockel fliesst; der Rest ist Preisgeld nach Platz (Chris 20.12.: Sockel 50 %, Platz 1 = 3 x Platz 20). */
  sockelAnteil: 0.5,
} as const;

/** Geldkraft unserer Liga (Bezug der Auslands-Geldkraft). */
export const LIGAGELD_GELDKRAFT_UNSERE_LIGA = 1;

export type LigageldLiga = 1 | 2;

/** Gewicht des Preisgelds fuer einen Platz: linear von 2 (Platz 1) ueber 1 (Mitte) bis 0 (letzter Platz), Mittel 1. Bei einer Liga mit einem Klub 1. */
export function preisgeldGewicht(platz: number, ligaGroesse: number): number {
  if (!(ligaGroesse > 1)) return 1;
  const p = Math.min(ligaGroesse, Math.max(1, Number.isFinite(platz) ? platz : (ligaGroesse + 1) / 2));
  return 1 + ((ligaGroesse + 1) / 2 - p) / ((ligaGroesse - 1) / 2);
}

/**
 * Das Ligageld-Mittel (C je Klub und Saison) einer Liga: `summeJeKlub` x Klubzahl, verteilt so, dass Liga 2 die Haelfte von Liga 1 je Klub bekommt, mal Weltfaktor mal
 * Geldkraft. `n1` und `n2` sind die Klubzahlen der beiden Ligen DESSELBEN Geldraums (unsere Welt: 20/20; ein Auslands-Kontinent: seine zwei Ligen).
 */
export function ligageldMitte(input: { liga: LigageldLiga; n1: number; n2: number; faktor: number; geldkraft?: number }): number {
  const n1 = Math.max(0, input.n1);
  const n2 = Math.max(0, input.n2);
  const nenner = n1 + LIGAGELD.liga2Anteil * n2;
  if (!(nenner > 0)) return 0;
  const faktor = Number.isFinite(input.faktor) && input.faktor > 0 ? input.faktor : 1;
  const kraft = Number.isFinite(input.geldkraft) && (input.geldkraft as number) > 0 ? (input.geldkraft as number) : LIGAGELD_GELDKRAFT_UNSERE_LIGA;
  const liga1 = (LIGAGELD.summeJeKlub * (n1 + n2)) / nenner;
  return liga1 * (input.liga === 2 ? LIGAGELD.liga2Anteil : 1) * faktor * kraft;
}

/** Der Sockel je Klub und Saison (gleich fuer alle Klubs der Liga), auf 0,1 gerundet. */
export function ligageldSockel(mitte: number): number {
  return Math.round(mitte * LIGAGELD.sockelAnteil * 10) / 10;
}

/** Das Preisgeld eines Platzes (am Saisonende), auf 0,1 gerundet. Die Summe ueber eine Liga ist (bis auf Rundung) `(1 - sockelAnteil) x mitte x Klubzahl`. */
export function ligageldPreisgeld(mitte: number, platz: number, ligaGroesse: number): number {
  return Math.round((1 - LIGAGELD.sockelAnteil) * mitte * preisgeldGewicht(platz, ligaGroesse) * 10) / 10;
}

/** Alles zusammen fuer einen Platz (Sockel + Preisgeld), zum Vergleichen von Platz 1 und Platz 20. */
export function ligageldGesamt(mitte: number, platz: number, ligaGroesse: number): number {
  return Math.round((ligageldSockel(mitte) + ligageldPreisgeld(mitte, platz, ligaGroesse)) * 10) / 10;
}
