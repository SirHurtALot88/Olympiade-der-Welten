"use client";

/**
 * Rückfrage „Aufstellung abgeben?“ im App-Stil (statt `window.confirm`).
 *
 * Der Server verlangt vor dem Festnageln eines Spieltags eine Bestätigung (409
 * `lineup_lock_confirmation_required`). Früher fragte dafür ein Browser-Fenster; das fiel aus dem Stil
 * und war in Browsern ohne Fenster (oder bei unterdrückten Fenstern) unsichtbar: es passierte nichts.
 * Diese Tafel nutzt das Dialog-Blatt der Broadcast-Bausteine, fragt als Versprechen (`Promise<boolean>`)
 * und lässt sich per Escape oder Klick auf den Schleier abbrechen.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { BcSheet } from "@/components/foundation/broadcast";

import "./abgabe-frage.css";

export type AbgabeFrageInhalt = {
  titel: string;
  /** Zeilen mit dem, was gleich festgelegt wird (Einsatz, Teams). */
  zeilen: string[];
  /** Hinweis darunter (Folge der Abgabe). */
  hinweis: string;
  /** Warnung, wenn weder Formkarte noch Kapitän gesetzt sind. */
  warnung?: string | null;
  jaText: string;
};

type OffeneFrage = AbgabeFrageInhalt & { antwort: (ja: boolean) => void };

export function useAbgabeFrage(): { frage: (inhalt: AbgabeFrageInhalt) => Promise<boolean>; dialog: ReactNode } {
  const [offen, setOffen] = useState<OffeneFrage | null>(null);
  const offenRef = useRef<OffeneFrage | null>(null);
  offenRef.current = offen;

  const frage = useCallback(
    (inhalt: AbgabeFrageInhalt) =>
      new Promise<boolean>((fertig) => {
        // Eine zweite Frage, solange die erste offen ist, beantwortet die erste mit „Nein“.
        offenRef.current?.antwort(false);
        const neu: OffeneFrage = {
          ...inhalt,
          antwort: (ja) => {
            setOffen((aktuell) => (aktuell === neu ? null : aktuell));
            fertig(ja);
          },
        };
        setOffen(neu);
      }),
    [],
  );

  // Wird die Seite verlassen, während die Frage offen ist, gilt das als „Nein“.
  useEffect(
    () => () => {
      offenRef.current?.antwort(false);
    },
    [],
  );

  useEffect(() => {
    if (!offen) return;
    const beiTaste = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        offen.antwort(false);
      }
    };
    window.addEventListener("keydown", beiTaste, true);
    return () => window.removeEventListener("keydown", beiTaste, true);
  }, [offen]);

  const dialog = offen ? (
    <BcSheet
      offen
      modal
      onSchliessen={() => offen.antwort(false)}
      titel={offen.titel}
      className="abgabe-frage"
      data-testid="abgabe-frage"
      aria-label={offen.titel}
    >
      <div className="bc-pan__koerper abgabe-frage__koerper">
        {offen.warnung ? (
          <p className="abgabe-frage__warnung" data-testid="abgabe-frage-warnung">
            {offen.warnung}
          </p>
        ) : null}
        <ul className="abgabe-frage__zeilen">
          {offen.zeilen.map((zeile, index) => (
            <li key={`${index}-${zeile}`}>{zeile}</li>
          ))}
        </ul>
        <p className="abgabe-frage__hinweis">{offen.hinweis}</p>
        <div className="abgabe-frage__knoepfe">
          <button type="button" className="bc-btn" onClick={() => offen.antwort(false)} data-testid="abgabe-frage-nein">
            Zurück zur Aufstellung
          </button>
          <button
            type="button"
            className="bc-btn bc-btn--haupt"
            onClick={() => offen.antwort(true)}
            autoFocus
            data-testid="abgabe-frage-ja"
          >
            {offen.jaText}
          </button>
        </div>
      </div>
    </BcSheet>
  ) : null;

  return { frage, dialog };
}
