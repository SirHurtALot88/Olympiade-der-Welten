"use client";

/**
 * Wertungsart über dem Feld der Einsatzliste: Team-Summe oder 1 gegen 1.
 *
 * Chris-Regel 16.12.: Erklärtexte stehen nie als feste Zeile im UI, sondern als Hover. Sichtbar bleibt nur
 * die Marke mit dem Namen der Wertungsart; die Sätze (dieselben wie im Arena-HUD, `wertungsModusAnzeige`:
 * Erklärung, Remis, was ein schwacher Spieler kostet) erscheinen beim Darüberfahren oder per Tastatur-Fokus.
 */
import { wertungsWortEinsatzliste } from "@/lib/lineups/einsatzliste-anzeige";
import type { WertungsModusAnzeige } from "@/lib/resolve/wertungs-modus";

export function WertungsartMarke({ modus }: { modus: WertungsModusAnzeige }) {
  return (
    <div className="elm-wmzeile">
      <span
        className={`elm-wmband is-${modus.modus} bc-tip-links`}
        data-testid="elm-wertungsart"
        data-modus={modus.modus}
        data-bc-tip={[modus.erklaerung, modus.remis, modus.folge].filter(Boolean).join(" ")}
        tabIndex={0}
      >
        <b>{wertungsWortEinsatzliste(modus.titel)}</b>
        <i aria-hidden="true">i</i>
      </span>
    </div>
  );
}
