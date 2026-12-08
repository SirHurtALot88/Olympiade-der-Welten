"use client";

import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { InfoSlot } from "@/components/foundation/info-fenster/info-slot";
import { seitenInfoFuer, type SeitenInfoId, type SeitenInfoInhalt } from "@/lib/foundation/seiten-info";
import "./info-fenster.css";

/** `**fett**` aus den Info-Texten in <b> umsetzen. */
export function infoText(text: string): ReactNode {
  return text.split("**").map((teil, i) => (i % 2 === 1 ? <b key={i}>{teil}</b> : <Fragment key={i}>{teil}</Fragment>));
}

/**
 * ⓘ-Knopf im Regieband plus Infofenster mit den Erklärblöcken der Seite (Texte: `lib/foundation/seiten-info.ts`).
 * Schließen per Klick daneben, per ✕ und per Escape. Der Knopf sitzt im Band, nicht im Seiteninhalt.
 */
export function SeitenInfo({ seite }: { seite: SeitenInfoId }) {
  const inhalt: SeitenInfoInhalt = seitenInfoFuer(seite);
  const [offen, setOffen] = useState(false);
  const zu = useCallback(() => setOffen(false), []);
  const knopf = useRef<HTMLButtonElement | null>(null);
  const schliesser = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!offen) return;
    schliesser.current?.focus();
    const knopfElement = knopf.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        zu();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      knopfElement?.focus();
    };
  }, [offen, zu]);

  return (
    <>
      <InfoSlot>
        <button
          ref={knopf}
          type="button"
          className="fb-icon seiten-info-knopf"
          data-testid="seiten-info-knopf"
          title="Regeln und Hinweise zu dieser Seite"
          aria-label="Regeln und Hinweise zu dieser Seite"
          aria-haspopup="dialog"
          aria-expanded={offen}
          onClick={() => setOffen(true)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5.5" />
            <circle cx="12" cy="7.8" r=".6" />
          </svg>
        </button>
      </InfoSlot>
      {offen && typeof document !== "undefined"
        ? createPortal(
            <div className="seiten-info-schleier" onClick={zu} data-testid="seiten-info-schleier">
              <section
                className="seiten-info-fenster"
                role="dialog"
                aria-modal="true"
                aria-labelledby={`seiten-info-titel-${seite}`}
                data-testid="seiten-info-fenster"
                onClick={(e) => e.stopPropagation()}
              >
                <header className="seiten-info-kopf">
                  <h2 id={`seiten-info-titel-${seite}`}>{inhalt.titel}</h2>
                  <button ref={schliesser} type="button" className="seiten-info-zu" aria-label="Schließen" onClick={zu}>
                    ✕
                  </button>
                </header>
                <div className="seiten-info-koerper">
                  {inhalt.abschnitte.map((a) => (
                    <section key={a.titel} className="seiten-info-abschnitt">
                      <h3>{a.titel}</h3>
                      {a.absaetze?.map((t) => (
                        <p key={t}>{infoText(t)}</p>
                      ))}
                      {a.punkte ? (
                        <ul>
                          {a.punkte.map((t) => (
                            <li key={t}>{infoText(t)}</li>
                          ))}
                        </ul>
                      ) : null}
                    </section>
                  ))}
                </div>
              </section>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
