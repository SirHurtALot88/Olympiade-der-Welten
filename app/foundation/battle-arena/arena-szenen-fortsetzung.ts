/**
 * SZENEN-FORTSETZUNG HINTER DER ARENA-LEINWAND (29.11., docs/design/arena-vollflaeche-29-11.md).
 *
 * Chris 29.11. zur Aufnahme Mockup | App (Zeitfahren, 1920): „rechts ist zu viel ungenutzter Platz — entweder müssen die
 * Spieler-Scores einblendbar sein ÜBER dem Bild, was gerendert wird, oder so sein, dass man wenigstens die ganze Breite und
 * Höhe ausnutzt.“
 *
 * Die Motor-Leinwand hat ein festes Seitenverhältnis (1240:470, Motor-Koordinaten = Wertung, s. CLAUDE.md
 * „Wertungs-Fingerabdruck“). Im HUD-Modus steht sie über die volle Bühnenbreite; was darüber und darunter bleibt (dort
 * liegen Stand, Band und Top-3-/Bedienleiste als Overlay), füllt diese Fortsetzung: eine leise, unscharfe Spiegelung der
 * Szene an ihren Rändern (Himmel geht weiter nach oben, Boden/Bande nach unten), abgedunkelt nach außen. Seit 23.12. ohne
 * Kante: die Abdunkelung beginnt am Bildrand bei null, und die Leinwand blendet weich in die Fortsetzung aus (CSS). Kein schwarzer
 * Letterbox-Rand, kein Verzerren, kein Beschneiden des Spielfelds.
 *
 * Reine Anzeige: liest nur die fertig gezeichnete Leinwand (drawImage), schreibt nichts in den Motor.
 */

export type Rechteck = { x: number; y: number; w: number; h: number };

export type FortsetzungsPlan = {
  /** Bild (Leinwand) im Puffer der Fortsetzung. */
  bild: Rechteck;
  /** Streifen ringsum, die gespiegelt gefüllt werden (Höhe bzw. Breite 0 = kein Streifen). */
  oben: number;
  unten: number;
  links: number;
  rechts: number;
};

/**
 * Lage der Leinwand im (verkleinerten) Puffer der Fortsetzung und die Streifen ringsum.
 * `rahmen` = Größe der Fläche (CSS-px), `bild` = Leinwand relativ zur Fläche (CSS-px), `faktor` = Puffer/CSS.
 */
export function planeFortsetzung(rahmen: { w: number; h: number }, bild: Rechteck, faktor: number): FortsetzungsPlan {
  const pw = Math.max(1, Math.round(rahmen.w * faktor));
  const ph = Math.max(1, Math.round(rahmen.h * faktor));
  const x = Math.max(0, Math.min(pw, bild.x * faktor));
  const y = Math.max(0, Math.min(ph, bild.y * faktor));
  const w = Math.max(0, Math.min(pw - x, bild.w * faktor));
  const h = Math.max(0, Math.min(ph - y, bild.h * faktor));
  return { bild: { x, y, w, h }, oben: y, unten: Math.max(0, ph - y - h), links: x, rechts: Math.max(0, pw - x - w) };
}

/** Kantenlänge (CSS-px) eines Pufferpixels der Fortsetzung: grob genügt, sie wird ohnehin unscharf gezeigt. */
export const FORTSETZUNG_PIXEL = 3;

/**
 * Malt die Fortsetzung in `ziel` (Puffer = Rahmen / FORTSETZUNG_PIXEL). `quelle` ist die Motor-Leinwand, `bild` ihre
 * Lage relativ zum Rahmen (CSS-px). `zwischen` ist eine kleine Hilfsleinwand (wird wiederverwendet).
 */
export function maleFortsetzung(
  ziel: HTMLCanvasElement,
  quelle: HTMLCanvasElement,
  rahmen: { w: number; h: number },
  bild: Rechteck,
  zwischen: HTMLCanvasElement,
): boolean {
  if (!(rahmen.w > 0 && rahmen.h > 0 && bild.w > 4 && bild.h > 4)) return false;
  const faktor = 1 / FORTSETZUNG_PIXEL;
  const plan = planeFortsetzung(rahmen, bild, faktor);
  const pw = Math.max(1, Math.round(rahmen.w * faktor));
  const ph = Math.max(1, Math.round(rahmen.h * faktor));
  if (ziel.width !== pw) ziel.width = pw;
  if (ziel.height !== ph) ziel.height = ph;
  const ctx = ziel.getContext("2d");
  if (!ctx) return false;
  // Szene einmal klein abgreifen (die 5-Argument-Form nimmt den ganzen Bildpuffer, egal wie scharf der Motor zeichnet).
  const zw = Math.max(8, Math.round(plan.bild.w));
  const zh = Math.max(4, Math.round(plan.bild.h));
  if (zwischen.width !== zw) zwischen.width = zw;
  if (zwischen.height !== zh) zwischen.height = zh;
  const zc = zwischen.getContext("2d");
  if (!zc) return false;
  try {
    zc.drawImage(quelle, 0, 0, zw, zh);
  } catch {
    return false;
  }
  const { x, y, w, h } = plan.bild;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  // Grund: die ganze Szene über die Fläche gezogen (deckt Ecken und alles, was die Spiegel nicht erreichen).
  ctx.drawImage(zwischen, 0, 0, pw, ph);
  // 22.12.: unter der Leinwand selbst deckungsgleich -- die Fläche steht per CSS um 4 % vergrößert (gegen den Unschärfe-Saum),
  // dadurch schaut ein Streifen dieses Bereichs über die Leinwand hinaus; mit der gestreckten Grundfarbe war das eine harte, helle Kante.
  ctx.drawImage(zwischen, x, y, w, h);
  // Spiegel an den vier Kanten: was direkt an der Leinwand liegt, setzt sie ohne Naht fort.
  const spiegel = (band: number, rand: "o" | "u" | "l" | "r") => {
    if (band < 0.5) return;
    ctx.save();
    if (rand === "o" || rand === "u") {
      const quellHoehe = Math.min(zh, (band / Math.max(1, h)) * zh);
      const kante = rand === "o" ? y : y + h;
      ctx.setTransform(1, 0, 0, -1, 0, 2 * kante);
      if (rand === "o") ctx.drawImage(zwischen, 0, 0, zw, quellHoehe, x, kante, w, band);
      else ctx.drawImage(zwischen, 0, zh - quellHoehe, zw, quellHoehe, x, kante - band, w, band);
    } else {
      const quellBreite = Math.min(zw, (band / Math.max(1, w)) * zw);
      const kante = rand === "l" ? x : x + w;
      ctx.setTransform(-1, 0, 0, 1, 2 * kante, 0);
      if (rand === "l") ctx.drawImage(zwischen, 0, 0, quellBreite, zh, kante, y, band, h);
      else ctx.drawImage(zwischen, zw - quellBreite, 0, quellBreite, zh, kante - band, y, band, h);
    }
    ctx.restore();
  };
  spiegel(plan.oben, "o");
  spiegel(plan.unten, "u");
  spiegel(plan.links, "l");
  spiegel(plan.rechts, "r");
  // Nach außen abdunkeln: die Fortsetzung ist Kulisse, nicht Spielfeld (und HUD-Tafeln bleiben lesbar).
  const dunkel = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    // Am Bildrand keine Stufe in der Helligkeit (sonst sieht man dort eine Kante).
    g.addColorStop(0, "rgba(6,8,12,0)");
    g.addColorStop(0.35, "rgba(6,8,12,0.2)");
    g.addColorStop(1, "rgba(6,8,12,0.72)");
    ctx.fillStyle = g;
    ctx.fillRect(rx, ry, rw, rh);
  };
  if (plan.oben >= 0.5) dunkel(0, y, 0, 0, 0, 0, pw, y);
  if (plan.unten >= 0.5) dunkel(0, y + h, 0, ph, 0, y + h, pw, ph - y - h);
  if (plan.links >= 0.5) dunkel(x, 0, 0, 0, 0, y, x, h);
  if (plan.rechts >= 0.5) dunkel(x + w, 0, pw, 0, x + w, y, pw - x - w, h);
  return true;
}
