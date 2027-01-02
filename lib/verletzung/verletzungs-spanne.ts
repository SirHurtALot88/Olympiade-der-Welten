/**
 * VERLETZUNGSDAUER ALS SPANNE (Chris 02.01.: „statt 16 Spieltage Pause, dass gesagt wird 12 bis 20; je näher man dem Ende kommt, desto genauer;
 * mit guter Behandlung eher am unteren Ende“). REINE ANZEIGE: die gebuchte Dauer, der Wurf und die Sperre bleiben unberührt.
 *
 * Die Spanne steht je Verletzung fest (aus ihrem Schlüssel, kein Zufall zur Laufzeit) und wird mit der Zeit nur enger: die untere Grenze steigt nie
 * wieder ab, die obere nie wieder an, und die echte Dauer liegt immer darin. Kurze Verletzungen und die letzten Spieltage sind genau.
 */

/** Bis zu dieser Dauer bzw. Restdauer steht die genaue Zahl. `@stellschraube` */
export const SPANNE_GENAU_BIS = 3;
/** Breite der Anfangs-Spanne als Anteil der Dauer (16 Spieltage -> 8, also z. B. 12 bis 20). `@stellschraube` */
export const SPANNE_BREITE_ANTEIL = 0.5;
/** Je Reha-Stufe rückt die echte Dauer weiter ans untere Ende (Stufe 5: nur noch in den unteren 40 %). `@stellschraube` */
export const SPANNE_REHA_JE_STUFE = 0.12;

export type Spanne = { min: number; max: number };

function los(schluessel: string): number {
  let h = 2166136261;
  for (let i = 0; i < schluessel.length; i += 1) h = Math.imul(h ^ schluessel.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Restdauer als Spanne.
 * @param dauer gebuchte Gesamtdauer in Spieltagen
 * @param vergangen davon schon verpasste Spieltage
 */
export function restSpanne(input: { dauer: number; vergangen: number; schluessel: string; rehaStufe?: number }): Spanne {
  const dauer = Math.max(1, Math.round(input.dauer));
  const vergangen = Math.max(0, Math.min(dauer - 1, Math.round(input.vergangen)));
  const rest = dauer - vergangen;
  if (dauer <= SPANNE_GENAU_BIS || rest <= SPANNE_GENAU_BIS) return { min: rest, max: rest };
  const breite = Math.max(2, Math.round(dauer * SPANNE_BREITE_ANTEIL));
  const stufe = Math.max(0, Math.min(5, input.rehaStufe ?? 0));
  // Abstand der echten Dauer von der unteren Anfangsgrenze.
  const unten = Math.min(dauer - 1, Math.round(los(input.schluessel) * (1 - stufe * SPANNE_REHA_JE_STUFE) * breite));
  const oben = breite - unten;
  const anteil = vergangen / dauer;
  const min = dauer - unten + Math.floor(unten * anteil) - vergangen;
  const max = dauer + oben - Math.floor(oben * anteil) - vergangen;
  return { min: Math.max(1, min), max };
}

const tage = (n: number) => (n === 1 ? "Spieltag" : "Spieltage");

/** „12 bis 20 Spieltage“ bzw. genau „2 Spieltage“. */
export function spanneText(s: Spanne): string {
  return s.min === s.max ? `${s.min} ${tage(s.min)}` : `${s.min} bis ${s.max} ${tage(s.max)}`;
}

/** Wie `spanneText`, im Dativ: „in 12 bis 20 Spieltagen“. */
export function spanneDativ(s: Spanne): string {
  return s.min === 1 && s.max === 1 ? "1 Spieltag" : `${spanneText(s)}n`;
}
