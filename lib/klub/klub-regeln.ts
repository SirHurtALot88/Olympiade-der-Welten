/**
 * KLUB-VERHÄLTNIS, die Zahlen an EINER Stelle (Konzept 23.12., `docs/regeln/klub-verhaeltnis.md`). Zum Ändern nur hier drehen.
 * Die Wirkung in der Verhandlung (Nachlass, Aufschlag, „Verbrannte Erde“) ist noch nicht gebaut (Scheibe K4); hier steht nur, was gebucht wird.
 */

/** Stufen ab dem Wert (betragsmäßig). Zwischen -11 und +11: neutral. */
export const KLUB_STUFEN = [
  { ab: 70, id: "herzensklub", name: "Herzensklub" },
  { ab: 35, id: "verbunden", name: "Verbunden" },
  { ab: 12, id: "wohlgesonnen", name: "Wohlgesonnen" },
  { ab: -11, id: "neutral", name: "Neutral" },
  { ab: -34, id: "kuehl", name: "Kühl" },
  { ab: -69, id: "groll", name: "Groll" },
  { ab: -100, id: "verbrannt", name: "Verbrannte Erde" },
] as const;

export type KlubStufeId = (typeof KLUB_STUFEN)[number]["id"];

export function klubStufe(wert: number): { id: KlubStufeId; name: string } {
  const gerundet = Math.round(wert);
  const treffer = KLUB_STUFEN.find((s) => gerundet >= s.ab) ?? KLUB_STUFEN[KLUB_STUFEN.length - 1]!;
  return { id: treffer.id, name: treffer.name };
}

/** Punkte je Anlass. Der Name ist das, was im Tagebuch steht. */
export const KLUB_ANLASS = {
  saison: { punkte: 4, name: "Eine Saison im Klub" },
  moral_hoch: { punkte: 6, name: "Moral im Schnitt ab 70" },
  moral_gut: { punkte: 3, name: "Moral im Schnitt 55 bis 69" },
  moral_tief: { punkte: -6, name: "Moral im Schnitt unter 40" },
  moral_sehr_tief: { punkte: -12, name: "Moral im Schnitt unter 25" },
  rolle_gehalten: { punkte: 5, name: "Rollenzusage gehalten" },
  rolle_uebertroffen: { punkte: 8, name: "Rollenzusage übertroffen" },
  rolle_gebrochen: { punkte: -12, name: "Zugesagte Rolle fehlt" },
  brief_gehalten: { punkte: 3, name: "Einsatz-Zusage gehalten" },
  brief_gebrochen: { punkte: -8, name: "Einsatz-Zusage gebrochen" },
  wunsch_erfuellt: { punkte: 2, name: "Wunsch erfüllt" },
  wunsch_verfehlt: { punkte: -3, name: "Wunsch nicht erfüllt" },
  meister: { punkte: 6, name: "Meister geworden" },
  aufstieg: { punkte: 3, name: "Aufgestiegen" },
  abstieg: { punkte: -3, name: "Abgestiegen" },
  kapitaen: { punkte: 5, name: "Kapitän gewesen" },
  verlaengert: { punkte: 5, name: "Fair verlängert" },
  verhandlung_geplatzt: { punkte: -8, name: "Verhandlung geplatzt" },
  erster_klub: { punkte: 10, name: "Erster Klub der Karriere" },
  lore: { punkte: 0, name: "Aus der Vorgeschichte" },
  ab_durfte_gehen: { punkte: 10, name: "Wollte weg und durfte gehen" },
  ab_groesserer_klub: { punkte: 5, name: "Wechsel zum größeren Klub" },
  ab_karriereende: { punkte: 15, name: "Karriereende im Klub" },
  ab_ausgelaufen: { punkte: 0, name: "Vertrag ausgelaufen" },
  ab_neutral: { punkte: 0, name: "Abschied" },
  ab_verkauft_zufrieden: { punkte: -20, name: "Verkauft trotz Bleibewunsch" },
  ab_aufgeloest_abfindung: { punkte: -15, name: "Vertrag aufgelöst, mit Abfindung" },
  ab_aufgeloest_ohne: { punkte: -25, name: "Vertrag aufgelöst, ohne Abfindung" },
  ab_nicht_verlaengert: { punkte: -12, name: "Kein Angebot trotz Bleibewunsch" },
  ab_erzrivale: { punkte: -10, name: "An den Erzrivalen verkauft" },
  ab_unzufrieden: { punkte: -10, name: "Ging unzufrieden" },
  liste: { punkte: -8, name: "Auf die Transferliste, obwohl zufrieden" },
} as const;

export type KlubAnlass = keyof typeof KLUB_ANLASS;

/** Höchstens so viele Wünsche zählen je Richtung und Saison. */
export const KLUB_WUNSCH_MAX = 3;
/** Wer höchstens so alt ist und noch keinen Klub hatte, bekommt den „Erster Klub“-Bonus. */
export const KLUB_ERSTER_KLUB_ALTER = 21;
/** Nach dem Abschied: die Hälfte bleibt, die andere verblasst je Saison auf diesen Anteil. */
export const KLUB_VERBLASSEN = 0.85;
/** Moral-Schwellen beim Abschied. */
export const KLUB_MORAL_ZUFRIEDEN = 60;
export const KLUB_MORAL_UNZUFRIEDEN = 35;
export const KLUB_MORAL_WOLLTE_WEG = 40;
/** Team-Matrix (-5 bis +5): ab diesem Wert zählt der neue Klub als Erzrivale. */
export const KLUB_ERZRIVALE_AB = -4;
/** So viele Saisons Tagebuch je Klub bleiben gespeichert (der Wert selbst behält alles). */
export const KLUB_TAGEBUCH_SAISONS = 8;

/**
 * Startwerte aus der Lore (Chris 23.12.: Bezüge zu Klubs SELTEN, nur ikonische Figuren). Gilt, solange der Spieler noch nie für den Klub gespielt hat.
 * Weitere Zeile nur, wenn ein Klub ausdrücklich zur Geschichte gehört.
 */
export const KLUB_LORE: ReadonlyArray<{ playerId: string; teamId: string; wert: number; grund: string }> = [
  { playerId: "player-0705-shadowhunter", teamId: "B-P", wert: 50, grund: "Die Black Panthers gehören zur Geschichte von Shadowhunter." },
  { playerId: "player-2311-nula", teamId: "P-S", wert: 50, grund: "Nula ist das Maskottchen von Project Suicide." },
];
