"use client";

import type { ContractShape } from "@/lib/data/olyDataTypes";
import { ZAHLUNGSPLAN_TEXT } from "@/lib/foundation/contract-shape-label";

const FOLGE: ContractShape[] = ["front_loaded", "balanced", "back_loaded"];
/** Kleine Balken als Bild des Plans (vier Jahre). */
const BILD: Record<ContractShape, number[]> = { front_loaded: [100, 80, 60, 40], balanced: [70, 70, 70, 70], back_loaded: [40, 60, 80, 100] };

/**
 * ZAHLUNGSPLAN (Chris 22.12.): vorne mehr, normal oder hinten mehr. Vorbelegt ist der Wunsch des Spielers aus seiner Forderung; er ist markiert.
 * Die Summe über die Laufzeit bleibt gleich, nur die Verteilung ändert sich.
 */
export function ZahlungsplanWahl({ wert, wunsch, laufzeit, onChange, disabled }: { wert: ContractShape; wunsch: ContractShape; laufzeit: number; onChange: (neu: ContractShape) => void; disabled?: boolean }) {
  const einJahr = laufzeit <= 1;
  return (
    <div className="spr-plan" data-testid="zahlungsplan">
      <span className="spr-plan-titel">
        Zahlungsplan
        <small>{einJahr ? "bei 1 Jahr gibt es nichts zu verteilen" : "die Gesamtsumme bleibt gleich"}</small>
      </span>
      <div className="spr-plan-wahl" role="radiogroup" aria-label="Zahlungsplan">
        {FOLGE.map((form) => {
          const text = ZAHLUNGSPLAN_TEXT[form];
          return (
            <button
              key={form}
              type="button"
              role="radio"
              aria-checked={wert === form}
              className={`spr-plan-knopf${wert === form ? " ist-gewaehlt" : ""}`}
              disabled={disabled || einJahr}
              onClick={() => onChange(form)}
              title={text.satz}
              data-testid={`zahlungsplan-${form}`}
            >
              <span className="spr-plan-bild" aria-hidden="true">
                {BILD[form].map((hoehe, index) => (
                  <i key={index} style={{ height: `${hoehe}%` }} />
                ))}
              </span>
              <span>
                <b>{text.wort}</b>
                <small>{text.englisch}</small>
              </span>
              {wunsch === form ? <em>sein Wunsch</em> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
