/** WIRKUNG der Leiden eines Spielers (rein, aus dem Spieler gelesen). Die Frage, ob die Regel gilt, stellt der Aufrufer (`spielerLeidenAktivFuer`). */
import type { Player, PlayerGeneratorAttributeName, PlayerLeidenRecord } from "@/lib/data/olyDataTypes";
import { leidenDef } from "./leiden-anzeige";
import { BLEIBT_ANTEIL, LEIDEN_ABZUG, LEIDEN_MORAL_KOERPERLICH, LEIDEN_MORAL_SEELISCH, LEIDEN_TRAINING_MINUS, leidenArt } from "./leiden-tabelle";
import { unbelasteterWert } from "./attribut-abzug";

export const leidenRef = (leiden: Pick<PlayerLeidenRecord, "id">) => `leiden:${leiden.id}`;

/** Soll-Abzug dieses Leidens in Attributpunkten (Haupt- und halb so stark das Zweitattribut). */
export function leidenZielAbzug(player: Player, leiden: PlayerLeidenRecord): Partial<Record<PlayerGeneratorAttributeName, number>> {
  const def = leidenDef(leiden.id);
  const anteil = leiden.bleibt ? LEIDEN_ABZUG[leiden.start - 1]! * (BLEIBT_ANTEIL[leiden.id] ?? 0) : LEIDEN_ABZUG[leiden.stufe - 1]!;
  const ziel: Partial<Record<PlayerGeneratorAttributeName, number>> = {};
  for (const [name, faktor] of [[def.primaer, 1], [def.zweit, 0.5]] as const) {
    const attribut = name.toLowerCase() as PlayerGeneratorAttributeName;
    const wert = unbelasteterWert(player, attribut);
    if (wert != null && anteil > 0) ziel[attribut] = Math.round(wert * anteil * faktor * 100) / 100;
  }
  return ziel;
}

/** Faktor auf den Trainingszuwachs; 1 ohne aktives Leiden. */
export function leidenTrainingsFaktor(player: Pick<Player, "leiden">): number {
  return (player.leiden ?? []).reduce((f, l) => (l.bleibt ? f : f * (1 - LEIDEN_TRAINING_MINUS[l.stufe - 1]!)), 1);
}

/** Moral-Zeilen, eine je aktivem Leiden. */
export function leidenMoralZeilen(player: Pick<Player, "leiden">): Array<{ reasonId: string; label: string; wert: number }> {
  return (player.leiden ?? [])
    .filter((l) => !l.bleibt)
    .map((l) => ({
      reasonId: leidenRef(l),
      label: `Leiden: ${leidenDef(l.id).name}`,
      wert: (leidenArt(l.id) === "seele" ? LEIDEN_MORAL_SEELISCH : LEIDEN_MORAL_KOERPERLICH)[l.stufe - 1]!,
    }));
}
