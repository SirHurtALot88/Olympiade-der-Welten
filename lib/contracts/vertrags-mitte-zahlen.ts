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
