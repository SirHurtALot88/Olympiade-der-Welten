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
  /** Dritter Knopf (z. B. „Karten automatisch legen“); er ist dann der Vorschlag (Fokus und Enter). */
  zusatzText?: string | null;
  /** Erklärung zur Warnung, nur beim Zeigen mit der Maus. */
  warnungTipp?: string | null;
};

export type AbgabeAntwort = boolean | "zusatz";

type OffeneFrage = AbgabeFrageInhalt & { antwort: (ja: AbgabeAntwort) => void };

export function useAbgabeFrage(): { frage: (inhalt: AbgabeFrageInhalt) => Promise<AbgabeAntwort>; dialog: ReactNode } {
  const [offen, setOffen] = useState<OffeneFrage | null>(null);
  const offenRef = useRef<OffeneFrage | null>(null);
  offenRef.current = offen;

  const frage = useCallback(
    (inhalt: AbgabeFrageInhalt) =>
      new Promise<AbgabeAntwort>((fertig) => {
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
      } else if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) {
        // Enter = abgeben bzw. der vorgeschlagene dritte Knopf (auf einem Knopf löst der Knopf selbst aus).
        event.preventDefault();
        event.stopPropagation();
        offen.antwort(offen.zusatzText ? "zusatz" : true);
      }
    };
    window.addEventListener("keydown", beiTaste, true);
    return () => window.removeEventListener("keydown", beiTaste, true);
  }, [offen]);

  // Die Farben des Dialogs (`--bc-*`) hängen an der Klasse `bc`. Die Einsatzliste sitzt nicht darin, also
  // wickelt der Dialog sich selbst ein (`display: contents`, kein Layout-Einfluss). Ohne das fehlten
  // Panel-Hintergrund und Knopffarben: die Knöpfe waren unsichtbar (Meldung 17.12.).
  const dialog = offen ? (
    <div className="bc abgabe-frage-huelle">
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
          <p className="abgabe-frage__warnung" data-testid="abgabe-frage-warnung" data-bc-tip={offen.warnungTipp ?? undefined} title={offen.warnungTipp ?? undefined}>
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
            className={offen.zusatzText ? "bc-btn" : "bc-btn bc-btn--haupt"}
            onClick={() => offen.antwort(true)}
            autoFocus={!offen.zusatzText}
            data-testid="abgabe-frage-ja"
          >
            {offen.jaText}
          </button>
          {offen.zusatzText ? (
            <button
              type="button"
              className="bc-btn bc-btn--haupt"
              onClick={() => offen.antwort("zusatz")}
              autoFocus
              data-testid="abgabe-frage-zusatz"
            >
              {offen.zusatzText}
            </button>
          ) : null}
        </div>
      </div>
    </BcSheet>
    </div>
  ) : null;

  return { frage, dialog };
}
