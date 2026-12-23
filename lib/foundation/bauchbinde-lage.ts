/**
 * MELDUNG UNTEN RECHTS WEICHT KNÖPFEN AUS (23.12., Fund: auf dem Draft-Ergebnis lag sie über „Weiter“ und „Zum Transfermarkt“).
 * Liegt die Meldung auf einem Knopf, rückt sie über ihn; reine Rechnung, die Maße kommen aus dem DOM.
 */
export type Flaeche = { x: number; y: number; w: number; h: number };

const LUFT = 8;
/** Höher als bis hierhin (Anteil des Fensters) rückt sie nicht: dann bleibt sie lieber unten. */
const HOECHSTENS = 0.6;

const trifft = (a: Flaeche, b: Flaeche) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function bauchbindeAbstandUnten(
  meldung: { rechts: number; unten: number; w: number; h: number },
  knoepfe: readonly Flaeche[],
  vw: number,
  vh: number,
): number {
  let unten = meldung.unten;
  for (let runde = 0; runde < 8; runde += 1) {
    const flaeche = { x: vw - meldung.rechts - meldung.w, y: vh - unten - meldung.h, w: meldung.w, h: meldung.h };
    const treffer = knoepfe.filter((k) => trifft(flaeche, k));
    if (treffer.length === 0) return unten;
    unten = vh - Math.min(...treffer.map((k) => k.y)) + LUFT;
    if (unten + meldung.h > vh * HOECHSTENS) return meldung.unten;
  }
  return meldung.unten;
}
