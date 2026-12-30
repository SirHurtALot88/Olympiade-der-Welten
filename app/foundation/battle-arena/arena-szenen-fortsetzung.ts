/**
 * SZENEN-FORTSETZUNG HINTER DER ARENA-LEINWAND (29.11., docs/design/arena-vollflaeche-29-11.md).
 *
 * Chris 29.11. zur Aufnahme Mockup | App (Zeitfahren, 1920): „rechts ist zu viel ungenutzter Platz — entweder müssen die
 * Spieler-Scores einblendbar sein ÜBER dem Bild, was gerendert wird, oder so sein, dass man wenigstens die ganze Breite und
 * Höhe ausnutzt.“
 *
 * Die Motor-Leinwand hat ein festes Seitenverhältnis (1240:470, Motor-Koordinaten = Wertung, s. CLAUDE.md
 * „Wertungs-Fingerabdruck“). Im HUD-Modus steht sie über die volle Bühnenbreite; was darüber und darunter bleibt (dort
 * liegen Stand, Band und Top-3-/Bedienleiste als Overlay), füllt diese Fortsetzung: eine leise, unscharfe Fortsetzung der
 * Szene an ihren Rändern (oben und seitlich gespiegelt, unten läuft der Boden weiter), abgedunkelt nach außen. Seit 23.12. ohne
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
/** Hoehe (Pufferpixel) des Leinwand-Randstreifens, der unten weiterlaeuft. */
const UNTEN_QUELLE_PUFFER = 2;
/** Strecke (Pufferpixel), auf der die Fortsetzung unten fast ganz dunkel wird. */
const UNTEN_DUNKEL_PUFFER = 24;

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
  // Traegt die Leinwand oben eine eigene Kopfleiste (Hockey-Penaltyschiessen, Anteil der Hoehe), gehoert sie nicht in die
  // Fortsetzung, sonst steht sie darueber verschwommen ein zweites Mal: der Streifen darunter wird gespiegelt darueber gelegt.
  const kopf = Math.min(zh >> 1, Math.ceil((Number(quelle.dataset?.fortsetzungOhneKopf) || 0) * zh));
  if (kopf > 0) {
    zc.save();
    zc.setTransform(1, 0, 0, -1, 0, 2 * kopf);
    zc.drawImage(zwischen, 0, kopf, zw, kopf, 0, kopf, zw, kopf);
    zc.restore();
  }
  const { x, y, w, h } = plan.bild;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  // Ruhige Fortsetzung (Mauersturm, 30.12.): oben nur die Himmelsfarbe, unten nur die Wiesenfarbe, keine Spiegelung von
  // Fahnen, Figuren und Schildern. Die Randzeile wird auf wenige Punkte gemittelt und weich gestreckt.
  if (quelle.dataset?.fortsetzungRuhig) {
    const probe = zwischen.ownerDocument.createElement("canvas");
    probe.width = 6;
    probe.height = 1;
    const pc = probe.getContext("2d");
    if (!pc) return false;
    const band = (quellY: number, zielY: number, hoehe: number) => {
      pc.clearRect(0, 0, 6, 1);
      pc.imageSmoothingQuality = "high";
      pc.drawImage(zwischen, 0, quellY, zw, 2, 0, 0, 6, 1);
      ctx.drawImage(probe, 0.5, 0, 5, 1, 0, zielY, pw, hoehe);
    };
    const mitte = Math.round(y + h / 2);
    band(0, 0, mitte);
    band(zh - 2, mitte, ph - mitte);
    ctx.drawImage(zwischen, x, y, w, h);
    const schatten = ctx.createLinearGradient(0, y, 0, 0);
    schatten.addColorStop(0, "rgba(6,8,12,0)");
    schatten.addColorStop(1, "rgba(6,8,12,0.5)");
    ctx.fillStyle = schatten;
    ctx.fillRect(0, 0, pw, y);
    ctx.fillStyle = "rgba(6,8,12,0.35)";
    ctx.fillRect(0, y + h, pw, Math.max(0, ph - y - h));
    return true;
  }
  // Grund: die ganze Szene über die Fläche gezogen (deckt Ecken und alles, was die Spiegel nicht erreichen).
  ctx.drawImage(zwischen, 0, 0, pw, ph);
  // 22.12.: unter der Leinwand selbst deckungsgleich -- die Fläche steht per CSS um 4 % vergrößert (gegen den Unschärfe-Saum),
  // dadurch schaut ein Streifen dieses Bereichs über die Leinwand hinaus; mit der gestreckten Grundfarbe war das eine harte, helle Kante.
  ctx.drawImage(zwischen, x, y, w, h);
  // Spiegel oben, links und rechts: was direkt an der Leinwand liegt, setzt sie ohne Naht fort.
  const spiegel = (band: number, rand: "o" | "l" | "r") => {
    if (band < 0.5) return;
    ctx.save();
    if (rand === "o") {
      const quellHoehe = Math.min(zh, (band / Math.max(1, h)) * zh);
      ctx.setTransform(1, 0, 0, -1, 0, 2 * y);
      ctx.drawImage(zwischen, 0, 0, zw, quellHoehe, x, y, w, band);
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
  // Unten NUR AUS DEM BODEN (23.12.): gespiegelt standen dort Schilder und Balken der Leinwand ein zweites Mal. Stattdessen
  // laeuft ihr unterster, schmaler Randstreifen nach unten weiter.
  if (plan.unten >= 0.5) {
    const streifen = Math.min(zh, UNTEN_QUELLE_PUFFER);
    ctx.drawImage(zwischen, 0, zh - streifen, zw, streifen, x, y + h, w, plan.unten);
  }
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
  // Unten stark abdunkeln (dort liegt ohnehin die Rangleiste), so faellt auch nahe am Rand nichts Doppeltes auf.
  if (plan.unten >= 0.5) {
    // Feste Tiefe statt Anteil: bei hohen Fenstern (1710x1112) liefe der Randstreifen sonst als helle Schlieren weit nach unten.
    const g = ctx.createLinearGradient(0, y + h, 0, y + h + UNTEN_DUNKEL_PUFFER);
    g.addColorStop(0, "rgba(6,8,12,0)");
    g.addColorStop(0.3, "rgba(6,8,12,0.7)");
    g.addColorStop(1, "rgba(6,8,12,0.95)");
    ctx.fillStyle = g;
    ctx.fillRect(0, y + h, pw, ph - y - h);
  }
  if (plan.links >= 0.5) dunkel(x, 0, 0, 0, 0, y, x, h);
  if (plan.rechts >= 0.5) dunkel(x + w, 0, pw, 0, x + w, y, pw - x - w, h);
  return true;
}
