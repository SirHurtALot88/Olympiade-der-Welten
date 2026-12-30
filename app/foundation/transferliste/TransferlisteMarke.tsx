"use client";

import { istSportinvalide } from "@/lib/alter/karriere-aus-lesen";
import { transferlisteMarkenText, transferlisteMarkenTitel, transferlisteStandFuer } from "@/lib/foundation/transferliste-anzeige";
import type { GameState } from "@/lib/data/olyDataTypes";
import "./transferliste.css";

/** Die Marke „Zu verkaufen“ am Spieler; nichts, wenn er nicht auf der Liste steht. `kurz` = ohne Preis (enge Stellen, Preis im Hover). */
export function TransferlisteMarke({ gameState, playerId, kurz = false }: { gameState: GameState | null | undefined; playerId: string; kurz?: boolean }) {
  const stand = transferlisteStandFuer(gameState, playerId);
  if (!stand?.gelistet) return null;
  return (
    <span className="tl-marke" title={transferlisteMarkenTitel(stand)} data-testid="transferliste-marke">
      {kurz ? "Zu verkaufen" : transferlisteMarkenText(stand)}
    </span>
  );
}

/** Der Knopf dazu (eigene Spieler): oeffnet das Fenster. Nichts, wenn die Liste nicht gilt oder kein Weg da ist. */
export function TransferlisteKnopf({
  gameState,
  playerId,
  onOeffnen,
  className = "spr-kn",
  kurz = false,
}: {
  gameState: GameState | null | undefined;
  playerId: string;
  onOeffnen: (() => void) | undefined;
  className?: string;
  /** Enge Stellen (Karten, Tabellen): „Auf TL“ statt „Auf die Transferliste“. */
  kurz?: boolean;
}) {
  const stand = transferlisteStandFuer(gameState, playerId);
  if (!stand || !onOeffnen || (gameState && istSportinvalide(gameState, playerId))) return null;
  return (
    <button
      type="button"
      className={className}
      title={stand.gelistet ? "TL = Transferliste. Wunschpreis ändern oder den Spieler von der Liste nehmen." : "TL = Transferliste. Setzt den Spieler zum Verkauf, mit oder ohne Wunschpreis."}
      onClick={(e) => {
        e.stopPropagation();
        onOeffnen();
      }}
      data-testid="transferliste-knopf"
    >
      {stand.gelistet ? (kurz ? "TL ändern" : "Liste ändern") : kurz ? "Auf TL" : "Auf die Transferliste"}
    </button>
  );
}
