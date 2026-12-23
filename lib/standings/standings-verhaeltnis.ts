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
import { SEASON_DISCIPLINE_AREA_GROUPS, SEASON_DISCIPLINE_KEY_TO_CATALOG_ID, type SeasonDisciplineAreaId } from "@/lib/season/season-discipline-area-groups";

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
  return gefunden ? summe : null;
}

/**
 * SEITENSTAND DER SAISON (19.12., Chris: „das 9:7 taucht gar nicht auf“): die Summe der Ergebnisse, die in den
 * Disziplinen gezeigt wurden, je Team `fuer:gegen`. Dieselben gebuchten Zeilen wie `summiereSaisonVerhaeltnis`, also
 * gilt fuer jede vollstaendige Zeile `fuer - gegen = verhaeltnis` und die Diff im Saisonstand IST die Differenz dieser
 * beiden Zahlen. Quelle je Zeile:
 *   - Duell: `ergebnisNormiert` = [eigen, gegner] (Skala E1; dort ist `eigen - gegner = verhaeltnis` garantiert),
 *   - Vierergruppe: `miniDmPod.wert` fuer das Team, dagegen der Gruppenmittelwert (`wert - verhaeltnis`).
 * Eine Zeile mit `verhaeltnis`, aber ohne eines von beiden (sehr alter Spielstand), macht das Team `vollstaendig: false`;
 * die Anzeige zeigt dann nur die Diff, nie eine erfundene Summe.
 * `null` unter denselben Bedingungen wie `summiereSaisonVerhaeltnis`.
 */
export type SaisonSeitenstand = { fuer: number; gegen: number; vollstaendig: boolean };

export function summiereSaisonSeitenstand(
  gameState: Pick<GameState, "seasonState">,
  seasonId: string,
  options: { zusaetzlicheMatchdayResultId?: string | null } = {},
): Map<string, SaisonSeitenstand> | null {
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
  const summe = new Map<string, SaisonSeitenstand>();
  let gefunden = false;
  for (const row of gameState.seasonState.disciplineResults ?? []) {
    if (!gewerteteIds.has(row.matchdayResultId)) continue;
    if (typeof row.verhaeltnis !== "number" || !Number.isFinite(row.verhaeltnis)) continue;
    gefunden = true;
    const bisher = summe.get(row.teamId) ?? { fuer: 0, gegen: 0, vollstaendig: true };
    const norm = row.ergebnisNormiert;
    const podWert = row.miniDmPod?.wert;
    if (Array.isArray(norm) && Number.isFinite(norm[0]) && Number.isFinite(norm[1])) {
      bisher.fuer += norm[0];
      bisher.gegen += norm[1];
    } else if (typeof podWert === "number" && Number.isFinite(podWert)) {
      bisher.fuer += podWert;
      bisher.gegen += podWert - row.verhaeltnis;
    } else {
      bisher.vollstaendig = false;
    }
    summe.set(row.teamId, bisher);
  }
  return gefunden ? summe : null;
}

/** disciplineId → Bereich (POW/SPE/MEN/SOC). Die gebuchten Zeilen tragen KATALOG-Ids („mini-dm“), die Gruppen Tabellen-Schlüssel („mini_dm“). */
const AREA_BY_DISCIPLINE_ID = new Map<string, SeasonDisciplineAreaId>(
  SEASON_DISCIPLINE_AREA_GROUPS.flatMap((group) => group.keys.map((key) => [SEASON_DISCIPLINE_KEY_TO_CATALOG_ID[key], group.id] as const)),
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
