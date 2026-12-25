/**
 * Tabelle „Zwölf Attribute“ der Trainingsseite (25.12.): die Zahlen je Attribut kommen aus derselben Prognose je Spieltag wie die Buchung,
 * „Netto Saison“ und „Wirkung in 20 Disziplinen“ (`prognostiziereDisziplinTraining`, mit dem Trainingsziel). Vorher stand hier die alte
 * Saisonend-Rechnung nach Klassenprofil: Grimbolt trainierte Breaking (Will 60 %, Torment 25 %), die Tabelle zeigte Health und Stamina.
 * Die Zuwachs-Spalten meinen die ganze Saison (schon gebucht + Prognose), damit ihre Summe „Netto Saison“ ist. Reine Anzeige, schreibt nichts.
 */
import type { GameState, Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import type { DisziplinTrainingsPrognose } from "@/lib/training/disziplin-trainings-prognose";
import { baueSaisonStartAttribute } from "@/lib/training/saison-start-attribute";

type JeAttribut = Partial<Record<PlayerGeneratorAttributeName, number>>;
export type GebuchtJeAttribut = { netto: JeAttribut; training: JeAttribut; leistung: JeAttribut; abbau: JeAttribut };

/** Schon gebucht in dieser Saison: Netto wie „Netto Saison“ (heute minus Saisonstart), die Teile aus dem Trainingsverlauf. */
export function gebuchtJeAttribut(player: Player | null | undefined, gameState: GameState): GebuchtJeAttribut {
  const gebucht: GebuchtJeAttribut = { netto: {}, training: {}, leistung: {}, abbau: {} };
  const akku = player?.seasonTrainingAccumulator;
  if (!akku || akku.seasonId !== gameState.season?.id) return gebucht;
  for (const e of (akku.verlauf ?? []).filter((eintrag) => eintrag.s === "t" && !eintrag.o)) {
    for (const [teil, werte] of [["training", e.z], ["leistung", e.p], ["abbau", e.a]] as const) {
      for (const [a, w] of Object.entries(werte ?? {}) as Array<[PlayerGeneratorAttributeName, number]>) {
        gebucht[teil][a] = (gebucht[teil][a] ?? 0) + w;
      }
    }
  }
  const start = baueSaisonStartAttribute(player, gameState);
  for (const [a, s] of Object.entries(start ?? {}) as Array<[PlayerGeneratorAttributeName, number]>) {
    const jetzt = player?.attributeSheetStats?.[a];
    if (typeof jetzt === "number") gebucht.netto[a] = jetzt - s;
  }
  return gebucht;
}

type AttributZeileBasis = {
  attributeKey: PlayerGeneratorAttributeName;
  before: number;
  after: number;
  delta: number;
  training: number;
  performance: number;
  regression: number;
  spillover?: number;
};

/** Ohne Prognose (kein voller Attributbogen) bleiben die Zeilen, wie sie sind. */
export function attributZeilenAusPrognose<T extends AttributZeileBasis>(
  zeilen: T[],
  prognose: Pick<DisziplinTrainingsPrognose, "zuwachsJeAttribut" | "leistungJeAttribut" | "abbauJeAttribut" | "nettoJeAttribut"> | null,
  gebucht?: GebuchtJeAttribut,
): T[] {
  if (!prognose) return zeilen;
  return zeilen.map((a) => {
    const k = a.attributeKey;
    const rest = prognose.nettoJeAttribut[k] ?? 0;
    return {
      ...a,
      training: (gebucht?.training[k] ?? 0) + (prognose.zuwachsJeAttribut[k] ?? 0),
      performance: (gebucht?.leistung[k] ?? 0) + (prognose.leistungJeAttribut[k] ?? 0),
      regression: (gebucht?.abbau[k] ?? 0) + (prognose.abbauJeAttribut[k] ?? 0),
      spillover: 0,
      delta: (gebucht?.netto[k] ?? 0) + rest,
      after: a.before + rest,
    };
  });
}
