"use client";

import { createElement, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";

/**
 * Namen vollständig statt „…“ (Seiten-Wächter 14.12.): das Element behält seine Schrift und wird nur dann kleiner,
 * wenn der Text sonst gekappt würde (Breite oder Zeilenzahl). Untergrenze `mindest`; was dann noch nicht passt,
 * bleibt mit „…“ und dem Namen im Tooltip stehen. Reine Anzeige, ändert nichts am Spielstand.
 */
export type PassendTextProps = {
  as?: "span" | "b" | "strong" | "small" | "h2" | "h3";
  className?: string;
  style?: CSSProperties;
  /** Kleinster Schriftfaktor (1 = ursprüngliche Größe). */
  mindest?: number;
  /** Tooltip; Standard ist der Text selbst, wenn er ein String ist. */
  title?: string;
  /** Tooltip der Sicht (Aufstellung benutzt `data-bc-tip`). */
  "data-bc-tip"?: string;
  children: ReactNode;
};

const SCHRITT = 0.04;

type Auftrag = readonly [el: HTMLElement, mindest: number];

/** Auch für Stellen, die mehrere Namen gemeinsam verkleinern (beide gleich groß). */
export function passeAn(el: HTMLElement, mindest: number): void {
  passeAlleAn([[el, mindest]]);
}

/**
 * Viele Namen auf einmal, abwechselnd nur schreiben, dann nur lesen: Jeder Lesezugriff nach einem Schreibzugriff lässt den
 * Browser die ganze Seite neu vermessen. Einzeln nacheinander waren das auf Taktik und Transfermarkt Hunderte Vermessungen
 * (Sekunden beim Öffnen), gebündelt sind es höchstens so viele wie Verkleinerungsstufen.
 */
export function passeAlleAn(auftraege: readonly Auftrag[]): void {
  // Der Tooltip (`data-bc-tip`, ein ::after im Element) zählt beim Überfahren als Inhalt: ein Neuzeichnen in diesem Moment
  // hielt den Namen für gekappt und schrumpfte ihn (Fehler 22.12.). Für die Messung kurz wegnehmen.
  const tooltips = auftraege.map(([el]) => el.getAttribute("data-bc-tip"));
  try {
    for (const [i, [el]] of auftraege.entries()) {
      if (tooltips[i] !== null) el.removeAttribute("data-bc-tip");
      el.style.fontSize = "";
    }
    let offen = auftraege
      .map(([el, mindest]) => ({ el, mindest, gekappt: bauePruefung(el), basis: 0 }))
      .filter((a) => a.gekappt());
    for (const a of offen) a.basis = parseFloat(getComputedStyle(a.el).fontSize);
    offen = offen.filter((a) => Number.isFinite(a.basis) && a.basis > 0);
    for (let f = 1 - SCHRITT; offen.length > 0; f -= SCHRITT) {
      // Erst alle schreiben (wer unter seine Untergrenze käme, bekommt sie und scheidet aus), dann alle lesen.
      offen = offen.filter((a) => {
        const stufe = f >= a.mindest - 0.001;
        a.el.style.fontSize = `${(a.basis * (stufe ? f : a.mindest)).toFixed(2)}px`;
        return stufe;
      });
      offen = offen.filter((a) => a.gekappt());
    }
  } finally {
    for (const [i, [el]] of auftraege.entries()) {
      const tooltip = tooltips[i];
      if (tooltip != null) el.setAttribute("data-bc-tip", tooltip);
    }
  }
}

function bauePruefung(el: HTMLElement): () => boolean {
  // scrollWidth/clientWidth sind ganze Zahlen und übersehen Unterschiede unter einem Pixel; „…“ erscheint aber schon dort.
  // Darum zusätzlich die echte Textbreite (Range) gegen die Innenbreite des Elements.
  const stil = getComputedStyle(el);
  // Die Elementbreite ungerundet lesen: clientWidth rundet ab, dann gilt ein passender Text als gekappt.
  const rahmen = (parseFloat(stil.borderLeftWidth) || 0) + (parseFloat(stil.borderRightWidth) || 0);
  const innen = () =>
    el.getBoundingClientRect().width - rahmen - (parseFloat(stil.paddingLeft) || 0) - (parseFloat(stil.paddingRight) || 0);
  // Kursiv-Zugabe eines Kindes (`.bc-name`: padding rechts, gleich großer Minus-Rand) zählt nicht zur Textbreite,
  // sonst schrumpft jeder Name mit Link auf die Untergrenze (Fehler 22.12.).
  const ueberhang = () => {
    const kind = el.lastElementChild;
    return kind ? Math.max(0, -(parseFloat(getComputedStyle(kind).marginRight) || 0)) : 0;
  };
  const text = document.createRange();
  text.selectNodeContents(el);
  return () =>
    el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight || text.getBoundingClientRect().width - ueberhang() > innen() + 0.1;
}

/** Sammelstelle: was bis zum nächsten Aufruf von `spaeter` angemeldet wird, läuft in einem Zug. */
function sammler(spaeter: (lauf: () => void) => void) {
  const offen = new Map<HTMLElement, number>();
  let geplant = false;
  return (el: HTMLElement, mindest: number) => {
    offen.set(el, mindest);
    if (geplant) return;
    geplant = true;
    spaeter(() => {
      geplant = false;
      const auftraege = [...offen].filter(([element]) => element.isConnected);
      offen.clear();
      passeAlleAn(auftraege);
    });
  };
}

// Nach dem Neuzeichnen: noch vor dem Bild, aber erst wenn alle Namen dieses Durchgangs angemeldet sind.
const nachDemZeichnen = sammler((lauf) => queueMicrotask(lauf));
// Größenänderung oder nachgeladene Schrift: gesammelt im nächsten Bild.
const imNaechstenBild = sammler((lauf) => requestAnimationFrame(lauf));

export function PassendText({ as = "span", className, style, mindest = 0.72, title, children, "data-bc-tip": bcTip }: PassendTextProps) {
  const ref = useRef<HTMLElement | null>(null);

  // Ohne Abhängigkeiten: Inhalt oder Stil können sich mit jedem Neuzeichnen ändern.
  useLayoutEffect(() => {
    if (ref.current) nachDemZeichnen(ref.current, mindest);
  });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let aktiv = true;
    const neu = () => {
      if (aktiv) imNaechstenBild(el, mindest);
    };
    const beobachtet = el.parentElement;
    const ro = typeof ResizeObserver !== "undefined" && beobachtet ? new ResizeObserver(neu) : null;
    if (ro && beobachtet) ro.observe(beobachtet);
    void document.fonts?.ready.then(neu);
    return () => {
      aktiv = false;
      ro?.disconnect();
    };
  }, [as, mindest]);

  return createElement(
    as,
    { ref, className, style, title: bcTip ? undefined : (title ?? (typeof children === "string" ? children : undefined)), "data-bc-tip": bcTip },
    children,
  );
}
