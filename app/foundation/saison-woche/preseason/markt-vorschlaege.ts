/**
 * Welche Spieler die Assistentin in Preseason Woche 2 vorschlägt: höchstens drei, die man ZUSAMMEN bezahlen kann
 * (Ablöse, Handgeld, Gehalt, Kaderplatz) und die möglichst verschiedene Disziplinen heben. Keiner frisst allein mehr als die
 * Hälfte des freien Gehalts: das ist nur eine Vorsicht beim Vorschlagen, kein Deckel beim Kaufen. Reine Rechnung; ob ein einzelner Kauf
 * erlaubt ist, entscheidet vorher die Freigabe-Prüfung des Markts (`baueGeldFreigabe`).
 */
export type VorschlagKandidat<T> = {
  /** Ablöse. */
  fee: number;
  /** Einmaliges Handgeld. */
  handgeld: number;
  /** Gebuchtes Gehalt je Saison. */
  gehalt: number;
  /** Gewonnene Ränge je Disziplin (gleiche Reihenfolge für alle, nie unter 0). */
  plaetze: number[];
  daten: T;
};

export type VorschlagBudget = {
  /** Was für neue Gehälter frei ist (`Infinity` ohne Deckel). */
  gehaltFrei: number;
  /** Was für Ablösen frei ist (`Infinity` ohne Deckel). */
  transferFrei: number;
  /** Ablöse und Handgeld gehen aus der Kasse. */
  kasse: number;
  kaderPlaetze: number;
};

export type Vorschlag<T> = VorschlagKandidat<T> & {
  /** Die Disziplin, die auf der Karte steht: je Vorschlag eine andere, solange es geht. */
  disziplin: number;
};

/** So viel vom freien Gehalt darf ein einzelner Vorschlag höchstens wollen. */
const ANTEIL_JE_SPIELER = 0.5;
const TOLERANZ = 1e-9;
const VORAUSWAHL = 50;

const summe = (werte: number[]) => werte.reduce((a, b) => a + b, 0);

function passt<T>(wahl: VorschlagKandidat<T>[], budget: VorschlagBudget): boolean {
  return (
    wahl.length <= budget.kaderPlaetze &&
    summe(wahl.map((k) => k.gehalt)) <= budget.gehaltFrei + TOLERANZ &&
    summe(wahl.map((k) => k.fee)) <= budget.transferFrei + TOLERANZ &&
    summe(wahl.map((k) => k.fee + k.handgeld)) <= budget.kasse + TOLERANZ
  );
}

/** Je Disziplin zählt nur der Beste der Wahl: zwei Spieler für dieselbe Lücke bringen nicht doppelt. */
function abdeckung<T>(wahl: VorschlagKandidat<T>[]): number {
  const anzahl = wahl[0]?.plaetze.length ?? 0;
  let gesamt = 0;
  for (let d = 0; d < anzahl; d += 1) gesamt += Math.max(0, ...wahl.map((k) => k.plaetze[d] ?? 0));
  return gesamt;
}

export function waehleVorschlaege<T>(kandidaten: VorschlagKandidat<T>[], budget: VorschlagBudget, hoechstens = 3): Vorschlag<T>[] {
  const jeSpieler = budget.gehaltFrei * ANTEIL_JE_SPIELER;
  const bezahlbar = kandidaten.filter((k) => summe(k.plaetze) > 0 && k.gehalt <= jeSpieler + TOLERANZ && passt([k], budget));
  // Vorauswahl gegen die Rechenzeit: die stärksten und die mit dem meisten Sprung je Geld (sonst fehlen die günstigen).
  const jeGeld = (k: VorschlagKandidat<T>) => summe(k.plaetze) / (1 + k.gehalt + (k.fee + k.handgeld) / 2);
  const pool = [
    ...new Set([
      ...[...bezahlbar].sort((a, b) => summe(b.plaetze) - summe(a.plaetze)).slice(0, VORAUSWAHL),
      ...[...bezahlbar].sort((a, b) => jeGeld(b) - jeGeld(a)).slice(0, VORAUSWAHL),
    ]),
  ];

  let beste: VorschlagKandidat<T>[] = [];
  let besteNote = 0;
  const suche = (ab: number, wahl: VorschlagKandidat<T>[]) => {
    for (let i = ab; i < pool.length; i += 1) {
      const neu = [...wahl, pool[i]!];
      if (!passt(neu, budget)) continue;
      const wert = abdeckung(neu);
      // Jeder in der Wahl muss etwas beitragen, sonst ist er nur Füllung.
      const jederZaehlt = neu.length === 1 || neu.every((_, j) => abdeckung(neu.filter((__, x) => x !== j)) < wert);
      if (jederZaehlt) {
        const kosten = summe(neu.map((k) => k.gehalt + k.fee + k.handgeld));
        const note = wert + neu.length * 0.01 - kosten * 0.0001;
        if (note > besteNote) {
          besteNote = note;
          beste = neu;
        }
      }
      if (neu.length < hoechstens) suche(i + 1, neu);
    }
  };
  suche(0, []);

  const vergeben = new Set<number>();
  return [...beste]
    .sort((a, b) => summe(b.plaetze) - summe(a.plaetze))
    .map((k) => {
      const reihenfolge = k.plaetze.map((p, d) => ({ p, d })).sort((a, b) => b.p - a.p);
      const disziplin = (reihenfolge.find((e) => e.p > 0 && !vergeben.has(e.d)) ?? reihenfolge[0]!).d;
      vergeben.add(disziplin);
      return { ...k, disziplin };
    });
}
