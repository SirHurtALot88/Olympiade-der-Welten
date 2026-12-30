/**
 * „Was bringt’s?“ im Trainingsplan-Fenster (Chris, 25.12.: „hier sollte auch stehen was was bringt“): je Disziplin, Weg und Intensität der Zuwachs
 * durch Training bis Saisonende, aus derselben Prognose wie der Reiter Entwicklung (`prognostiziereSaisonEntwicklung`). Reine Anzeige, React-frei.
 */
import type { GameState, Player, PlayerGeneratorAttributeName, PlayerTrainingsZiel } from "@/lib/data/olyDataTypes";
import { ATTRIBUT_LABEL } from "@/lib/foundation/spielerprofil-modell";
import { officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";
import { prognostiziereSaisonEntwicklung, type SaisonEntwicklungsPrognose } from "@/lib/training/saison-entwicklung-prognose";
import { trainingsProfilFuerZiel, wegeFuerDisziplin } from "@/lib/training/spieltag-training";
import { TRAINING_MODE_ORDER } from "@/lib/training/training-mode-presentation";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

export type TrainingsPlanWirkung = {
  /** Spieltage, an denen noch trainiert wird. 0 = nichts mehr zu erwarten (Saison vorbei oder durchgehend verletzt). */
  spieltage: number;
  /** Je Disziplin: die trainierten Attribute (das erste am stärksten) und die Attributpunkte bis Saisonende. */
  disziplinen: Map<string, { attribute: string[]; punkte: number }>;
  /** Attributpunkte je Intensität mit der gewählten Disziplin und dem gewählten Weg. */
  modi: Map<PlayerTrainingMode, number>;
  /** Attributpunkte je Weg der gewählten Disziplin. */
  wege: Map<number, number>;
  /** Die gewählte Kombination, aufgeteilt auf die Attribute (die größten zuerst). */
  gewaehlt: { punkte: number; attribute: Array<{ label: string; punkte: number }> } | null;
};

export function baueTrainingsPlanWirkung(input: {
  gameState: GameState;
  player: Player;
  ziel: PlayerTrainingsZiel | null;
  quelle: "manager" | "ki";
  modus: PlayerTrainingMode;
}): TrainingsPlanWirkung | null {
  const { gameState, player, ziel, quelle, modus } = input;
  if (!ziel) return null;
  const rechne = (z: PlayerTrainingsZiel, m: PlayerTrainingMode): SaisonEntwicklungsPrognose | null => prognostiziereSaisonEntwicklung({ gameState, player, ziel: z, quelle, modus: m });
  const jetzt = rechne(ziel, modus);
  if (!jetzt) return null;

  const disziplinen = new Map<string, { attribute: string[]; punkte: number }>();
  for (const disziplinId of officialDisciplineWeightOrder) {
    const z = { disziplinId, weg: disziplinId === ziel.disziplinId ? ziel.weg : 0 } as PlayerTrainingsZiel;
    const prognose = disziplinId === ziel.disziplinId ? jetzt : rechne(z, modus);
    if (!prognose) continue;
    disziplinen.set(disziplinId, { attribute: trainingsProfilFuerZiel(z, matrixStandFuer(gameState)).map((e) => ATTRIBUT_LABEL[e.attribute]), punkte: prognose.trainingSumme });
  }

  const modi = new Map<PlayerTrainingMode, number>();
  for (const m of TRAINING_MODE_ORDER) modi.set(m, (m === modus ? jetzt : rechne(ziel, m))?.trainingSumme ?? 0);

  const wege = new Map<number, number>();
  for (const w of wegeFuerDisziplin(ziel.disziplinId, matrixStandFuer(gameState))) wege.set(w.weg, (w.weg === ziel.weg ? jetzt : rechne({ ...ziel, weg: w.weg }, modus))?.trainingSumme ?? 0);

  const attribute = (Object.entries(jetzt.training) as Array<[PlayerGeneratorAttributeName, number]>)
    .filter(([, punkte]) => punkte >= 0.05)
    .sort((a, b) => b[1] - a[1])
    .map(([key, punkte]) => ({ label: ATTRIBUT_LABEL[key], punkte }));

  return { spieltage: jetzt.spieltageTrainiert, disziplinen, modi, wege, gewaehlt: { punkte: jetzt.trainingSumme, attribute } };
}
