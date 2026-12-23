/**
 * GEHALT_AUS_KASSE (Chris 23.12., Stempel `gehaltAusKasse`, Doku `docs/regeln/gehalt-aus-kasse.md`): die Haelfte der Kasse, die nach Ruecklage, den HEUTIGEN Gehaeltern
 * und allem sonst Verplanten uebrig bleibt, darf ZUSAETZLICH zum heutigen Gehalt in neue Gehaelter gehen, auch wenn das Budget schon ueberzogen ist.
 * Freies Gehalt = das Groessere aus dem bisherigen freien Rest und diesem Betrag (nie weniger als ohne die Regel).
 *
 * Gerechnet nur mit sicherem Geld (keine Leistungspraemien, keine Ziel-Boni) und mit der Apron-Abgabe: die Reserve bleibt am Saisonende stehen.
 *
 * KEIN KLUB VERLIERT DURCH DIE REGEL: freies Abloesegeld sinkt erst, wenn NEUE Vertraege oder Verlaengerungen den Betrag wirklich nutzen, und auch dann nur so weit,
 * wie beide denselben Coin brauchen („wahlweise“).
 *
 * Reine Rechnung ohne Spielstand; `berechneVorstandBudgetStand` liefert die Zahlen, Sperre und Anzeige lesen dasselbe Ergebnis (Mensch und KI gleich).
 * Nichts wird gespeichert: jede Abfrage rechnet neu und zieht die neuen Gehaelter vom Betrag ab, so kann ihn keiner zweimal nehmen.
 */

/** So viel der freien Kasse darf zusaetzlich in Gehalt gehen. */
export const GEHALT_AUS_KASSE_ANTEIL = 0.5;

export type GehaltAusKasse = {
  /** Kasse vor den Spieltags-Buchungen. */
  kasse: number;
  /** Ruecklage, die der Klub behalten muss. */
  ruecklage: number;
  /** Sichere Einnahmen der Saison (TV, Sponsor-Garantie, Tickets, Marketing, Gebaeude). */
  einnahmen: number;
  /** Aus der Kasse schon verplant: heutige Gehaelter ueber den sicheren Einnahmen, Apron-Abgabe, Unterhalt, Raten. */
  verplant: number;
  /** Kasse minus Ruecklage minus Verplantes (nie unter 0). */
  uebrig: number;
  /** Wovon der Betrag die Haelfte ist: `uebrig`, nach Kaeufen dieser Saison samt der schon bezahlten Abloesen. */
  zuschlagBasis: number;
  /** Neues Gehalt (C je Saison), das die Haelfte traegt, zusaetzlich zum heutigen. */
  betrag: number;
  /** Davon noch frei. */
  frei: number;
  /** Heutiges Gehalt ohne die neuen Vertraege. */
  ohneNeue: number;
  /** So viel liegt das gezeigte Gehaltsbudget ueber dem Regel-Budget. */
  zuschlag: number;
  /** Zusaetzliche Apron-Abgabe auf den Betrag, aus derselben Haelfte bezahlt (0 unter der Linie). */
  apronTeil: number;
  /** Apron-Abgabe auf das heutige Gehalt und den Betrag zusammen (schon abgezogen). */
  apronAbgabe: number;
  /** Gehalt neuer Vertraege und Verlaengerungen, das den Betrag nutzt. */
  genutzt: number;
  /** Was dieses genutzte Gehalt die Kasse kostet (mit Abgabe). */
  gebunden: number;
  /** Um so viel sinkt deshalb das freie Abloesegeld (0, solange die Kasse beides traegt). */
  abzug: number;
  /** Freies Abloesegeld ohne die Regel. */
  transferOhne: number;
  /** Gehalt aller neuen Vertraege und Verlaengerungen, seit der Spielraum gilt. */
  neueGehaelter: number;
  /** Davon die, die den Spielraum wirklich brauchen; nur sie koennen freies Abloesegeld kosten (Vertragslose und Verlaengern gehen mit `kaderSicherung` auch so). */
  neueMitAbloese: number;
  /** Gehaltsbudget der Regel ohne die Kasse. */
  regelBudget: number;
  /** Feste Einnahmen der Saison (fuer die Folgejahre). */
  feste: number;
  /** Gehaelter der Vertraege, die ueber diese Saison hinaus laufen. */
  folgeGebunden: number;
  /** Freies Gehalt ohne die Kasse (bisherige Regel). */
  freiOhne: number;
};

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Abrunden auf Cent: ein Betrag darf nie mehr versprechen, als die Kasse traegt. */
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

/**
 * Was die neuen Vertraege vom Betrag belegen, und um wie viel das freie Abloesegeld dadurch sinkt.
 *
 * `genutzt` ist der Teil der neuen Gehaelter, den das Regel-Budget nicht schon trug. Das Abloesegeld sinkt erst, wenn die Kasse nicht mehr beides traegt.
 */
export function nutzungAusKasse(input: {
  uebrig: number;
  regelBudget: number;
  betrag: number;
  gehaltsSumme: number;
  neueGehaelter: number;
  transferFrei: number;
  /** Zusaetzliche Apron-Abgabe fuer `z` Gehalt ueber dem Gehalt ohne neue Vertraege. */
  abgabe?: (z: number) => number;
}): { genutzt: number; gebunden: number; abzug: number } {
  const abgabe = input.abgabe ?? (() => 0);
  const kosten = (z: number) => (z > 0 ? z + abgabe(z) : 0);
  const ohneNeue = input.gehaltsSumme - Math.max(0, input.neueGehaelter);
  const genutzt = Math.max(0, Math.min(input.gehaltsSumme, ohneNeue + input.betrag) - Math.max(input.regelBudget, ohneNeue));
  // Was das Regel-Budget noch trug, war nie Geld aus der Kasse.
  const ausRegel = Math.max(0, input.regelBudget - ohneNeue);
  const gebunden = genutzt > 0 ? kosten(ausRegel + genutzt) - kosten(ausRegel) : 0;
  const frei = Math.max(0, input.transferFrei);
  const puffer = Math.max(0, input.uebrig - frei);
  return { genutzt: r2(genutzt), gebunden: r2(gebunden), abzug: r2(Math.min(frei, Math.max(0, gebunden - puffer))) };
}

export function berechneGehaltAusKasse(input: {
  kasse: number;
  ruecklage: number;
  /** Sichere Einnahmen der Saison. */
  einnahmen: number;
  /** Ausgaben ausser Gehaeltern und Apron, die aus Kasse und Einnahmen noch zu zahlen sind. */
  ausgaben: number;
  regelBudget: number;
  gehaltsSumme: number;
  feste: number;
  folgeGebunden: number;
  freiOhne: number;
  /** Gehalt neuer Vertraege und Verlaengerungen, seit der Spielraum gilt. */
  neueGehaelter?: number;
  /** Davon Vertraege, die ohne den Spielraum nicht gingen (Standard: alle). */
  neueMitAbloese?: number;
  /** Freies Abloesegeld ohne die Regel. */
  transferFrei?: number;
  /** In dieser Saison schon bezahlte Abloesen: was vor dem Kauf genutzt wurde, bleibt gedeckt. */
  abloesenBezahlt?: number;
  /** Apron-Abgabe auf eine Gehaltssumme. */
  apron?: (gehalt: number) => number;
}): GehaltAusKasse {
  const apron = input.apron ?? (() => 0);
  const neu = Math.max(0, input.neueGehaelter ?? 0);
  const ohneNeue = Math.max(0, input.gehaltsSumme - neu);
  const abgabe = (z: number) => Math.max(0, apron(ohneNeue + z) - apron(ohneNeue));
  // Einnahmen ueber den Gehaeltern werden nicht zum Ueberschuss gezaehlt: nur, was heute schon in der Kasse liegt.
  const verplant = Math.max(0, ohneNeue + apron(ohneNeue) - input.einnahmen) + Math.max(0, input.ausgaben);
  const uebrig = Math.max(0, input.kasse - input.ruecklage - verplant);
  const betrag = ab(gehaltFuerGeld(uebrig * GEHALT_AUS_KASSE_ANTEIL, abgabe));
  // Wer den Betrag genutzt und danach eine Abloese gezahlt hat, wird nicht nachtraeglich „ueber Budget“: gedeckt bleibt, was VOR den Kaeufen die Haelfte war.
  const bezahlt = Math.max(0, input.abloesenBezahlt ?? 0);
  const gedeckt = ab(Math.min(neu, gehaltFuerGeld((uebrig + bezahlt) * GEHALT_AUS_KASSE_ANTEIL, abgabe)));
  const traegt = Math.max(betrag, gedeckt);
  const neuAbl = Math.min(neu, Math.max(0, input.neueMitAbloese ?? neu));
  const ohneAbl = Math.max(0, input.gehaltsSumme - neuAbl);
  const nutzung = nutzungAusKasse({ uebrig, regelBudget: input.regelBudget, betrag: traegt, gehaltsSumme: input.gehaltsSumme, neueGehaelter: neuAbl, transferFrei: input.transferFrei ?? 0, abgabe: (z) => Math.max(0, apron(ohneAbl + z) - apron(ohneAbl)) });
  return {
    kasse: r2(input.kasse),
    ruecklage: r2(input.ruecklage),
    einnahmen: r2(input.einnahmen),
    verplant: r2(verplant),
    uebrig: r2(uebrig),
    zuschlagBasis: r2(gedeckt > betrag ? uebrig + bezahlt : uebrig),
    betrag,
    frei: ab(Math.max(0, betrag - neu)),
    ohneNeue: r2(ohneNeue),
    zuschlag: traegt >= 0.05 ? ab(Math.max(0, ohneNeue + traegt - input.regelBudget)) : 0,
    apronTeil: r2(abgabe(betrag)),
    apronAbgabe: r2(apron(ohneNeue) + abgabe(betrag)),
    genutzt: nutzung.genutzt,
    gebunden: nutzung.gebunden,
    abzug: nutzung.abzug,
    transferOhne: r2(Math.max(0, input.transferFrei ?? 0)),
    neueGehaelter: r2(neu),
    neueMitAbloese: r2(neuAbl),
    regelBudget: r2(input.regelBudget),
    feste: r2(input.feste),
    folgeGebunden: r2(input.folgeGebunden),
    freiOhne: r2(input.freiOhne),
  };
}

/** Brauchen der freie Betrag und das freie Abloesegeld zum Teil dieselben Coins? Dann ist es „wahlweise“, und die Anzeige sagt das. */
export function gehaltUndAbloeseWahlweise(a: Pick<GehaltAusKasse, "frei" | "apronTeil" | "uebrig" | "transferOhne">): boolean {
  return a.frei > 0.004 && a.transferOhne > 0.05 && a.frei + a.apronTeil > Math.max(0, a.uebrig - a.transferOhne) + 0.05;
}

/** Der Zuschlag fuer die Anzeige, getrennt: was die laufenden Gehaelter ueber dem Budget schon binden und was noch frei dazukommt. */
export function gehaltAusKasseTeile(zuschlag: number, laufend: number, regelBudget: number): { gebunden: number; frei: number } {
  const gebunden = r2(Math.max(0, Math.min(zuschlag, laufend - regelBudget)));
  return { gebunden, frei: r2(Math.max(0, zuschlag - gebunden)) };
}

/** Warum es nicht mehr ist: eine kurze Zeile. */
export function gehaltAusKasseGrund(a: Pick<GehaltAusKasse, "apronAbgabe">): string {
  return a.apronAbgabe > 0.05 ? "Apron-Abgabe und Reserve sind schon abgezogen." : "Reserve und alles Verplante sind schon abgezogen.";
}

/** Freies Gehalt aus der Kasse, wenn zusaetzlich schon `ausgegebenGehalt` gebunden und `abloese` gezahlt wird. */
export function freiAusKasse(a: GehaltAusKasse, gehaltsSumme: number, ausgegebenGehalt = 0, abloese = 0, abgabe: (z: number) => number = () => 0): number {
  const betrag = gehaltFuerGeld(Math.max(0, a.uebrig - abloese) * GEHALT_AUS_KASSE_ANTEIL, abgabe);
  return ab(Math.max(0, betrag - Math.max(0, gehaltsSumme - a.ohneNeue) - ausgegebenGehalt));
}

/**
 * Darf ein Gehalt, das ohne die Kasse nicht passt, aus der Kasse kommen? Dann zaehlt Abloese UND Gehalt zusammen (dasselbe Geld nur einmal), und ein Vertrag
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
