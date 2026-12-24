"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";

import "@/app/foundation/transferliste/transferliste.css";

/** Rückfrage vor einem Schritt mit Folgen, im Stil des Transferlisten-Fensters (statt `window.confirm`). */
export function Rueckfrage({
  titel,
  text,
  jaText,
  onJa,
  onNein,
}: {
  titel: string;
  text: string;
  jaText: string;
  onJa: () => void;
  onNein: () => void;
}) {
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onNein();
    };
    window.addEventListener("keydown", taste, true);
    return () => window.removeEventListener("keydown", taste, true);
  }, [onNein]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="tl-schleier" data-testid="rueckfrage" onClick={(e) => { e.stopPropagation(); onNein(); }}>
      <div className="tl-fenster bc" role="dialog" aria-modal="true" aria-label={titel} onClick={(e) => e.stopPropagation()}>
        <header>
          <h3>{titel}</h3>
        </header>
        <p className="tl-hinweis" style={{ whiteSpace: "pre-line" }}>{text}</p>
        <footer>
          <span style={{ flex: 1 }} />
          <button type="button" className="tl-knopf" autoFocus onClick={onNein} data-testid="rueckfrage-nein">
            Abbrechen
          </button>
          <button type="button" className="tl-knopf is-haupt" onClick={onJa} data-testid="rueckfrage-ja">
            {jaText}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
