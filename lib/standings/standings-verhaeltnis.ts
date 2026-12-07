/**
 * PUNKTEVERHAELTNIS IN DER TABELLE (docs/design/pps-duell-bruecke-punkteverhaeltnis-16-10.md).
 *
 * Die Saisonspalte `verhaeltnis` ist die Summe der ±D-Werte aller gebuchten Battle-Duelle eines
 * Teams (`DisciplineResultRecord.verhaeltnis`). Sie wird bei jedem Lesen AUS DEN GEBUCHTEN
 * ERGEBNISZEILEN NEU SUMMIERT, nicht inkrementell fortgeschrieben: ein `forceReplace` desselben
 * Spieltags ersetzt dessen Zeilen (`legacy-matchday-result-apply-service.ts`), die Summe ist damit
 * automatisch idempotent — ohne eine zweite Baseline-Mechanik neben `matchdayBaselinePoints`.
 *
 * `null` statt einer leeren Map, wenn in der Saison KEINE Zeile ein Verhaeltnis traegt — jeder
 * Manager-Save (und jeder Battle-Save vor dieser Aenderung) bleibt damit in Sortierung und
 * geschriebenem Stand bit-identisch.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { SEASON_DISCIPLINE_AREA_GROUPS, type SeasonDisciplineAreaId } from "@/lib/season/season-discipline-area-groups";

export function summiereSaisonVerhaeltnis(
  gameState: Pick<GameState, "seasonState">,
  seasonId: string,
  options: { zusaetzlicheMatchdayResultId?: string | null } = {},
): Map<string, number> | null {
  const gewerteteIds = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter(
        (result) =>
          result.seasonId === seasonId &&
          (result.status === "preview_applied" || result.id === options.zusaetzlicheMatchdayResultId),
      )
      .map((result) => result.id),
  );
  if (gewerteteIds.size === 0) return null;
  const summe = new Map<string, number>();
  let gefunden = false;
  for (const row of gameState.seasonState.disciplineResults ?? []) {
    if (!gewerteteIds.has(row.matchdayResultId)) continue;
    if (typeof row.verhaeltnis !== "number" || !Number.isFinite(row.verhaeltnis)) continue;
    gefunden = true;
    summe.set(row.teamId, (summe.get(row.teamId) ?? 0) + row.verhaeltnis);
  }
  // TABELLEN-DIFFERENZ (07.12.): Zeilen tragen eine Nachkommastelle -- die Summe ohne Gleitkomma-Rest (ganzzahlige
  // E1-Summen bleiben unveraendert).
  for (const [teamId, wert] of summe) summe.set(teamId, Math.round(wert * 10) / 10);
  return gefunden ? summe : null;
}

/**
 * Punkteverhaeltnis der Saison VOR einem Spieltag (Rang-Prognose der Spieltagswertung, 07.12.): dieselbe Summe wie
 * `summiereSaisonVerhaeltnis`, ohne die Zeilen dieses Spieltags (ob schon gebucht oder nicht). `null` ohne Werte.
 */
export function summiereSaisonVerhaeltnisVor(
  gameState: Pick<GameState, "seasonState">,
  seasonId: string,
  matchdayId: string,
): Map<string, number> | null {
  const ohne = {
    seasonState: {
      ...gameState.seasonState,
      matchdayResults: (gameState.seasonState.matchdayResults ?? []).filter((r) => r.matchdayId !== matchdayId),
    },
  };
  return summiereSaisonVerhaeltnis(ohne, seasonId);
}

/** disciplineId → Bereich (POW/SPE/MEN/SOC), einmal aus `SEASON_DISCIPLINE_AREA_GROUPS` gebaut. */
const AREA_BY_DISCIPLINE_ID = new Map<string, SeasonDisciplineAreaId>(
  SEASON_DISCIPLINE_AREA_GROUPS.flatMap((group) => group.keys.map((key) => [key, group.id] as const)),
);

/**
 * DIESELBE SUMME WIE OBEN, NUR JE BEREICH (POW/SPE/MEN/SOC) — Saisonstand-Auftrag Chris, 19.10.:
 * „neben der Hauptpunktzahl in Klammern noch das Torverhältnis" je Achsen-Spalte. Keine neue
 * Rechnung: dieselben `DisciplineResultRecord.verhaeltnis`-Zeilen wie `summiereSaisonVerhaeltnis`,
 * nur zusätzlich nach dem Bereich ihrer `disciplineId` gruppiert statt nur nach Team summiert.
 *
 * `null` statt einer leeren Map unter denselben Bedingungen wie oben (Manager-Save, Battle-Save
 * ohne eine einzige Verhaeltnis-Zeile in der Saison) — ein fehlendes Battle-Duell-System liefert
 * hier nichts Erfundenes.
 */
export function summiereSaisonVerhaeltnisProBereich(
  gameState: Pick<GameState, "seasonState">,
  seasonId: string,
  options: { zusaetzlicheMatchdayResultId?: string | null } = {},
): Map<string, Record<SeasonDisciplineAreaId, number | null>> | null {
  const gewerteteIds = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter(
        (result) =>
          result.seasonId === seasonId &&
          (result.status === "preview_applied" || result.id === options.zusaetzlicheMatchdayResultId),
      )
      .map((result) => result.id),
  );
  if (gewerteteIds.size === 0) return null;
  const summe = new Map<string, Record<SeasonDisciplineAreaId, number | null>>();
  let gefunden = false;
  for (const row of gameState.seasonState.disciplineResults ?? []) {
    if (!gewerteteIds.has(row.matchdayResultId)) continue;
    if (typeof row.verhaeltnis !== "number" || !Number.isFinite(row.verhaeltnis)) continue;
    const area = AREA_BY_DISCIPLINE_ID.get(row.disciplineId);
    if (!area) continue;
    gefunden = true;
    const bisher = summe.get(row.teamId) ?? { pow: null, spe: null, men: null, soc: null };
    bisher[area] = (bisher[area] ?? 0) + row.verhaeltnis;
    summe.set(row.teamId, bisher);
  }
  return gefunden ? summe : null;
}
