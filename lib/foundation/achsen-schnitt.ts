/**
 * Die Bereichswerte POW / SPE / MEN / SOC eines Spielers sind der Schnitt der jeweils fünf Disziplinen des Bereichs
 * (Chris, 25.12.: „wir haben hier den schnitt der jeweils 5 diszis“). Gespeichert stehen sie in `coreStats`
 * (`buildCoreStatsFromDisciplineRatings`); Anzeige, Scouting-Aufträge und KI lesen damit dieselbe Zahl.
 * Der Schnitt der drei Attribute (`ACHSEN_ATTRIBUTE`, Gruppen wie im Profil) gehört nur in die Attribut-Kästen.
 */

export type AchsenKey = "pow" | "spe" | "men" | "soc";

export const ACHSEN_ATTRIBUTE = {
  pow: ["power", "health", "determination"],
  spe: ["stamina", "speed", "dexterity"],
  men: ["awareness", "intelligence", "will"],
  soc: ["charisma", "spirit", "torment"],
} as const satisfies Record<AchsenKey, readonly string[]>;

type QuelleAchsen = {
  coreStats?: { pow?: number | null; spe?: number | null; men?: number | null; soc?: number | null } | null;
};

/** Der Bereichswert (Schnitt der fünf Disziplinen); `null`, wenn er fehlt. */
export function achsenWert(player: QuelleAchsen | null | undefined, achse: AchsenKey): number | null {
  return player?.coreStats?.[achse] ?? null;
}

export function achsenWerte(player: QuelleAchsen | null | undefined): Record<AchsenKey, number | null> {
  return { pow: achsenWert(player, "pow"), spe: achsenWert(player, "spe"), men: achsenWert(player, "men"), soc: achsenWert(player, "soc") };
}
