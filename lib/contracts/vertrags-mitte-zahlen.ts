/** Zahlen der Vertrags-Mitte (`docs/regeln/vertrags-mitte.md`), eigene Datei ohne Importe: sonst zieht `gehaltsmasse.ts` die Datenbank in die Oberfläche. */
export const VERTRAGS_MITTE = {
  /** Kaderplaetze nach Marktwert, die frueh drankommen (die Leistungstraeger des Laufzeit-Plans). */
  STERN_RANG: 6,
  /** Fenster der fruehen Pruefung als Anteil der Spieltage (bei 20: Spieltag 4 bis 6, „nach ein paar Disziplinen“). */
  STERN_VON: 0.2,
  STERN_BIS: 0.3,
  /** Alle anderen folgen nach den Sternen bis hier (bei 20: Spieltag 7 bis 9): vor der Mitte auf der Liste, nicht alles an einem Spieltagsabschluss. */
  REST_BIS: 0.45,
  /** Ersatz muss mindestens so viel Marktwert haben (Anteil am Abgang): bei den Leistungstraegern mehr. */
  ERSATZ_MW_KERN: 0.75,
  ERSATZ_MW_REST: 0.5,
  /** Ergaenzungsspieler gehen erst, wenn der freie Ersatz mindestens so viel Marktwert hat wie sie. */
  ERSATZ_MW_BESSER: 1,
  /** Ersatz darf hoechstens so viel mehr Gehalt verlangen als der Abgang heute bekommt. */
  ERSATZ_GEHALT_FAKTOR: 1.25,
} as const;

// Die Spieltags-Rechnung liegt hier, weil auch die Transferliste im Browser sie braucht (ueber `stars-halten.ts`).
/** Der Spieltag (Zahl gebuchter Spieltage), an dem endgueltig entschieden wird: die Saisonmitte, direkt vor dem Fenster. */
export function entscheidungsSpieltag(gesamt: number): number {
  return Math.max(2, Math.floor(gesamt / 2));
}

/** Erste Pruefung je Spieler: Sterne frueh, alle anderen kurz danach. `rang` 1 = hoechster Marktwert im Kader. */
export function pruefSpieltagBisMitte(rang: number, kaderGroesse: number, gesamt: number): number {
  const mitte = entscheidungsSpieltag(gesamt);
  const von = Math.min(mitte, Math.max(2, Math.round(gesamt * VERTRAGS_MITTE.STERN_VON)));
  const sternBis = Math.min(mitte, Math.max(von, Math.round(gesamt * VERTRAGS_MITTE.STERN_BIS)));
  if (rang <= VERTRAGS_MITTE.STERN_RANG) {
    const platz = (Math.max(1, rang) - 1) / VERTRAGS_MITTE.STERN_RANG;
    return von + Math.floor(platz * (sternBis - von + 1));
  }
  const restVon = Math.min(mitte, sternBis + 1);
  const restBis = Math.min(mitte, Math.max(restVon, Math.round(gesamt * VERTRAGS_MITTE.REST_BIS)));
  const uebrige = Math.max(1, kaderGroesse - VERTRAGS_MITTE.STERN_RANG, rang - VERTRAGS_MITTE.STERN_RANG);
  const platz = (rang - VERTRAGS_MITTE.STERN_RANG - 1) / uebrige;
  return restVon + Math.floor(platz * (restBis - restVon + 1));
}
