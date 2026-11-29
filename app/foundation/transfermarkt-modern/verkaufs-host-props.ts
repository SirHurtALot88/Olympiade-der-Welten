import type { Dispatch, SetStateAction } from "react";

import type { Team } from "@/lib/data/olyDataTypes";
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
  confirmTransfermarktSell: () => void | Promise<void>;
  /** Lädt die Verkaufsvorschau erneut (Fehlerzustand: konkreter nächster Schritt). */
  retryMarketSellPreview?: () => void;
};
