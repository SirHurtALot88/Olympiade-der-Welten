import type { Dispatch, SetStateAction } from "react";

import type { GameState, Team } from "@/lib/data/olyDataTypes";
import type { FoundationViewId } from "@/lib/foundation/foundation-view-routing";
import type { MatchdaySummary, MatchdaySummaryTeamRow } from "@/lib/foundation/matchday-summary";

export type MatchdaySummaryOption = {
  matchdayId: string;
  matchdayNumber: number | null;
  resultId: string;
};

/** Was die Seite „Nach dem Spieltag“ vom Router bekommt (früher die Props der Alt-Ansicht „Spieltagsergebnis“). */
export type NachDemSpieltagProps = {
  matchdaySummary: MatchdaySummary;
  activeMatchdaySummaryId: string;
  matchdaySummaryOptions: MatchdaySummaryOption[];
  activeTeamMatchdaySummaryRow: MatchdaySummaryTeamRow | null;
  activeManagerTeamId: string | null;
  selectedTeam: Team | null;
  setSelectedMatchdaySummaryId: Dispatch<SetStateAction<string | null>>;
  setActiveView: Dispatch<SetStateAction<FoundationViewId>>;
  /** Für die Form-Meldungen; fehlt er, bleiben sie weg. */
  gameState?: GameState | null;
  /** Nur für Tests und Deep-Links: welcher Reiter zuerst offen ist (Standard: Form und Moral). */
  anfangsReiter?: "form" | "tag";
  /** Transfer-Bilanz (07.12.): oeffnet den Office-Reiter „Transfer-Bilanz"; fehlt er, hat die Karte keinen Knopf. */
  onOeffneTransferBilanz?: () => void;
};
