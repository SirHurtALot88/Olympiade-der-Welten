/**
 * NACHWUCHS-RESERVE (22.12., Stempel `nachwuchsReserve`, Doku `docs/regeln/nachwuchs-reserve.md`): alle Regler an einer Stelle. Ziele und Anteile, keine harten Deckel
 * fuers Spiel; die einzige feste Grenze ist technisch (`spielerGrenzeTechnik`).
 */
export const NACHWUCHS_ZAHLEN = {
  /** Beim Saisonwechsel kommen so viele Figuren dazu, dass NACH dem Fenster etwa so viele frei sind. */
  freiZiel: 250,
  /**
   * Grosse Luecken schliessen sich ueber mehrere Saisonwechsel statt auf einen Schlag (Koordinator 22.12.: sonst bestehen die Kader ploetzlich aus Unbekannten).
   * Bis `jahrgangRichtwert` kommt alles sofort; darueber `jahrgangRichtwert` je Wechsel, mindestens aber ein `aufbauWechsel`-tel der Luecke. Kein Deckel auf die Spielerzahl.
   */
  jahrgangRichtwert: 300,
  aufbauWechsel: 3,
  alterVon: 18,
  alterBis: 20,
  /** Grundwerte (der ausgewachsene Spieler) als Anteil der Grundwerte eines zufaelligen Vorbilds: meist schwaecher als die Welt. */
  grundVon: 0.75,
  grundBis: 0.95,
  /** Startanteil an den Grundwerten, wie bei den Wiedergeborenen (Stempel `wachstumsBremse`). */
  anteilVon: 0.58,
  anteilBis: 0.63,
  /** Potenzial = Gesamtwert der Grundwerte plus diese Spanne. */
  potenzialPlusVon: -5,
  potenzialPlusBis: 10,
  potenzialMin: 35,
  potenzialMax: 95,
  /** Seltene grosse Talente. */
  wunderChance: 0.03,
  wunderGrundVon: 1.15,
  wunderGrundBis: 1.3,
  wunderPotenzialVon: 88,
  wunderPotenzialBis: 99,
  /** Wer so viele Saisonwechsel hintereinander ohne Klub ist, beendet die Karriere und kommt mit 18 neu. */
  vereinslosWechsel: 2,
  /** TECHNIK, keine Spielregel: die Rang-Tabellen (`references/formulas/rank-to-*.json`) reichen bis Rang 3599; darueber haette ein Spieler keine Disziplinwerte. */
  spielerGrenzeTechnik: 3550,
};

/** Kennungs-Vorsatz aller neu angelegten Figuren. */
export const NACHWUCHS_ID_VORSATZ = "nachwuchs-";

export function istNachwuchsFigur(playerId: string): boolean {
  return playerId.startsWith(NACHWUCHS_ID_VORSATZ);
}
