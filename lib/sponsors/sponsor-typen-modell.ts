/**
 * SPONSOR-TYPEN: REINE RECHENSCHICHT (29.12., Doku `docs/regeln/sponsor-vertragsform.md`, Abschnitt "Sponsor-Typen"). Kein GameState.
 *
 * Chris 29.12.: "bei Sponsoren hätte ich gerne auch irgendwie größere Unterschiede. Nicht, dass die irgendwie gefühlt immer so dasselbe bringen und dann die Boni
 * dann so krass sind, weil es muss ja auch ... sein, dass die schwächeren Teams auch ein bisschen was erreichen können. Und Sponsoren springen ja eigentlich auch
 * ganz gerne mal auf gute Marketingwerte."
 *
 * `fest` ist ein Faktor auf den Sponsorwert (Basis x Sternfaktor), `bonus` ("Bonus bis zu") ein Faktor auf die Basis. Erwartung = fest + Planquote x bonus.
 */
export type SponsorTyp = "sicher" | "foerderer" | "werbe" | "ziel";
export type SponsorTypWerte = { fest: number; bonus: number };

export const SPONSOR_TYPEN_ZAHLEN = {
  /** Staerkere Ligahaelfte (nach Kader-Marktwert). Werbepartner: `werbeSockel + werbeSteigung x Werbewert` (Werbewert 1 = Liga-Schnitt, 0 bis `werbeMax`). */
  stark: { sicher: { fest: .90, bonus: 0 }, ziel: { fest: .62, bonus: .45 }, werbeSockel: .70 },
  /** Schwaechere Ligahaelfte: statt "Sicher" kommt der Foerderer; das beste erreichbare Angebot liegt nie unter dem, was ein Vertrag ohne Typen braechte (1,0). */
  schwach: { foerderer: { fest: .90, bonus: .18 }, ziel: { fest: .70, bonus: .45 }, werbeSockel: .80 },
  werbeSteigung: 0.2, // @stellschraube sponsor.werbesteigung
  werbeMax: 2,
  /**
   * LEISTUNGSSTUFE nach dem Platz der Vorsaison (Chris 29.12.: "lohnt sich leistung nicht? dann doch ne leistungsabstufung bei sponsoren + sonderziele"), auf fest und
   * Bonus. `auf` = Aufschlag fuer den Ersten, `ab` = Abschlag fuer den Letzten; `niveau` haelt die Sponsorsumme der Liga. Liga 2 belohnt oben klar und nimmt unten wenig
   * (die Luecke dort kommt nicht aus zu hohen Einnahmen unten, Sparen und Verkaufen soll nicht bestraft werden), Liga 1 nur leicht.
   */
  leistung: { 1: { auf: 0.05, ab: 0.05, niveau: 0.99 }, 2: { auf: 0.15, ab: 0.05, niveau: 0.96 } } as Record<1 | 2, { auf: number; ab: number; niveau: number }>, // @stellschraube sponsor.leistungsstufe
  /** So viele Werbegesichter zaehlen. */
  gesichter: 3,
  /** KI: Gewicht des Ziel-Bonus = `kiSockel + kiRisiko x Risikobereitschaft + kiStreuung x (Los - 0,5)`, 0 bis 1,5. Vorsichtige nehmen Festes, Mutige das Ziel. */
  kiSockel: 0.05,
  kiRisiko: 1.3,
  kiStreuung: 0.6,
} as const;

export const SPONSOR_TYP_LABEL: Record<SponsorTyp, string> = { sicher: "Sicher", foerderer: "Förderer", werbe: "Werbepartner", ziel: "Zielsponsor" };

export function sponsorTypWerte(typ: SponsorTyp, lage: { werbewert: number; schwach: boolean }): SponsorTypWerte {
  const z = SPONSOR_TYPEN_ZAHLEN;
  const haelfte = lage.schwach ? z.schwach : z.stark;
  if (typ === "werbe") return { fest: haelfte.werbeSockel + z.werbeSteigung * Math.min(z.werbeMax, Math.max(0, lage.werbewert)), bonus: 0 };
  if (typ === "ziel") return { ...haelfte.ziel };
  return { ...(typ === "foerderer" ? z.schwach.foerderer : z.stark.sicher) };
}

/** Faktor der Leistungsstufe: `anteil` = Platz der Vorsaison in der Liga (0 = Erster, 1 = Letzter), ohne Vorsaison `null` (= 1). */
export function leistungsFaktor(anteil: number | null, liga: 1 | 2): number {
  if (anteil == null || !Number.isFinite(anteil)) return 1;
  const z = SPONSOR_TYPEN_ZAHLEN.leistung[liga];
  const lage = 1 - 2 * Math.min(1, Math.max(0, anteil));
  return 1 + (lage > 0 ? z.auf : z.ab) * lage;
}

export function mitLeistung(werte: SponsorTypWerte, faktor: number): SponsorTypWerte {
  return { fest: werte.fest * faktor, bonus: werte.bonus * faktor };
}

/**
 * Welche Marke welchen Typ bekommt. Die Angebote kommen mit Sternen, Blick und Los: die wenigsten Sterne "Sicher" (schwache Haelfte: "Foerderer"),
 * von den beiden anderen die Werbe-Marke (Blick Werbewert, sonst die mit weniger Sternen) den Werbepartner, die andere das Ziel.
 */
export function sponsorTypenVerteilen(angebote: ReadonlyArray<{ sterne: number; los: number; werbeblick: boolean }>, schwach: boolean): SponsorTyp[] {
  const rang = angebote.map((a, i) => ({ ...a, i })).sort((a, b) => a.sterne - b.sterne || a.los - b.los);
  const aus: SponsorTyp[] = angebote.map(() => "ziel");
  if (rang.length === 0) return aus;
  aus[rang[0]!.i] = schwach ? "foerderer" : "sicher";
  const rest = rang.slice(1);
  const werbe = rest.find((a) => a.werbeblick) ?? rest[0];
  if (werbe) aus[werbe.i] = "werbe";
  return aus;
}

/**
 * DER BODEN (Koordinator-Abnahme 29.12.: Klubs der schwaecheren Haelfte und Klubs mit wenig Marketing duerfen nicht sicher verlieren): das ruhige Angebot
 * ("Sicher" bzw. "Foerderer") bringt erwartet mindestens so viel wie das beste Angebot ohne Typen. `bestesOhneTypen` und das Ergebnis sind Faktoren auf die Basis,
 * `sternfaktor` der des ruhigen Angebots, `quote` die Zielchance.
 */
export function mitBoden(werte: SponsorTypWerte, lage: { werbewert: number; schwach: boolean }, bestesOhneTypen: number, sternfaktor: number, quote: number): SponsorTypWerte {
  if (!lage.schwach && lage.werbewert >= 1) return werte;
  return { ...werte, fest: Math.max(werte.fest, (bestesOhneTypen - quote * werte.bonus) / Math.max(0.01, sternfaktor)) };
}

/** KI: Gewicht, mit dem der Ziel-Bonus gegen das feste Geld zaehlt. */
export function kiTypGewicht(risiko: number, los: number): number {
  const z = SPONSOR_TYPEN_ZAHLEN;
  return Math.min(1.5, Math.max(0, z.kiSockel + z.kiRisiko * risiko + z.kiStreuung * (los - 0.5)));
}
