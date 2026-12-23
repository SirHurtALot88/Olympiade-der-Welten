import type { AbloeseAnzeige } from "@/lib/market/abloese-modell";
import { geld } from "./bausteine";

/**
 * Zeile „Richtpreis Ablöse“ (Scheibe P1a, Anzeige, Konzept `transferwelt/gesamtkonzept.md` Abschnitt 8): was ein Wechsel dieses Spielers
 * heute kosten würde, gerechnet aus Marktwert, Bracket, Restlaufzeit, Nachfrage und Wechselwunsch. Die Faktoren stehen im Hover.
 * Nichts wird nach dieser Zahl gekauft oder verkauft. Ohne Wert (Neubau aus, fremder Spieler) erscheint keine Zeile.
 */
export function RichtpreisAbloese({ abloese }: { abloese: AbloeseAnzeige | null | undefined }) {
  if (!abloese) return null;
  return (
    <div className="spr-zeile" data-testid="spielerprofil-richtpreis-abloese" title={abloese.hover}>
      <span>
        Verkaufswert heute<small> nur zur Info</small>
      </span>
      <strong className="spr-t">
        {abloese.abloesefrei
          ? "ablösefrei"
          : abloese.spanne
            ? `grob ${abloese.spanne.von.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} bis ${geld(abloese.spanne.bis, 1)}`
            : geld(abloese.richtpreis, 1)}
        {abloese.abloesefrei ? null : (
          <small>
            {" "}
            Vertrag {abloese.faktoren.vertrag.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </small>
        )}
      </strong>
    </div>
  );
}
