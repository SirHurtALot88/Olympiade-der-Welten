/**
 * Die drei Zusätze der neuen Taktikseite (02.01., Chris' Antwort dazu steht noch aus): jeder ist hier einzeln abschaltbar.
 * Reine Anzeige und Bedienung, keine Regel und keine Wertung.
 */
export const TAKTIK_ZUSAETZE = {
  /** Eine Zeile unter dem Kader, wenn ein Tausch zwischen den beiden Disziplinen deutlich mehr bringt als er kostet. */
  tauschtipp: true,
  /** Der Balken oben zeigt schon beim Zeigen, was der gewählte Spieler auf dem Platz bringen würde. */
  balkenVorschau: true,
  /** Klein am gelben Knopf: „2 Plätze frei“. */
  plaetzeFreiAmKnopf: true,
} as const;

export function plaetzeFreiText(frei: number): string | undefined {
  if (!TAKTIK_ZUSAETZE.plaetzeFreiAmKnopf || frei <= 0) return undefined;
  return frei === 1 ? "1 Platz frei" : `${frei} Plätze frei`;
}
