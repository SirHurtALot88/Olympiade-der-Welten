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

/** Auch für Stellen, die mehrere Namen gemeinsam verkleinern (beide gleich groß). */
export function passeAn(el: HTMLElement, mindest: number): void {
  // Der Tooltip (`data-bc-tip`, ein ::after im Element) zählt beim Überfahren als Inhalt: ein Neuzeichnen in diesem Moment
  // hielt den Namen für gekappt und schrumpfte ihn (Fehler 22.12.). Für die Messung kurz wegnehmen.
  const tooltip = el.getAttribute("data-bc-tip");
  if (tooltip !== null) el.removeAttribute("data-bc-tip");
  try {
    passeEin(el, mindest);
  } finally {
    if (tooltip !== null) el.setAttribute("data-bc-tip", tooltip);
  }
}

function passeEin(el: HTMLElement, mindest: number): void {
  el.style.fontSize = "";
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
  const gekappt = () =>
    el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight || text.getBoundingClientRect().width - ueberhang() > innen() + 0.1;
  if (!gekappt()) return;
  const basis = parseFloat(getComputedStyle(el).fontSize);
  if (!Number.isFinite(basis) || basis <= 0) return;
  for (let f = 1 - SCHRITT; f >= mindest - 0.001; f -= SCHRITT) {
    el.style.fontSize = `${(basis * f).toFixed(2)}px`;
    if (!gekappt()) return;
  }
  el.style.fontSize = `${(basis * mindest).toFixed(2)}px`;
}

export function PassendText({ as = "span", className, style, mindest = 0.72, title, children, "data-bc-tip": bcTip }: PassendTextProps) {
  const ref = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    passeAn(el, mindest);
    const beobachtet = el.parentElement;
    let rahmen = 0;
    const neu = () => {
      cancelAnimationFrame(rahmen);
      rahmen = requestAnimationFrame(() => passeAn(el, mindest));
    };
    const ro = typeof ResizeObserver !== "undefined" && beobachtet ? new ResizeObserver(neu) : null;
    if (ro && beobachtet) ro.observe(beobachtet);
    void document.fonts?.ready.then(neu);
    return () => {
      cancelAnimationFrame(rahmen);
      ro?.disconnect();
    };
  });

  return createElement(
    as,
    { ref, className, style, title: bcTip ? undefined : (title ?? (typeof children === "string" ? children : undefined)), "data-bc-tip": bcTip },
    children,
  );
}
