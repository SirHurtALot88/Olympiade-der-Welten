/**
 * FORTSCHRITT DES KI-KAUFFENSTERS ZUM SAISONSTART: der Lauf meldet, wo er steht; wer zuhoert (der Hintergrundprozess
 * `scripts/saisonstart-kauflauf.ts`), setzt den Melder. Ohne Melder passiert nichts.
 */
export const SAISONSTART_KAUF_SCHRITTE = [
  "Klubs planen Budget, Gebäude und Training",
  "Klubs verkaufen Spieler",
  "Klubs leihen Geld und kaufen ein",
  "Kassensturz und Kontrolle",
  "Spielstand speichern",
] as const;

let melder: ((schritt: number) => void) | null = null;

export function setzeSaisonstartMelder(neu: ((schritt: number) => void) | null): void {
  melder = neu;
}

/** 1-basiert, Index in `SAISONSTART_KAUF_SCHRITTE`. */
export function meldeSaisonstartSchritt(schritt: number): void {
  melder?.(schritt);
}
