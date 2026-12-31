"use client";

/** Reiter „Entwicklung“ (Entwurf `docs/design/profilseiten-22-12.md` §5): Kopf, „Die Rechnung“, Attribute und die rechte Spalte. */
import { useMemo } from "react";

import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";
import type {
  TrainingModeOption,
  TrainingPlayerRowView,
} from "@/app/foundation/training-facilities-v2/training-view-types";
import { NebelBand } from "./bausteine";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";
import { AttributTabelle } from "./entwicklung/AttributTabelle";
import { baueEntwicklungsModell } from "./entwicklung/entwicklung-modell";
import { KopfKacheln } from "./entwicklung/KopfKacheln";
import { RechnungBand } from "./entwicklung/RechnungBand";
import { AlterTafel, BringtTafel, PotenzialTafel, VerlaufSaison, WasWaereTafel } from "./entwicklung/RechteSpalte";
import "./entwicklung/entwicklung.css";

export type TrainingSteuerung = {
  row: TrainingPlayerRowView | null;
  modeOptions: TrainingModeOption[];
  onSetMode?: (playerId: string, mode: PlayerTrainingMode) => void;
  /** Ziel-Disziplin + Weg, dieselbe Speicherung wie die Trainingsseite; `null` = zurück an den Trainer. */
  onSetZiel?: (playerId: string, ziel: { disziplinId: string; weg: number } | null) => void;
  readOnly: boolean;
};

export function TabEntwicklung({
  data,
  modell,
  training,
}: {
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  training: TrainingSteuerung;
}) {
  // Zahlen zum Wachstum nur für eigene Spieler: nicht im Nebel und nicht bei einem Team, das der Betrachter nicht steuert.
  const eigen = !modell.nebel && modell.fremdesTeam == null && data.teamId != null;
  const gameState = modell.gameState;
  const ew = useMemo(() => (gameState ? baueEntwicklungsModell({ gameState, data, eigen }) : null), [gameState, data, eigen, training.row?.mode]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ew) return <div className="spr-leer">Kein Spielstand geladen.</div>;
  return (
    <div className="spr-tab ew" data-testid="spielerprofil-tab-entwicklung">
      <KopfKacheln data={data} modell={modell} ew={ew} training={training} />
      <RechnungBand
        modell={ew}
        name={data.name}
        luftSpanne={modell.potenzialReiter.luecke != null && modell.potenzialReiter.lueckeBis != null ? `${Math.round(modell.potenzialReiter.luecke)}–${Math.round(modell.potenzialReiter.lueckeBis)}` : null}
      />
      <div className="ew-haupt">
        <AttributTabelle modell={ew} data={data} />
        <div className="ew-rechtsspalte">
          <VerlaufSaison modell={ew} data={data} />
          <div className="ew-zwei">
            <AlterTafel modell={modell} ew={ew} data={data} />
            <PotenzialTafel modell={modell} ew={ew} data={data} />
          </div>
          <div className={`ew-zwei${ew.saisonVorbei ? " is-eins" : ""}`}>
            {ew.saisonVorbei ? null : <WasWaereTafel modell={ew} />}
            <BringtTafel modell={ew} />
          </div>
        </div>
      </div>
      {modell.nebel ? <NebelBand>Das Potenzial ist nur als Spanne bekannt; je mehr gescoutet ist, desto enger wird sie.</NebelBand> : null}
    </div>
  );
}
