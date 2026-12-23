/**
 * Die Achsenwerte POW / SPE / MEN / SOC als Schnitt ihrer drei Attribute (Chris, 21.12.).
 * Gruppierung wie im Profil (`ACHSEN` in `spielerprofil-modell.ts`): POW = Power, Health, Determination;
 * SPE = Stamina, Speed, Dexterity; MEN = Awareness, Intelligence, Will; SOC = Charisma, Spirit, Torment.
 * Nur Anzeige. Wo ausdrücklich Disziplinen gezeigt werden (Depth Chart, „beste 6“), bleibt es der Schnitt der Disziplinen.
 * Fehlen die Attribute (Nebel, Altstand), gilt wie bisher `coreStats`.
 */

export type AchsenKey = "pow" | "spe" | "men" | "soc";

export const ACHSEN_ATTRIBUTE = {
  pow: ["power", "health", "determination"],
  spe: ["stamina", "speed", "dexterity"],
  men: ["awareness", "intelligence", "will"],
  soc: ["charisma", "spirit", "torment"],
} as const satisfies Record<AchsenKey, readonly string[]>;

type QuelleAchsen = {
  attributeSheetStats?: object | null;
  coreStats?: { pow?: number | null; spe?: number | null; men?: number | null; soc?: number | null } | null;
};

/** Schnitt der drei Attribute der Achse; `null`, wenn auch `coreStats` fehlt. */
export function achsenWert(player: QuelleAchsen | null | undefined, achse: AchsenKey): number | null {
  const stats = player?.attributeSheetStats as Partial<Record<string, number | null | undefined>> | null | undefined;
  if (stats) {
    const werte = ACHSEN_ATTRIBUTE[achse].map((k) => stats[k]);
    if (werte.every((w) => typeof w === "number" && Number.isFinite(w))) {
      return (werte as number[]).reduce((a, b) => a + b, 0) / werte.length;
    }
  }
  return player?.coreStats?.[achse] ?? null;
}

export function achsenWerte(player: QuelleAchsen | null | undefined): Record<AchsenKey, number | null> {
  return { pow: achsenWert(player, "pow"), spe: achsenWert(player, "spe"), men: achsenWert(player, "men"), soc: achsenWert(player, "soc") };
}

