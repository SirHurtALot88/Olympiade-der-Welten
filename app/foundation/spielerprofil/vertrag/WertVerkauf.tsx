"use client";

import type { ReactNode } from "react";

import { Tipp, type TippDaten } from "./Tipp";

export type Saeule = {
  label: string;
  text: string;
  /** Hoehe 0 bis `max`; bei Spannen das obere Ende, `von` das untere. */
  wert: number;
  von?: number;
  art?: "kauf" | "heute" | "vk" | "vk blass" | "zu" | "nebel";
  tip: TippDaten;
};

/** Saeulen ohne Achse: die Zahl steht darueber, die Erklaerung im Hover. */
export function Saeulen({ punkte }: { punkte: Saeule[] }) {
  const max = Math.max(1, ...punkte.map((p) => p.wert)) * 1.04;
  return (
    <>
      <div className="vtg-mwv" data-testid="spielerprofil-marktwert-saeulen">
        {punkte.map((p) => {
          const hoehe = (((p.art === "zu" ? max * 0.015 : p.wert) - (p.von ?? 0)) / max) * 100;
          return (
            <Tipp key={p.label} daten={p.tip}>
              {(h) => (
                <div {...h} className={`vtg-mwv__s${p.art ? ` is-${p.art.replace(" ", " is-")}` : ""}`}>
                  <b>{p.text}</b>
                  <span className="vtg-mwv__bahn">
                    <i style={{ height: `${Math.max(1.5, hoehe)}%`, marginBottom: `${((p.von ?? 0) / max) * 100}%` }} />
                  </span>
                </div>
              )}
            </Tipp>
          );
        })}
      </div>
      <div className="vtg-mwx">
        {punkte.map((p) => (
          <span key={p.label}>{p.label}</span>
        ))}
      </div>
    </>
  );
}

export type ListenZeile = { punkt?: "gut" | "warn" | "schlecht" | "leer" | null; symbol?: ReactNode; titel: ReactNode; klein?: ReactNode; rechts?: ReactNode; rechtsKlein?: ReactNode; tip?: TippDaten | null; testId?: string };

/** Eine Listenzeile: Punkt oder Wappen, Titel mit zweiter Zeile, Wert rechts. */
export function Zeile({ z }: { z: ListenZeile }) {
  return (
    <Tipp daten={z.tip}>
      {(p) => (
        <div {...p} className="vtg-li" data-testid={z.testId}>
          {z.symbol ?? <span className={`vtg-pt${z.punkt ? ` is-${z.punkt}` : ""}`} />}
          <div className="vtg-li__m">
            <b>{z.titel}</b>
            {z.klein ? <small>{z.klein}</small> : null}
          </div>
          <div className="vtg-li__re">
            {z.rechts}
            {z.rechtsKlein ? <small>{z.rechtsKlein}</small> : null}
          </div>
        </div>
      )}
    </Tipp>
  );
}
