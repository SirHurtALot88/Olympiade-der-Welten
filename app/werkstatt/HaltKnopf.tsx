"use client";

/**
 * Plus und Minus zum Gedrückthalten (Chris, 29.12.: „hier muss man doch das + - gedrückt halten können zum steigern“):
 * ein Druck ändert um 1, Halten läuft weiter und wird schneller, Loslassen oder Verlassen stoppt. Gespeichert und
 * gerechnet wird erst, wenn Ruhe ist (die Werkstatt wartet ohnehin, bis keine Änderung mehr nachkommt).
 */
import { useEffect, useRef, type ReactNode } from "react";

/** Wartezeit bis zum Weiterlaufen, dann die Abstände: unter der Rechen-Wartezeit (120 ms), damit beim Halten nicht gerechnet wird. */
const ANLAUF = 400;
const START = 100;
const SCHNELL = 35;

export function HaltKnopf({ onSchritt, label, children }: { onSchritt: () => void; label: string; children: ReactNode }) {
  // Immer der neueste Schritt, damit er vom inzwischen geänderten Wert aus weiterzählt.
  const schritt = useRef(onSchritt);
  useEffect(() => {
    schritt.current = onSchritt;
  });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopp = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stopp, []);
  const lauf = (warte: number) => {
    timer.current = setTimeout(() => {
      schritt.current();
      lauf(warte === ANLAUF ? START : Math.max(SCHNELL, warte * 0.88));
    }, warte);
  };
  return (
    <button
      type="button"
      className="ww-halt"
      aria-label={label}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        // Ohne das bliebe ein Finger, der vom Knopf rutscht, an ihm hängen.
        e.currentTarget.releasePointerCapture(e.pointerId);
        stopp();
        schritt.current();
        lauf(ANLAUF);
      }}
      onPointerUp={stopp}
      onPointerLeave={stopp}
      onPointerCancel={stopp}
      onBlur={stopp}
      onContextMenu={(e) => e.preventDefault()}
      // Enter und Leertaste; Maus und Finger sind oben schon gezählt.
      onClick={(e) => {
        if (e.detail === 0) schritt.current();
      }}
    >
      {children}
    </button>
  );
}
