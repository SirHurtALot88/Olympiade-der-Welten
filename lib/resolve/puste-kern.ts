/**
 * PUSTE-KERN (18.12.): Ausdauer und Pause fuer die Nicht-Kampf-Disziplinen (Baustein B3, Scheibe A5 des Bauplans
 * `docs/design/bauplan-disziplinen-15-12.md`; Stempel `lib/resolve/puste-regel.ts`, Schalter `OLY_PUSTE`, Standard aus).
 *
 * ANLASS (Chris, Wettessen 15.12., `docs/design/wettessen-varianten-15-12.md`): „Mehr Ausdauer-Verlust statt Ausscheiden.“
 * Jede Aktion kostet Puste. Wer leer ist, macht PAUSE: kein Ausscheiden, kein Punktabzug, keine Verletzung; er kann in der
 * Pause nur nichts tun und holt Puste zurueck, bis die Mindesterholung erreicht ist.
 *
 * REIN UND DETERMINISTISCH: nur Zahlen rein, neue Zustaende raus. Kein Zufall, keine Uhr, keine Prozessvariable, kein Import
 * aus der Arena. Die Arena-Motoren und die Wertung rufen dieses Modul in dieser Scheibe NICHT auf: kein Fingerabdruck-Wechsel.
 *
 * ABGRENZUNG UND BEGRIFFE: Basketball (`basketball-puste.ts`, `arena-engine/31-03-feldspiel-puste.js`,
 * `31-05-basketball-puste-defense.js`), Hockey (`FELDSPIEL_ART.hockey.puste`), TDM und Zeitfahren rechnen ihre eigene Puste und
 * bleiben unangetastet. Uebernommen sind nur Begriffe und Skala: Vorrat = basis + AUSDAUER x jeAusdauer (Hockey: 20 + 1,42 x
 * AUSDAUER, AUSDAUER 21 bis 75 gibt 50 bis 127), Erholung in Punkten je Sekunde (Hockey und Basketball 0,34), Netto-Modell
 * (die Erholung laeuft immer, Aktionen kosten obendrauf), „pause“ als Anteil, der zurueckkommt.
 *
 * WERTE DES SPIELERS: „Regeneration“ ist kein Attribut (so heisst nur die Bank-Erholung in `lib/fatigue`). Der Kern liest das
 * Attribut `stamina` (Staerke 0 bis 100, `PlayerGeneratorAttributes.stamina` in `lib/data/olyDataTypes.ts`) und rechnet daraus
 * die AUSDAUER des Spielers; Vorrat UND Erholung haengen an ihr (Wettessen-Vorschlag: „Ausdauer kommt aus Stamina“). Kommt
 * eine Disziplin mit eigenem AUSDAUER-Sub-Skill (Basketball: stamina 48, spirit 22, torment 18, speed 12), reicht sie dessen
 * Wert direkt als `ausdauer` herein, ohne den Kern zu aendern.
 *
 * ALLE ZAHLEN SIND STARTWERTE, nicht kalibriert: sie werden beim Andocken je Disziplin gemessen (Pp-Abweichung, rho) und dort
 * ueber `PusteParameter` angepasst; der Kern selbst bleibt unveraendert.
 */

/** Kennzahlen eines Puste-Rezepts. Je Disziplin darf ein eigenes Rezept (Spread auf `PUSTE_PARAMETER_STANDARD`) hereingereicht werden. */
export type PusteParameter = {
  /** Vorrat bei AUSDAUER 0 (Hockey-Skala: 20). */
  basis: number;
  /** Vorrat je AUSDAUER-Punkt (Hockey-Skala: 1,42). */
  jeAusdauer: number;
  /** Erholung je Sekunde bei AUSDAUER 50 (Hockey und Basketball: 0,34). */
  regenJeSek: number;
  /** Anteil, um den sich die Erholung zwischen AUSDAUER 0 und 100 spreizt (0,3: 0,85-fach bei 0 bis 1,15-fach bei 100 um die Mitte 50). */
  regenSpreizung: number;
  /** Faktor auf die Erholung, solange die Figur in der Pause ist („Verschnaufen“, Basketball: parkRegenMul). */
  pauseRegenMal: number;
  /** Anteil am Vorrat, ab dem die Pause endet (Mindesterholung); darunter bleibt sie. */
  pauseEndeAnteil: number;
  /** Anzeige: ab diesem Anteil heisst der Balken „knapp“ (Basketball: 0,30; Hockey-Ticker: 0,25). */
  knappAnteil: number;
  /** Anzeige: ab diesem Anteil (und darueber) heisst der Balken „voll“. */
  vollAnteil: number;
};

export const PUSTE_PARAMETER_STANDARD: Readonly<PusteParameter> = Object.freeze({
  basis: 20,
  jeAusdauer: 1.42,
  regenJeSek: 0.34,
  regenSpreizung: 0.3,
  pauseRegenMal: 1.5,
  pauseEndeAnteil: 0.25,
  knappAnteil: 0.3,
  vollAnteil: 0.75,
});

/** Zustand je Spieler. Nie veraendern; jede Funktion gibt einen neuen Zustand (oder denselben, wenn nichts passiert). */
export type PusteZustand = {
  /** Aktueller Vorrat, 0 bis `max`. */
  vorrat: number;
  /** Vorrat bei vollem Atem (aus der AUSDAUER des Spielers). */
  max: number;
  /** true = Pause: keine Aktion, bis die Mindesterholung erreicht ist. */
  pause: boolean;
};

/** Die Spielerwerte, die der Kern kennt (Namen wie `PlayerGeneratorAttributes`). */
export type PusteSpielerWerte = { stamina?: number | null };

/** Die Stufen des Balkens, von leer nach voll; „pause“ geht vor jeder Stufe. */
export type PusteStufe = "pause" | "leer" | "knapp" | "mittel" | "voll";

export type PusteAnzeige = {
  /** 0 bis 1, Fuellung des Balkens. */
  anteil: number;
  /** Ganze Prozent, 0 bis 100. */
  prozent: number;
  stufe: PusteStufe;
  /** Farbstufe fuer den Balken: gruen, gelb, rot oder grau (Pause). */
  farbe: "gruen" | "gelb" | "rot" | "grau";
  /** Beschriftung fuer Balken und Ticker. */
  text: string;
};

function begrenze(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}

/** Nicht endliche oder fehlende Werte zaehlen als 50 (wie `R2.AUSDAUER||50` im Motor); gueltig ist 0 bis 100. */
function sauber(ausdauer: number | null | undefined): number {
  return typeof ausdauer === "number" && Number.isFinite(ausdauer) ? begrenze(ausdauer, 0, 100) : 50;
}

/** AUSDAUER des Spielers (0 bis 100) aus seinen Attributen: heute allein `stamina`. */
export function ausdauerAusWerten(werte: PusteSpielerWerte | null | undefined): number {
  return sauber(werte ? werte.stamina : null);
}

/** Vorrat bei vollem Atem. Hockey-Skala: AUSDAUER 21 gibt 50, AUSDAUER 75 gibt 127. */
export function pusteMaxVon(ausdauer: number | null | undefined, p: PusteParameter = PUSTE_PARAMETER_STANDARD): number {
  return Math.max(1, Math.round(p.basis + sauber(ausdauer) * p.jeAusdauer));
}

/** Erholung in Punkten je Sekunde (ausserhalb der Pause): 0,34 bei AUSDAUER 50, mehr bei hoher, weniger bei niedriger AUSDAUER. */
export function pusteErholungJeSek(ausdauer: number | null | undefined, p: PusteParameter = PUSTE_PARAMETER_STANDARD): number {
  const mitte = (sauber(ausdauer) - 50) / 50;
  return p.regenJeSek * (1 + p.regenSpreizung * mitte);
}

/** Neuer Spieler: voller Atem, keine Pause. */
export function erzeugePuste(ausdauer: number | null | undefined, p: PusteParameter = PUSTE_PARAMETER_STANDARD): PusteZustand {
  const max = pusteMaxVon(ausdauer, p);
  return { vorrat: max, max, pause: false };
}

/** Ob die Figur jetzt eine Aktion ausfuehren darf (nicht in der Pause). */
export function darfAktion(zustand: PusteZustand): boolean {
  return !zustand.pause;
}

/**
 * Eine Aktion kostet Puste. Reicht der Vorrat nicht ganz, wird die Aktion noch ausgefuehrt und der Vorrat geht auf 0: leer
 * heisst Pause. In der Pause kostet nichts etwas und es geschieht nichts (derselbe Zustand kommt zurueck); wer wissen will, ob
 * die Aktion klappt, fragt vorher `darfAktion`. Negative oder nicht endliche Kosten zaehlen als 0.
 */
export function kosteAktion(zustand: PusteZustand, kosten: number): PusteZustand {
  if (zustand.pause) return zustand;
  const k = Number.isFinite(kosten) && kosten > 0 ? kosten : 0;
  if (k === 0) return zustand;
  const vorrat = Math.max(0, zustand.vorrat - k);
  return { vorrat, max: zustand.max, pause: vorrat <= 0 };
}

/**
 * Erholung ueber `dtSek` Sekunden (Netto-Modell: laeuft immer, auch mit Aktionen im selben Schritt). Erholung in Punkten je
 * Sekunde kommt aus `pusteErholungJeSek(ausdauer)`; in der Pause mal `pauseRegenMal`. Die Pause endet, sobald der Vorrat
 * `pauseEndeAnteil` des Maximums erreicht hat.
 */
export function erholeSchritt(
  zustand: PusteZustand,
  dtSek: number,
  ausdauer: number | null | undefined,
  p: PusteParameter = PUSTE_PARAMETER_STANDARD,
): PusteZustand {
  if (!(Number.isFinite(dtSek) && dtSek > 0)) return zustand;
  const je = pusteErholungJeSek(ausdauer, p) * (zustand.pause ? p.pauseRegenMal : 1);
  const vorrat = Math.min(zustand.max, zustand.vorrat + je * dtSek);
  const pause = zustand.pause && vorrat < zustand.max * p.pauseEndeAnteil;
  if (vorrat === zustand.vorrat && pause === zustand.pause) return zustand;
  return { vorrat, max: zustand.max, pause };
}

/** Anteil des Vorrats am Maximum, 0 bis 1. */
export function pusteAnteil(zustand: PusteZustand): number {
  return zustand.max > 0 ? begrenze(zustand.vorrat / zustand.max, 0, 1) : 1;
}

/** Puste-Balken: Anteil, Stufe, Farbe und Text. Reine Anzeige, bewegt keine Wertung. */
export function pusteAnzeige(zustand: PusteZustand, p: PusteParameter = PUSTE_PARAMETER_STANDARD): PusteAnzeige {
  const anteil = pusteAnteil(zustand);
  const prozent = Math.round(anteil * 100);
  if (zustand.pause) return { anteil, prozent, stufe: "pause", farbe: "grau", text: `Pause, atmet durch (${prozent} %)` };
  if (zustand.vorrat <= 0) return { anteil, prozent, stufe: "leer", farbe: "rot", text: "Puste leer" };
  if (anteil < p.knappAnteil) return { anteil, prozent, stufe: "knapp", farbe: "rot", text: `Puste knapp (${prozent} %)` };
  if (anteil < p.vollAnteil) return { anteil, prozent, stufe: "mittel", farbe: "gelb", text: `Puste ${prozent} %` };
  return { anteil, prozent, stufe: "voll", farbe: "gruen", text: `Puste ${prozent} %` };
}
