"use client";

import type { ReactNode } from "react";

import { Tipp, type TippDaten } from "./Tipp";

export type Aktion = {
  id: string;
  knopf: string;
  /** Kurze Marke rechts oben: geht jetzt, ab Spieltag X ... */
  marke?: { art: "gut" | "gold" | "warn" | "zu"; text: string } | null;
  gross: ReactNode;
  grossText: ReactNode;
  fakten: Array<[string, ReactNode]>;
  tip: TippDaten;
  art?: "haupt" | "gefahr";
  /** Gesperrte Wege bleiben sichtbar; der Grund steht im Hover. */
  gesperrt?: boolean;
  onKlick?: () => void;
  testId?: string;
  /** Zusatz-Testmarke am Kartenrahmen (Einstieg in die Verhandlung). */
  rahmenTestId?: string;
};

/** „Was tun?“: ein Knopf je Weg, mit der Zahl, auf die es ankommt. */
export function WasTun({ aktionen, children }: { aktionen: Aktion[]; children?: ReactNode }) {
  return (
    <div className="vtg-aks">
      {aktionen.map((a) => (
        <Tipp key={a.id} daten={a.tip}>
          {(p) => (
            <div {...p} tabIndex={undefined} className={`vtg-ak${a.art ? ` is-${a.art}` : ""}${a.gesperrt ? " is-zu" : ""}`} data-testid={a.rahmenTestId}>
              <button type="button" className="vtg-ak__kn" aria-disabled={a.gesperrt || undefined} onClick={a.gesperrt ? undefined : a.onKlick} data-testid={a.testId}>
                {a.knopf}
              </button>
              <span className="vtg-ak__wann">{a.marke ? <em className={`vtg-mk is-${a.marke.art}`}>{a.marke.text}</em> : null}</span>
              <div className="vtg-ak__gross">
                <b>{a.gross}</b>
                <span>{a.grossText}</span>
              </div>
              <div className="vtg-ak__fk">
                {a.fakten.map(([name, wert]) => (
                  <div key={name}>
                    <span>{name}</span>
                    <b>{wert}</b>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Tipp>
      ))}
      {children}
    </div>
  );
}
