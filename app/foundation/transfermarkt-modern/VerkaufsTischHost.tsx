"use client";

import type { FoundationMarketSellShellHostProps } from "@/app/foundation/transfermarkt-modern/verkaufs-host-props";

import VerkaufsTisch from "./VerkaufsTisch";

/**
 * Hängt das Verkaufsfenster an die Host-Props der Shell (Vorschau, Fehler, Bestätigen, Schließen): dieselben Schreibwege wie vorher
 * (`confirmTransfermarktSell` → `/api/transfermarkt/sell`), nur die Darstellung ist das neue Fenster statt der alten Seite.
 */
export default function VerkaufsTischHost(props: FoundationMarketSellShellHostProps) {
  const { marketSellSubject: subject } = props;
  if (!subject) return null;
  const teamId = props.marketSellPreview?.team?.id ?? props.selectedTeam?.teamId ?? "";
  return (
    <VerkaufsTisch
      subject={subject}
      preview={props.marketSellPreview}
      busy={props.marketSellBusy}
      error={props.marketSellError}
      gameState={props.derivationsInput.gameState}
      teamId={teamId}
      saveId={props.saveId ?? null}
      roomContext={props.roomContext ?? null}
      openTransferliste={props.openTransferliste}
      readOnly={props.readMetaSource === "prisma"}
      riskAcknowledged={props.marketSellRiskAcknowledged}
      onRiskAcknowledgedChange={props.onMarketSellRiskAcknowledgedChange}
      onSchliessen={props.closeMarketSellModal}
      onVerkaufen={props.confirmTransfermarktSell}
      onVormerken={props.vormerkenTransfer}
      onNeuLaden={props.retryMarketSellPreview}
    />
  );
}
