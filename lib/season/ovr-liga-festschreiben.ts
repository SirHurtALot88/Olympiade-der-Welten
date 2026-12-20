import type { GameState, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { getLeagueTeamIds, isLeagueSplitActive } from "@/lib/season/league-split";
import { ovrLigaSkala, ovrLigaWertOffen } from "@/lib/foundation/ovr-sicht";

/**
 * OVR AUF DER SKALA UNSERER LIGA, AM SAISONENDE FESTGESCHRIEBEN (Chris, 20.12.: „der Overall-Wert in dem Karriereslot … immer auf unsere
 * Liga beziehen, damit es historisch passt … ich will ungern zwei Kennzahlen“). Es gibt dafür genau EINE Zahl: dieselbe Formel wie
 * „OVR Liga“ (`ovr-sicht.ts`), Maßstab = Liga 1 (die Liga der Spitze), auch für Spieler im Ausland oder ohne Kader.
 * NICHT gekappt (Chris, 20.12.): besser als unser Bester = über 100, schwächer als unser Schwächster = unter 0.
 * Ohne Ligatrennung gibt es keine Liga-Skala, dann wird nichts geschrieben (kein erfundener Wert).
 */
const MASSSTAB_LIGA = "liga1" as const;

type Zeile = { rawOvrScore?: number | null; ovrNormalized?: number | null };

/** OVR-Liga je Spieler-Id (gerundet auf 2 Stellen) für alle Spieler, deren Rohwert bekannt ist; leer ohne Ligatrennung. */
export function berechneOvrLigaJeSpieler(gameState: GameState, ratingsById: ReadonlyMap<string, Zeile>): Map<string, number> {
  const ergebnis = new Map<string, number>();
  if (!isLeagueSplitActive(gameState)) return ergebnis;
  const massTeam = getLeagueTeamIds(gameState, MASSSTAB_LIGA)[0];
  if (!massTeam) return ergebnis;
  const zeilen = new Map<string, { ovrNormalized: number | null; rawOvrScore?: number | null }>();
  for (const [id, z] of ratingsById) zeilen.set(id, { ovrNormalized: z.ovrNormalized ?? null, rawOvrScore: z.rawOvrScore ?? null });
  const skala = ovrLigaSkala(gameState, massTeam, zeilen);
  if (!skala) return ergebnis;
  for (const [id, z] of ratingsById) {
    const roh = z.rawOvrScore;
    if (typeof roh !== "number" || !Number.isFinite(roh)) continue;
    ergebnis.set(id, ovrLigaWertOffen(roh, skala));
  }
  return ergebnis;
}

/** Der festgeschriebene Wert eines Spielers in einem Saison-Schnappschuss, oder `null` (Saison ohne gespeicherten Wert). */
export function leseOvrLiga(snapshot: Pick<SeasonSnapshotRecord, "playerPerformances" | "playerPerformanceSnapshots" | "ovrLigaOhneEinsatz">, playerId: string): number | null {
  const zeile =
    snapshot.playerPerformances?.find((e) => e.playerId === playerId) ??
    snapshot.playerPerformanceSnapshots?.find((e) => e.playerId === playerId);
  const wert = zeile?.ovrLiga ?? snapshot.ovrLigaOhneEinsatz?.[playerId];
  return typeof wert === "number" && Number.isFinite(wert) ? wert : null;
}
