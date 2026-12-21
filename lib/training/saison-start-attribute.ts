import type { GameState, Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";

/**
 * Saisonstart je Attribut (Chris 16.12.: „Saisonstart → heute → Decke“). Quelle ist der Saisonbilanz-Stand
 * `seasonTrainingAccumulator.startAttribute`: der Stand vor dem ersten gebuchten Spieltag dieser Saison.
 * Fehlt er (Saves, die vor dem Feld gebucht wurden), rechnet die Anzeige ihn aus dem Verlauf zurueck:
 * heute minus die Summe der gebuchten Veraenderungen (z + p - a) der Saison. Nur Anzeige, die Wertung liest diesen Wert nicht.
 * Nicht die Basislinie: der kompakte Payload traegt deren Attribute nicht mehr, dort stand bisher immer „–“.
 */
export function baueSaisonStartAttribute(
  player: Pick<Player, "seasonTrainingAccumulator" | "attributeSheetStats"> | null | undefined,
  gameState: GameState,
): Partial<Record<PlayerGeneratorAttributeName, number>> | null {
  const akku = player?.seasonTrainingAccumulator;
  if (!akku || akku.seasonId !== gameState.season?.id) return null;
  if (akku.startAttribute) return { ...akku.startAttribute };
  const stats = player?.attributeSheetStats;
  const gebucht = (akku.verlauf ?? []).filter((e) => e.s === "t" && !e.o);
  if (!stats || gebucht.length === 0) return null;
  const summe: Partial<Record<PlayerGeneratorAttributeName, number>> = {};
  for (const e of gebucht) {
    for (const [a, w] of Object.entries(e.z ?? {}) as Array<[PlayerGeneratorAttributeName, number]>)
      summe[a] = (summe[a] ?? 0) + w;
    for (const [a, w] of Object.entries(e.p ?? {}) as Array<[PlayerGeneratorAttributeName, number]>)
      summe[a] = (summe[a] ?? 0) + w;
    for (const [a, w] of Object.entries(e.a ?? {}) as Array<[PlayerGeneratorAttributeName, number]>)
      summe[a] = (summe[a] ?? 0) - w;
  }
  const start: Partial<Record<PlayerGeneratorAttributeName, number>> = {};
  for (const [a, jetzt] of Object.entries(stats) as Array<[PlayerGeneratorAttributeName, unknown]>) {
    if (typeof jetzt !== "number" || !Number.isFinite(jetzt)) continue;
    start[a] = Math.round((jetzt - (summe[a] ?? 0)) * 100) / 100;
  }
  return Object.keys(start).length > 0 ? start : null;
}
