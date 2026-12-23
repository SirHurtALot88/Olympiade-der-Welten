/**
 * GEHALT_AUS_KASSE (Chris 23.12., Stempel `gehaltAusKasse`, Doku `docs/regeln/gehalt-aus-kasse.md`): bis zur Haelfte der Kasse, die nach Ruecklage und
 * allem Verplanten uebrig ist, darf zusaetzlich als Gehaltsbudget der laufenden Saison genutzt werden.
 *
 * Reine Rechnung ohne Spielstand; `berechneVorstandBudgetStand` liefert die Zahlen, Sperre und Anzeige lesen dasselbe Ergebnis (Mensch und KI gleich).
 * Nichts wird gespeichert: jede Abfrage rechnet neu, darum zaehlt jede Saison frisch.
 */

/** So viel der freien Kasse darf zusaetzlich in Gehalt gehen. */
export const GEHALT_AUS_KASSE_ANTEIL = 0.5;

export type GehaltAusKasse = {
  /** Kasse vor den Spieltags-Buchungen. */
  kasse: number;
  /** Ruecklage, die der Klub behalten muss. */
  ruecklage: number;
  /** Aus der Kasse schon verplant: Gehaltsbudget ueber den festen Einnahmen, Gebaeude-Unterhalt, Kreditraten, offene Abloese-Raten, Abgabe. */
  verplant: number;
  /** Kasse minus Ruecklage minus Verplantes (nie unter 0). */
  uebrig: number;
  /** Wovon der Zuschlag die Haelfte ist: `uebrig`, nach Kaeufen dieser Saison samt der schon bezahlten Abloesen. */
  zuschlagBasis: number;
  /** Zuschlag auf das Gehaltsbudget (C je Saison), nie mehr als die Haelfte von `zuschlagBasis`. */
  zuschlag: number;
  /** Zusaetzliche Apron-Abgabe auf den Zuschlag, aus derselben Haelfte bezahlt (0 unter der Linie). */
  apronTeil: number;
  /** Davon schon durch Gehaelter ueber dem Regel-Budget belegt. */
  genutzt: number;
  /** Was die belegten Gehaelter die Kasse kosten (mit Abgabe): steht nicht mehr fuer Abloesen oder Gebaeude zur Verfuegung. */
  gebunden: number;
  /** Gehaltsbudget der Regel ohne diesen Zuschlag. */
  regelBudget: number;
  /** Feste Einnahmen der Saison. */
  feste: number;
  /** Gehaelter der Vertraege, die ueber diese Saison hinaus laufen. */
  folgeGebunden: number;
  /** Freies Gehalt ohne den Zuschlag (bisherige Regel). */
  freiOhne: number;
};

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Abrunden auf Cent: ein Zuschlag darf nie mehr versprechen, als die Kasse traegt. */
const ab = (v: number) => Math.floor(v * 100 + 1e-6) / 100;

/** Groesstes Gehalt `z`, das samt Abgabe (`abgabe(z)`, steigend) hoechstens `geld` kostet. */
function gehaltFuerGeld(geld: number, abgabe: (z: number) => number): number {
  if (!(geld > 0)) return 0;
  if (geld - abgabe(geld) >= geld - 1e-9) return geld;
  let unten = 0;
  let oben = geld;
  for (let i = 0; i < 40; i += 1) {
    const mitte = (unten + oben) / 2;
    if (mitte + abgabe(mitte) <= geld) unten = mitte;
    else oben = mitte;
  }
  return unten;
}

export function berechneGehaltAusKasse(input: {
  kasse: number;
  ruecklage: number;
  verplant: number;
  regelBudget: number;
  gehaltsSumme: number;
  feste: number;
  folgeGebunden: number;
  freiOhne: number;
  /** In dieser Saison schon bezahlte Abloesen: was vor dem Kauf genutzt wurde, bleibt gedeckt. */
  abloesenBezahlt?: number;
  /** Zusaetzliche Apron-Abgabe fuer `z` Gehalt ueber dem Regel-Budget. */
  abgabe?: (z: number) => number;
}): GehaltAusKasse {
  const abgabe = input.abgabe ?? (() => 0);
  const uebrig = Math.max(0, input.kasse - input.ruecklage - input.verplant);
  const haelfte = gehaltFuerGeld(uebrig * GEHALT_AUS_KASSE_ANTEIL, abgabe);
  const ueberRegel = Math.max(0, input.gehaltsSumme - input.regelBudget);
  // Wer den Zuschlag genutzt und danach eine Abloese gezahlt hat, wird nicht nachtraeglich „ueber Budget“: gedeckt bleibt, was VOR den Kaeufen der Saison
  // hoechstens die Haelfte war. Mehr als die Haelfte gibt es nie.
  const vorKaeufen = gehaltFuerGeld((uebrig + Math.max(0, input.abloesenBezahlt ?? 0)) * GEHALT_AUS_KASSE_ANTEIL, abgabe);
  const gedeckt = Math.min(ueberRegel, vorKaeufen);
  const zuschlag = ab(Math.max(haelfte, gedeckt));
  // Die Kasse muss ALLE Gehaelter ueber dem Regel-Budget zahlen, auch die ueber dem Zuschlag: dieses Geld ist fuer Abloesen nicht frei.
  const bar = Math.min(ueberRegel, gehaltFuerGeld(uebrig, abgabe));
  return {
    kasse: r2(input.kasse),
    ruecklage: r2(input.ruecklage),
    verplant: r2(input.verplant),
    uebrig: r2(uebrig),
    zuschlagBasis: r2(gedeckt > haelfte + 1e-9 ? uebrig + Math.max(0, input.abloesenBezahlt ?? 0) : uebrig),
    zuschlag,
    apronTeil: r2(abgabe(zuschlag)),
    genutzt: r2(Math.min(ueberRegel, zuschlag)),
    gebunden: r2(bar > 0 ? bar + abgabe(bar) : 0),
    regelBudget: r2(input.regelBudget),
    feste: r2(input.feste),
    folgeGebunden: r2(input.folgeGebunden),
    freiOhne: r2(input.freiOhne),
  };
}

/** Freies Gehalt aus Regel-Budget plus Zuschlag, wenn zusaetzlich schon `ausgegebenGehalt` gebunden und `abloese` gezahlt wird. */
export function freiAusKasse(a: GehaltAusKasse, gehaltsSumme: number, ausgegebenGehalt = 0, abloese = 0, abgabe: (z: number) => number = () => 0): number {
  const uebrig = Math.max(0, a.uebrig - abloese);
  const haelfte = gehaltFuerGeld(uebrig * GEHALT_AUS_KASSE_ANTEIL, abgabe);
  return ab(Math.max(0, a.regelBudget + haelfte - gehaltsSumme - ausgegebenGehalt));
}

/**
 * Darf ein Gehalt, das ohne den Zuschlag nicht passt, aus der Kasse kommen? Dann zaehlt Abloese UND Gehalt zusammen (dasselbe Geld nur einmal), und ein Vertrag
 * ueber mehrere Jahre muss in den Folgejahren aus den festen Einnahmen tragbar bleiben (laufende Vertraege plus der neue).
 */
export function gehaltAusKasseErlaubt(
  a: GehaltAusKasse,
  input: { gehalt: number; abloese: number; laufzeit?: number | null; gehaltsSumme: number; abgabe?: (z: number) => number },
): "ok" | "kasse" | "folgejahre" {
  if (input.gehalt > freiAusKasse(a, input.gehaltsSumme, 0, input.abloese, input.abgabe) + 1e-9) return "kasse";
  if ((input.laufzeit ?? 1) > 1 && a.folgeGebunden + input.gehalt > a.feste + 1e-9) return "folgejahre";
  return "ok";
}
