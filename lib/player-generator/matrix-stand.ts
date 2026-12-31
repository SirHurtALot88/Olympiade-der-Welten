/**
 * MATRIX-STAND (30.12., Chris per Karte: "Tausch mit Gewichtheben, 6 %"). NUR NEUE SPIELE.
 *
 * TDM und Gewichtheben tauschen 6 Punkte: TDM power 28 -> 22, speed 0 -> 6; Gewichtheben speed 6 -> 0, power 28 -> 34. Jede Disziplin
 * bleibt bei 100, jedes Attribut ueber alle 20 Disziplinen gleich viel wert. Die offizielle Matrix-Datei bleibt byte-identisch; neue
 * Spiele tragen `seasonState.matrixStand = "speed-tdm"` und lesen den Tausch als Aufschlag darueber. Alle anderen Spielstaende rechnen
 * unveraendert. Rueckweg fuer kuenftige neue Spiele: `OLY_MATRIX_STAND=alt`. Doku: docs/regeln/matrix-stand.md.
 */
import {
  officialDisciplineWeightMatrix,
  officialDisciplineWeightTable,
  type OfficialDisciplineWeightId,
  type PlayerGeneratorAttributeKey,
} from "@/lib/player-generator/official-discipline-weights";

export type MatrixStand = "alt" | "speed-tdm" | "tdm-power" | "max30";
export type MatrixStandNeu = Exclude<MatrixStand, "alt">;

type Tausch = Readonly<Partial<Record<OfficialDisciplineWeightId, Partial<Record<PlayerGeneratorAttributeKey, number>>>>>;

/**
 * Aufschlag auf die offizielle Matrix je Stand. Summe je Disziplin und je Attribut ist 0.
 * "tdm-power" (30.12., Chris: Vorschlag 1) enthaelt "speed-tdm" und dazu: TDM power 22 -> 25, charisma 10 -> 7; Showcase power 11 -> 8,
 * charisma 27 -> 30.
 * "max30" (31.12., Chris: "Ich haette gern keinen stat ueber 30!") enthaelt "tdm-power" und dazu: Football speed 0 -> 6 / spirit 25 -> 19
 * gegen Climbing; Gewichtheben will 7 -> 15 / charisma 23 -> 15 gegen Wettessen; I-Spy awareness 5 -> 12 / will 12 -> 5 gegen Tennis;
 * Gewichtheben power 34 -> 30 / stamina 2 -> 6 gegen Climbing.
 */
export const MATRIX_TAUSCH_JE_STAND: Readonly<Record<MatrixStandNeu, Tausch>> = {
  "speed-tdm": {
    tdm: { power: -6, speed: 6 },
    gewichtheben: { speed: -6, power: 6 },
  },
  "tdm-power": {
    tdm: { power: -3, speed: 6, charisma: -3 },
    gewichtheben: { speed: -6, power: 6 },
    showcase: { power: -3, charisma: 3 },
  },
  max30: {
    tdm: { power: -3, speed: 6, charisma: -3 },
    showcase: { power: -3, charisma: 3 },
    gewichtheben: { speed: -6, power: 2, will: 8, charisma: -8, stamina: 4 },
    climbing: { speed: -6, spirit: 6, power: 4, stamina: -4 },
    football: { speed: 6, spirit: -6 },
    wettessen: { will: -8, charisma: 8 },
    "i-spy": { awareness: 7, will: -7 },
    tennis: { awareness: -7, will: 7 },
  },
};

/** Die Disziplinen, die irgendein Stand gegenueber der offiziellen Matrix aendert. */
export const MATRIX_STAND_DISZIPLINEN: ReadonlySet<string> = new Set(Object.values(MATRIX_TAUSCH_JE_STAND).flatMap((t) => Object.keys(t)));

export type MatrixStandQuelle = { seasonState?: { matrixStand?: string | null } | null } | null | undefined;

export function matrixStandFuer(gameState: MatrixStandQuelle): MatrixStand {
  const stand = gameState?.seasonState?.matrixStand;
  return stand === "speed-tdm" || stand === "tdm-power" || stand === "max30" ? stand : "alt";
}

export function matrixGewicht(attribut: PlayerGeneratorAttributeKey, disziplinId: string, stand: MatrixStand): number {
  const id = disziplinId as OfficialDisciplineWeightId;
  const grund = officialDisciplineWeightTable[attribut]?.[id] ?? 0;
  return stand === "alt" ? grund : grund + (MATRIX_TAUSCH_JE_STAND[stand][id]?.[attribut] ?? 0);
}

/** Matrixzeile einer Disziplin, nur Attribute mit Gewicht > 0 (Konvention wie `officialDisciplineWeightMatrix`). */
export function matrixZeile(disziplinId: string, stand: MatrixStand): Partial<Record<PlayerGeneratorAttributeKey, number>> {
  const id = disziplinId as OfficialDisciplineWeightId;
  const grund = officialDisciplineWeightMatrix[id] ?? {};
  const tausch = stand === "alt" ? undefined : MATRIX_TAUSCH_JE_STAND[stand][id];
  if (!tausch) return grund;
  const aus: Partial<Record<PlayerGeneratorAttributeKey, number>> = { ...grund };
  for (const [a, d] of Object.entries(tausch) as Array<[PlayerGeneratorAttributeKey, number]>) {
    const wert = (aus[a] ?? 0) + d;
    if (wert > 0) aus[a] = wert;
    else delete aus[a];
  }
  return aus;
}

const ALT_WOERTER = ["alt", "aus", "0", "false", "nein", "off"];

/** Der Stand, mit dem ein NEUES Spiel beginnt (Rueckweg `OLY_MATRIX_STAND=tdm-power`, `=speed-tdm` bzw. `=alt`, gelesen beim Anlegen). */
export function matrixStandNeuesSpiel(): MatrixStand {
  const wort = (process.env["NEXT_PUBLIC_OLY_MATRIX_STAND"] ?? process.env["OLY_MATRIX_STAND"] ?? "").trim().toLowerCase();
  if (ALT_WOERTER.includes(wort)) return "alt";
  return wort === "speed-tdm" || wort === "tdm-power" ? wort : "max30";
}
