"use client";

/** Die eine Zeile ganz oben (02.01.): „Was ansteht“ und „Das braucht dich“ zusammen, was den Spieltag aufhält, rot vorn. */
import type { ReactNode } from "react";

import { Bild } from "@/app/foundation/start-kalender/teile";

export type StartKachel = {
  id: string;
  titel: string;
  unter: string;
  rot: boolean;
  bilder: Array<{ src: string | null; kuerzel: string; art?: "spieler" | "team" | "truhe" }>;
  zeichen?: ReactNode;
  testId: string;
  onClick: () => void;
};

export default function StartLeiste({ kacheln }: { kacheln: StartKachel[] }) {
  return (
    <nav className="skal-leiste" data-testid="start-leiste" aria-label="Was ansteht">
      {kacheln.length === 0 ? <p className="skal-still">Nichts Dringendes. Weiter geht es mit der Aufstellung.</p> : null}
      {kacheln.map((k) => (
        <button type="button" key={k.id} className={`skal-kachel${k.rot ? " is-rot" : ""}`} data-testid={k.testId} title={`${k.titel}: ${k.unter}`} onClick={k.onClick}>
          {k.bilder.length > 0 ? (
            <span className="skal-kachelbilder">
              {k.bilder.slice(0, 2).map((b, i) => (
                <Bild key={i} src={b.src} kuerzel={b.kuerzel} className={`skal-kachelbild is-${b.art ?? "spieler"}`} />
              ))}
            </span>
          ) : (
            <span className="skal-kachelzeichen" aria-hidden="true">
              {k.zeichen ?? "!"}
            </span>
          )}
          <span className="skal-kacheltext">
            <b>{k.titel}</b>
            <span>{k.unter}</span>
          </span>
        </button>
      ))}
    </nav>
  );
}
