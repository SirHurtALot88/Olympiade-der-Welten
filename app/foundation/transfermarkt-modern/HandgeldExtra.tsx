"use client";

import { handgeldWirkungText } from "@/lib/market/handgeld-aufschlag";
import { betragC } from "./tm-format";

import "./handgeld-extra.css";

/**
 * EXTRA-HANDGELD (22.12., Stempel `handgeldAufschlag`): der Regler, mit dem ein Mensch sich von anderen Klubs absetzt. Er steht überall dort, wo es
 * Handgeld gibt (Kauf eines Vertragslosen, Vorvertrag). Was er bewirkt, rechnet der Server; hier steht nur der Betrag und sein Gegenwert.
 */
export function HandgeldExtra({
  wert,
  max,
  bonus,
  gesperrt = false,
  faellig = "Fällig nur bei Zusage, dann sofort aus der Kasse.",
  onAendern,
}: {
  wert: number;
  max: number;
  /** So viel mehr Gehalt zählt das Extra für die Zusage (Anteil, 0 ohne Extra). */
  bonus: number;
  gesperrt?: boolean;
  /** Wann das Geld fließt (Vorvertrag: erst beim Wechsel). */
  faellig?: string;
  onAendern: (wert: number) => void;
}) {
  const grenze = Math.max(1, Math.round(max * 10) / 10);
  return (
    <div className="hgx" data-testid="handgeld-extra">
      <div className="hgx-kopf">
        <span className="hgx-titel">Extra-Handgeld</span>
        <strong>{wert > 0 ? `+${betragC(wert)}` : "keins"}</strong>
      </div>
      <input
        type="range"
        aria-label="Extra-Handgeld"
        min={0}
        max={grenze}
        step={0.1}
        value={Math.min(grenze, Math.max(0, wert))}
        disabled={gesperrt}
        onChange={(e) => onAendern(Number(Number(e.target.value).toFixed(2)))}
      />
      <p>
        {handgeldWirkungText(bonus)} {faellig}
      </p>
    </div>
  );
}
