/** Kleine Anzeige-Helfer der Seite „Heute“ (deutsche Zahlen, Vorzeichen mit Minuszeichen). */
export const eur = (n: number): string => `${n.toFixed(2).replace(".", ",")} €`;
export const sgn = (n: number): string => (n > 0 ? "+" : "−");
/** Bruch als Prozent mit Vorzeichen: 0,31 → „+31 %“. */
export const pctText = (p: number): string => `${sgn(p)}${Math.round(Math.abs(p) * 100)} %`;
export const dm = (d: string): string => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;
