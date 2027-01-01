/**
 * WELT-BÖRSE (Chris, 20.12.): Der Weltwirtschaftsfaktor (bisher „Salary-Faktor“) ist DIE Stellschraube für das Vermögen der Welt.
 *
 * Chris' Wortlaut: „0,9 heißt, die Weltwirtschaft sinkt um 10 %; 1,24 heißt, sie steigt um 24 %; alle haben mehr oder weniger Geld;
 * die Inflation ist da, aber nur leicht.“ Vermögen = Kasse + Marktwerte der Kader (+ Anlagen).
 * Chris am 20.12. später: Der Faktor hebt das CASH der Teams (Einnahmen), nicht die Marktwerte auf einen Schlag, sonst wäre es nur Inflation.
 *
 * Drei Bausteine, ein Stempel (`seasonState.weltBoerse`, Rückweg `OLY_WELT_BOERSE=alt`, gültig ab Saisonwechsel):
 *   A  Börsen-Würfel: der Faktor bleibt eine Weile (Beharrung) und hat Einbrüche, statt jede Saison unabhängig zu streuen.
 *      Fans und Marketing folgen dem Faktor voll (Elastizität 1, vorher 0,6 bis 0,8; siehe `einnahmenFaktorFuer`).
 *   B  (leicht) Ehrgeizige, reiche Vorstände greifen an, auch ohne Risiko-Charakter „aggressiv“ (`kiHebelWahl`).
 *   C  Ausblick unschärfer: nur diese und die nächste Saison stehen fest, die drei weiteren Horizonte sind eine Vorhersage
 *      (`source: "prognose"`, Wort und Spanne um den wirklich kommenden Wert, je näher desto enger; `faktorVorhersage`).
 *   (M, Marktwerte folgen dem Faktor, ist herausgenommen: Marktwerte wachsen normal weiter. Der Benchmark kann sie als Versuch zuschalten, `--markt`.)
 *
 * Alle Funktionen hier sind rein. Der Zufall kommt als Funktion `u()` in [0, 1) hinein (Spiel: Seed je Saison, Benchmark: eigener Strom).
 */

export const BOERSE = {
  /** Langfristiger Mittelwert des Faktors: 1 heißt, im Schnitt ändert sich nichts. */
  mittel: 1,
  /** Wie viel vom Abstand zur Mitte in die nächste Saison mitgenommen wird (0 = unabhängig, 1 = Irrfahrt). */
  beharrung: 0.55,
  /** Streuung je Saison (Standardabweichung des Rauschens). */
  streuung: 0.13,
  /** Chance je Saison auf einen Einbruch und seine Größe (Minimum plus Spanne mal Zufall). */
  einbruchChance: 0.12,
  einbruchMin: 0.12,
  einbruchSpanne: 0.13,
  /** Harte Grenzen des Faktors. */
  min: 0.7,
  max: 1.3,
} as const;

const EINBRUCH_MITTEL = BOERSE.einbruchChance * (BOERSE.einbruchMin + BOERSE.einbruchSpanne / 2);

/** Mitte des Rauschprozesses, so gewählt, dass der Langzeit-Mittelwert (nach Einbrüchen) `BOERSE.mittel` ist. */
export const BOERSE_MITTE = BOERSE.mittel + EINBRUCH_MITTEL / (1 - BOERSE.beharrung);

function rund2(x: number): number {
  return Math.round(x * 100) / 100;
}

/** Näherung einer Normalverteilung (Summe von 6 Gleichverteilten), Mittel 0, Streuung 1. */
function norm(u: () => number): number {
  let s = 0;
  for (let i = 0; i < 6; i += 1) s += u();
  return (s - 3) / 0.7071;
}

/** Der Faktor der nächsten Saison aus dem der laufenden (Börse). Immer in [min, max], auf zwei Stellen gerundet. */
export function boerseSchritt(vorher: number, u: () => number): number {
  let f = BOERSE_MITTE + BOERSE.beharrung * (vorher - BOERSE_MITTE) + BOERSE.streuung * norm(u);
  if (u() < BOERSE.einbruchChance) f -= BOERSE.einbruchMin + BOERSE.einbruchSpanne * u();
  return rund2(Math.min(BOERSE.max, Math.max(BOERSE.min, f)));
}

/**
 * Erwartungswert des Faktors `schritte` Saisonen nach einem bekannten Faktor (die Prognose für die unscharfen Horizonte).
 * Strebt gegen `BOERSE.mittel`; nach einem Einbruch also eine Erholung, aber keine Gewissheit.
 */
export function boerseErwartung(bekannt: number, schritte: number): number {
  const langfrist = BOERSE.mittel;
  return rund2(langfrist + BOERSE.beharrung ** schritte * (bekannt - langfrist));
}

/**
 * Elastizität der Marktwerte gegenüber dem Faktor der neuen Saison. IM SPIEL AUS (0/0, Chris 20.12.: der Faktor wirkt auf Einnahmen und
 * Cash, Marktwerte wachsen normal weiter). Nur der Benchmark nutzt `marktIndexNach` als Versuch (`--markt runter,hoch`, z. B. 0,5/1).
 */
export const MARKT_ELASTIZITAET = { runter: 0, hoch: 0 } as const;
export type MarktElastizitaet = { runter: number; hoch: number };

/** Marktindex nach einem Übergang: alter Index mal Wirkung des Faktors der neuen Saison (mit Elastizität). Nur Versuch im Benchmark. */
export function marktIndexNach(alterIndex: number, faktorNeueSaison: number, elastizitaet: MarktElastizitaet = MARKT_ELASTIZITAET): number {
  const f = Number.isFinite(faktorNeueSaison) && faktorNeueSaison > 0 ? faktorNeueSaison : 1;
  return alterIndex * (1 + (f < 1 ? elastizitaet.runter : elastizitaet.hoch) * (f - 1));
}
