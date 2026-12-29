/**
 * Wo steht welches Wappen? Jedes Wappen will an seinen Wunschplatz (über dem Zeichen des Heimatorts). Die Wappen werden
 * nacheinander gesetzt und rücken so weit nach außen, bis sie KEIN anderes Wappen verdecken (harte Regel). Schilder und
 * Ortszeichen sind weiche Hindernisse: lieber etwas weiter weg als darauf.
 */
export type WappenWunsch = { id: string; x: number; y: number; r: number };
export type Kasten = { x: number; y: number; b: number; h: number; gewicht?: number };
export type Flaeche = { breite: number; hoehe: number };

/** Luft zwischen zwei Wappen, als Anteil des kleineren Radius. */
const LUFT = 0.15;
const WINKEL = 24;

function deckung(x: number, y: number, r: number, k: Kasten): number {
  const bx = Math.max(0, Math.min(x + r, k.x + k.b) - Math.max(x - r, k.x));
  const by = Math.max(0, Math.min(y + r, k.y + k.h) - Math.max(y - r, k.y));
  return (bx * by) / (4 * r * r);
}

/** Reihenfolge = Vorrang: das erste Wappen bekommt seinen Wunschplatz am sichersten. */
export function legeWappen(wuensche: readonly WappenWunsch[], hindernisse: readonly Kasten[], flaeche: Flaeche): Map<string, { x: number; y: number }> {
  const gelegt: Array<{ x: number; y: number; r: number }> = [];
  const lage = new Map<string, { x: number; y: number }>();
  for (const w of wuensche) {
    let beste: { x: number; y: number; kosten: number } | null = null;
    // Ringe um den Wunschplatz; sobald ein Ring weiter weg ist als die beste Lösung kostet, ist Schluss.
    for (let ring = 0; ring <= 60; ring += 1) {
      const weg = ring * w.r * 0.35;
      if (beste && weg / w.r >= beste.kosten) break;
      for (let i = 0; i < (ring === 0 ? 1 : WINKEL); i += 1) {
        // Beginnt oben und wechselt nach links und rechts.
        const seite = i % 2 === 0 ? 1 : -1;
        const winkel = -Math.PI / 2 + seite * Math.ceil(i / 2) * ((2 * Math.PI) / WINKEL);
        const x = w.x + Math.cos(winkel) * weg;
        const y = w.y + Math.sin(winkel) * weg;
        if (x < w.r || y < w.r || x > flaeche.breite - w.r || y > flaeche.hoehe - w.r) continue;
        if (gelegt.some((g) => Math.hypot(g.x - x, g.y - y) < g.r + w.r + LUFT * Math.min(g.r, w.r))) continue;
        const kosten = weg / w.r + hindernisse.reduce((summe, k) => summe + (k.gewicht ?? 4) * deckung(x, y, w.r, k), 0);
        if (!beste || kosten < beste.kosten) beste = { x, y, kosten };
      }
    }
    const platz = beste ?? { x: w.x, y: w.y };
    gelegt.push({ x: platz.x, y: platz.y, r: w.r });
    lage.set(w.id, { x: platz.x, y: platz.y });
  }
  return lage;
}
