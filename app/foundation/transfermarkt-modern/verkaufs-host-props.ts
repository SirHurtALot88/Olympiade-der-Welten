import type { Dispatch, SetStateAction } from "react";

import type { Team } from "@/lib/data/olyDataTypes";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";
import type {
  MarketSellPlayerPerformance,
  MarketSellPlayerRatingsById,
  TransfermarktSellPreviewSubject,
  TransfermarktSellSummary,
  UseMarketSellDerivationsInput,
} from "@/lib/foundation/tabs/use-market-sell-derivations";

/** Props, die die Shell dem Verkaufsfenster gibt (Vorschau, Fehler, Bestätigen, Schließen). */
export type FoundationMarketSellShellHostProps = {
  readMetaSource: "sqlite" | "prisma";
  /** Für den Spielervermittler im Verkaufsfenster (Schreibweg wie auf der Verkaufsseite). */
  saveId?: string | null;
  roomContext?: FoundationRoomContext | null;
  /** Öffnet das Transferlisten-Fenster (Knopf im Kasten „Selbst verkaufen“). */
  openTransferliste?: (playerId: string) => void;
  selectedTeam: Team | null;
  marketSellPreview: TransfermarktSellSummary | null;
  marketSellSubject: TransfermarktSellPreviewSubject | null;
  marketSellBusy: boolean;
  marketSellError: string | null;
  marketSellSuccess: string | null;
  marketSellRiskAcknowledged: boolean;
  onMarketSellRiskAcknowledgedChange: Dispatch<SetStateAction<boolean>>;
  playerRatingsById: MarketSellPlayerRatingsById;
  playerSeasonPerformanceMap: Map<string, MarketSellPlayerPerformance>;
  derivationsInput: Omit<
    UseMarketSellDerivationsInput,
    "marketSellPreview" | "marketSellSubject" | "playerRatingsById" | "playerSeasonPerformanceMap"
  >;
  closeMarketSellModal: () => void;
  confirmTransfermarktSell: (aufloesen?: boolean) => void | Promise<void>;
  /** Stempel `transferImmer`: Verkauf ausserhalb des Fensters vormerken bzw. die Vormerkung zuruecknehmen. */
  vormerkenTransfer?: (input: {
    art: "verkauf" | "verlaengerung";
    teamId: string;
    activePlayerId: string;
    playerName: string;
    aktion?: "vormerken" | "zuruecknehmen";
    laufzeit?: number;
  }) => void | Promise<void>;
  /** Lädt die Verkaufsvorschau erneut (Fehlerzustand: konkreter nächster Schritt). */
  retryMarketSellPreview?: () => void;
};
