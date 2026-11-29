"use client";

import HistorieTeamHistorie from "@/components/foundation/historie/HistorieTeamHistorie";
import type { HistorieHostBasis } from "@/components/foundation/historie/HistorieArchiv";
import type { AllTimeTableModel } from "@/lib/foundation/all-time-table";

export type AllTimeTableClientProps = Omit<HistorieHostBasis, "onOpenTeam"> & {
  model: AllTimeTableModel | null;
  selectedTeamId: string | null;
  seasonLabel: string;
  onOpenTeam: (teamId: string) => void;
};

/** Reiter „Team-Historie" der Historie (Mockup 24.11., Bau 29.11.): Teams je Liga und Spieler. */
export default function AllTimeTableClient({ model, gameState, ownTeamId, selectedTeamId, onOpenTeam, onWechsel, onOpenSaisonstand }: AllTimeTableClientProps) {
  return (
    <HistorieTeamHistorie
      model={model}
      gameState={gameState}
      ownTeamId={ownTeamId ?? selectedTeamId}
      onOpenTeam={onOpenTeam}
      onWechsel={onWechsel}
      onOpenSaisonstand={onOpenSaisonstand}
    />
  );
}
