"use client";

import { useEffect, useRef, useState } from "react";

import type { VersprechenArt } from "@/lib/ereignisse/typen";
import { versprechenAngebotText, type VersprechenPlan } from "@/lib/morale/versprechen";

/**
 * VERSPRECHEN zur Ansprache (26.12.): EIN Knopf am Ende der Zeile, die Liste klappt darunter auf. Zur Wahl steht nur Erfüllbares,
 * jede Zeile sagt vor dem Klick, was man zusagt und bis wann. `gewaehlt` = vorgemerkt für den nächsten Klick auf einen Ton;
 * ist schon gesprochen (`sofort`), gilt die Wahl sofort.
 */
export function VersprechenWahl({
  plaene,
  gewaehlt,
  sofort,
  gesperrt,
  onWahl,
}: {
  plaene: VersprechenPlan[];
  gewaehlt: VersprechenArt | null;
  sofort: boolean;
  gesperrt: boolean;
  onWahl: (art: VersprechenArt | null) => void;
}) {
  const [offen, setOffen] = useState(false);
  const wurzel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!offen) return;
    const zu = (ereignis: MouseEvent | KeyboardEvent) => {
      if (ereignis instanceof KeyboardEvent ? ereignis.key === "Escape" : !wurzel.current?.contains(ereignis.target as Node)) setOffen(false);
    };
    document.addEventListener("mousedown", zu);
    document.addEventListener("keydown", zu);
    return () => {
      document.removeEventListener("mousedown", zu);
      document.removeEventListener("keydown", zu);
    };
  }, [offen]);

  const plan = plaene.find((p) => p.art === gewaehlt) ?? null;
  return (
    <div className="sps-versprechen" ref={wurzel}>
      <button
        type="button"
        className={`sps-versprechen-knopf${plan ? " is-an" : ""}`}
        disabled={gesperrt}
        aria-haspopup="menu"
        aria-expanded={offen}
        onClick={() => setOffen((war) => !war)}
        data-testid="versprechen-knopf"
      >
        {plan ? (
          <>
            <i>Dazu:</i> {versprechenAngebotText(plan).kurz}
          </>
        ) : (
          "Etwas versprechen"
        )}
        <span aria-hidden="true">▾</span>
      </button>
      {plan ? (
        <button type="button" className="sps-versprechen-weg" title="Ohne Versprechen" aria-label="Ohne Versprechen" disabled={gesperrt} onClick={() => onWahl(null)} data-testid="versprechen-weg">
          ✕
        </button>
      ) : null}
      {offen ? (
        <div className="sps-versprechen-liste" role="menu" data-testid="versprechen-liste">
          <p>{sofort ? "Gilt sofort und ist nicht zurückzunehmen." : "Gilt zusammen mit deiner Ansprache: erst hier wählen, dann den Ton."}</p>
          {plaene.map((wahl) => {
            const text = versprechenAngebotText(wahl);
            return (
              <button
                key={wahl.art}
                type="button"
                role="menuitem"
                disabled={gesperrt}
                onClick={() => {
                  setOffen(false);
                  onWahl(wahl.art);
                }}
                data-testid={`versprechen-${wahl.art}`}
              >
                <b>{text.titel}</b>
                <span>{text.satz}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
