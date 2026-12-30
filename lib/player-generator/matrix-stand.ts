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

export type MatrixStand = "alt" | "speed-tdm";

/** Aufschlag auf die offizielle Matrix im Stand "speed-tdm". Summe je Disziplin und je Attribut ist 0. */
export const MATRIX_TAUSCH: Readonly<Partial<Record<OfficialDisciplineWeightId, Partial<Record<PlayerGeneratorAttributeKey, number>>>>> = {
  tdm: { power: -6, speed: 6 },
  gewichtheben: { speed: -6, power: 6 },
};

export type MatrixStandQuelle = { seasonState?: { matrixStand?: string | null } | null } | null | undefined;

export function matrixStandFuer(gameState: MatrixStandQuelle): MatrixStand {
  return gameState?.seasonState?.matrixStand === "speed-tdm" ? "speed-tdm" : "alt";
}

export function matrixGewicht(attribut: PlayerGeneratorAttributeKey, disziplinId: string, stand: MatrixStand): number {
  const id = disziplinId as OfficialDisciplineWeightId;
  const grund = officialDisciplineWeightTable[attribut]?.[id] ?? 0;
  return stand === "speed-tdm" ? grund + (MATRIX_TAUSCH[id]?.[attribut] ?? 0) : grund;
}

/** Matrixzeile einer Disziplin, nur Attribute mit Gewicht > 0 (Konvention wie `officialDisciplineWeightMatrix`). */
export function matrixZeile(disziplinId: string, stand: MatrixStand): Partial<Record<PlayerGeneratorAttributeKey, number>> {
  const id = disziplinId as OfficialDisciplineWeightId;
  const grund = officialDisciplineWeightMatrix[id] ?? {};
  const tausch = stand === "speed-tdm" ? MATRIX_TAUSCH[id] : undefined;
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

/** Der Stand, mit dem ein NEUES Spiel beginnt (Rueckweg `OLY_MATRIX_STAND=alt`, gelesen beim Anlegen). */
export function matrixStandNeuesSpiel(): MatrixStand {
  const wort = (process.env["NEXT_PUBLIC_OLY_MATRIX_STAND"] ?? process.env["OLY_MATRIX_STAND"] ?? "").trim().toLowerCase();
  return ALT_WOERTER.includes(wort) ? "alt" : "speed-tdm";
}
