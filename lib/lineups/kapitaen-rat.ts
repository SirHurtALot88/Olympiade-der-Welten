/**
 * LOHNT SICH DER KAPITÄN HEUTE? (02.01., „Wirkung vor dem Klick“) Reine Anzeige, ändert nichts an Regel oder Wertung.
 * Verglichen wird wie beim Balken nur die Stärke: Summe unserer Aufstellung gegen die Mitte der Gegner-Schätzung.
 */
export type KapitaenRat = { urteil: "lohnt" | "sparen"; kurz: string; satz: string };

export function kapitaenRat(input: {
  /** Bester Zuschlag heute unter den aufgestellten Spielern. */
  zuschlag: number | null;
  /** Unsere Stärke zusammen minus die des Gegners; `null` ohne Schätzung. */
  abstand: number | null;
  /** Noch freie Kapitäne dieser Saison (ohne die heute schon gewählten). */
  frei: number;
}): KapitaenRat | null {
  const { zuschlag, abstand, frei } = input;
  if (zuschlag == null || zuschlag <= 0 || abstand == null || frei <= 0) return null;
  const z = Math.round(zuschlag);
  if (abstand > zuschlag) return { urteil: "sparen", kurz: "eher sparen: du führst", satz: `Du liegst nach Stärke schon rund ${Math.round(abstand)} vorn, mehr als die ${z} Punkte, die der Kapitän heute brächte.` };
  if (abstand < -2 * zuschlag) return { urteil: "sparen", kurz: "eher sparen: zu weit hinten", satz: `Du liegst nach Stärke rund ${Math.round(-abstand)} hinten. Die ${z} Punkte des Kapitäns holen das kaum auf.` };
  return { urteil: "lohnt", kurz: "lohnt heute", satz: `Das Duell ist nach Stärke eng (${abstand >= 0 ? "vorn" : "hinten"} um ${Math.round(Math.abs(abstand))}). Die ${z} Punkte des Kapitäns können es drehen.` };
}
