/**
 * Organic marginal-utility squad builder — discipline need derivation (Master-Plan P1).
 *
 * See docs/design/draft-composition-organic-masterplan.md. PURE functions, not wired into any
 * game logic yet. Blends team identity (which axes the team cares about) with roster-gap
 * pressure (how under-covered a discipline currently is) into a 0–1 need weight per discipline,
 * then aggregates those up to the four core axes for quality weighting.
 */

import { marginalCoverageValue } from "./coverage-curve";
import {
  CATEGORY_TO_AXIS,
  CORE_AXES,
  SOLIDE_THRESHOLD,
  type CoreAxis,
  type DisciplineNeed,
  type OrganicDiscipline,
  type OrganicPlayerView,
} from "./types";

/** Weight given to the identity term vs. the roster-gap term in the needWeight blend. */
const IDENTITY_WEIGHT = 0.5;

// ANPASSUNG B3 (flag-gated OLY_DRAFT_IDFIT): on a near-empty roster the gap term is a uniform 1.0
// (ANCHORS[0]) for EVERY discipline, so the plain 0.5/0.5 blend adds a flat +0.5 sockel that plättet
// the identity spread — the first (most expensive) picks come out almost identity-blind. To fix, the
// identity share of the blend ramps up when the squad is sparse and fades back to the base 0.5 by
// EMPTINESS_REF players. This is draft/rebuild-scoped BY CONSTRUCTION: a filled follow-season roster
// (~15-18) has emptiness 0 → exactly the old behaviour, so in-season need derivation is untouched.
const IDFIT_NEED_BOOST_ENABLED = process.env.OLY_DRAFT_IDFIT === "1";
const IDENTITY_WEIGHT_EMPTY = 0.85;
const EMPTINESS_REF = 8;

function identityBlendWeight(squadSize: number): number {
  if (!IDFIT_NEED_BOOST_ENABLED) return IDENTITY_WEIGHT;
  const emptiness = clamp01(1 - squadSize / EMPTINESS_REF);
  return IDENTITY_WEIGHT + (IDENTITY_WEIGHT_EMPTY - IDENTITY_WEIGHT) * emptiness;
}

/**
 * Compute a per-discipline need for a squad: how covered it already is, and a 0–1 needWeight
 * blending team identity (axis weight) with the roster gap (fewer covered players → higher
 * need, via the coverage curve's marginal value).
 */
export function computeDisciplineNeeds(
  squad: OrganicPlayerView[],
  identityAxisWeights: Record<CoreAxis, number>,
  disciplines: OrganicDiscipline[],
): DisciplineNeed[] {
  return disciplines.map((discipline) => {
    const coveredCount = squad.reduce((count, player) => {
      const rating = player.disciplineRatings[discipline.id] ?? 0;
      return rating > SOLIDE_THRESHOLD ? count + 1 : count;
    }, 0);

    const axis = CATEGORY_TO_AXIS[discipline.category];
    const identityWeight = identityAxisWeights[axis] ?? 0;
    const gapTerm = marginalCoverageValue(coveredCount);
    const idW = identityBlendWeight(squad.length);
    const needWeight = clamp01(idW * identityWeight + (1 - idW) * gapTerm);

    return {
      disciplineId: discipline.id,
      category: discipline.category,
      needWeight,
      coveredCount,
    };
  });
}

/**
 * Aggregate per-discipline needWeights up to the four core axes (summing each discipline's
 * needWeight into its CATEGORY_TO_AXIS axis), then normalize so the four axis weights sum to 1.
 * Falls back to a flat 0.25 per axis if every aggregate is zero.
 */
export function deriveNeedAxisWeights(needs: DisciplineNeed[]): Record<CoreAxis, number> {
  const totals: Record<CoreAxis, number> = { pow: 0, spe: 0, men: 0, soc: 0 };

  for (const need of needs) {
    const axis = CATEGORY_TO_AXIS[need.category];
    totals[axis] += need.needWeight;
  }

  const sum = CORE_AXES.reduce((acc, axis) => acc + totals[axis], 0);
  if (sum <= 0) {
    return { pow: 0.25, spe: 0.25, men: 0.25, soc: 0.25 };
  }

  const normalized: Record<CoreAxis, number> = { pow: 0, spe: 0, men: 0, soc: 0 };
  for (const axis of CORE_AXES) {
    normalized[axis] = totals[axis] / sum;
  }
  return normalized;
}

// ---------------------------------------------------------------------------------------------------------------------------------------------
// DISZIPLIN-LAGE GEGEN DAS LIGA-FELD (Paket K6 „Startdraft mit Plan“, `docs/regeln/ki-draft-plan.md`; K4 nutzt dieselben Funktionen).
// Rein: wer ruft, bestimmt, welche Werte der Klub sehen darf (eigene Spieler exakt, fremde durch den KI-Nebel).
// ---------------------------------------------------------------------------------------------------------------------------------------------

/** Eine Disziplin mit ihren Einsatzplätzen je Spieltag. */
export type LageDisziplin = { id: string; category: OrganicDiscipline["category"]; plaetze: number };

/** Disziplinwerte eines Spielers (so wie der fragende Klub sie sieht). */
export type LageWerte = Partial<Record<string, number>>;

export type DisziplinLage = {
  disciplineId: string;
  category: OrganicDiscipline["category"];
  plaetze: number;
  /** Mittel der besten `plaetze` eigenen Werte; unbesetzte Plätze zählen 0. */
  eigen: number;
  /** Der schwächste Wert, der noch zu den besten `plaetze` gehört (0, solange ein Platz unbesetzt ist): darüber verbessert ein Zugang die Disziplin. */
  schwelle: number;
  /** Ab diesem Mittel steht der Klub im mittleren Liga-Feld. */
  mitte: number;
  /** `eigen` liegt unter `mitte`. */
  hinten: boolean;
};

/** So viele der Gegner darf ein Klub im Mittelfeld vor sich haben: die Linie liegt damit etwas über dem letzten Viertel (Rang 14 von 20). */
const MITTE_ANTEIL = 0.65;
/** Disziplinen mit so vielen Plätzen bringen 3 statt 2 Punkte je Sieg (Stempel `dreiPunkte`). */
const DREI_PUNKTE_AB_PLAETZEN = 5;
/** Ein Zugang, der eine Disziplin ganz ins Mittelfeld bringt, zählt um so viel extra (in Anteilen der Linie). */
const SPRUNG_ZUSCHLAG = 0.08;
/** Ein knapper Rückstand zählt viel, ein hoffnungsloser wenig: Gewicht = (eigen / Linie) hoch diesen Exponenten. */
const NAEHE_EXPONENT = 3;
/** Ab so vielen hinteren (verfolgten) Disziplinen zählt der Zuschlag voll; mit einer einzigen gar nicht. */
const VOLLER_BEDARF_AB = 8;

function staerke(kader: readonly LageWerte[], disciplineId: string, plaetze: number): { eigen: number; schwelle: number } {
  const beste = kader.map((werte) => werte[disciplineId] ?? 0).sort((a, b) => b - a).slice(0, plaetze);
  const eigen = beste.reduce((summe, wert) => summe + wert, 0) / Math.max(1, plaetze);
  return { eigen, schwelle: beste.length >= plaetze ? (beste[plaetze - 1] ?? 0) : 0 };
}

/** Je Disziplin die Mittelfeld-Linie aus den Kadern der Gegner (0 ohne Gegner). */
export function ligaMittelfeld(gegner: ReadonlyArray<readonly LageWerte[]>, disziplinen: readonly LageDisziplin[]): Record<string, number> {
  const linien: Record<string, number> = {};
  for (const disziplin of disziplinen) {
    const stark = gegner.map((kader) => staerke(kader, disziplin.id, disziplin.plaetze).eigen).sort((a, b) => b - a);
    linien[disziplin.id] = stark.length ? stark[Math.min(stark.length - 1, Math.floor(stark.length * MITTE_ANTEIL))]! : 0;
  }
  return linien;
}

/** Wo steht der Kader je Disziplin im Vergleich zum Mittelfeld (`ligaMittelfeld`)? */
export function disziplinLage(kader: readonly LageWerte[], mitte: Readonly<Record<string, number>>, disziplinen: readonly LageDisziplin[]): DisziplinLage[] {
  return disziplinen.map((disziplin) => {
    const { eigen, schwelle } = staerke(kader, disziplin.id, disziplin.plaetze);
    const linie = mitte[disziplin.id] ?? 0;
    return { disciplineId: disziplin.id, category: disziplin.category, plaetze: disziplin.plaetze, eigen, schwelle, mitte: linie, hinten: eigen < linie };
  });
}

/**
 * Bewusste Spezialisierung: so viele Disziplinen verfolgt der Klub nicht. 2 bei ausgeglichener Identität, bis 5 bei einer sehr einseitigen.
 * Gewählt werden die, deren Achse ihm am wenigsten bedeutet, darin die mit dem größten Rückstand. Keine Sperre: nur der Zuschlag entfällt dort.
 */
export function aufgegebeneDisziplinen(lage: readonly DisziplinLage[], identityAxisWeights: Record<CoreAxis, number>): Set<string> {
  const summe = CORE_AXES.reduce((acc, axis) => acc + (identityAxisWeights[axis] ?? 0), 0) || 1;
  const gewicht = (category: DisziplinLage["category"]) => (identityAxisWeights[CATEGORY_TO_AXIS[category]] ?? 0) / summe;
  const spitze = Math.max(...CORE_AXES.map((axis) => (identityAxisWeights[axis] ?? 0) / summe));
  const anzahl = 2 + Math.round(3 * clamp01((spitze - 0.25) / 0.25));
  const anteil = (zeile: DisziplinLage) => (zeile.mitte > 0 ? zeile.eigen / zeile.mitte : 1);
  return new Set(
    [...lage]
      .sort((a, b) => gewicht(a.category) - gewicht(b.category) || anteil(a) - anteil(b) || a.disciplineId.localeCompare(b.disciplineId))
      .slice(0, anzahl)
      .map((zeile) => zeile.disciplineId),
  );
}

/**
 * Wie viel bringt dieser Zugang die hinteren Disziplinen Richtung Mittelfeld? Summe über die verfolgten hinteren Disziplinen:
 * Zugewinn am Mittel der besten Plätze bis höchstens zur Linie (als Anteil der Linie), plus ein Zuschlag für den Sprung darüber, gewichtet nach Nähe zur
 * Linie; 3-Punkte-Disziplinen ×1,5. Wer kaum hinten liegt, jagt dem nicht nach (Bedarf), damit starke Klubs ihre Eigenart behalten.
 */
export function lageHebung(werte: LageWerte, lage: readonly DisziplinLage[], aufgegeben: ReadonlySet<string>): number {
  let summe = 0;
  const offen = lage.filter((zeile) => zeile.hinten && !aufgegeben.has(zeile.disciplineId)).length;
  const bedarf = clamp01((offen - 1) / (VOLLER_BEDARF_AB - 1));
  for (const zeile of lage) {
    if (!zeile.hinten || zeile.mitte <= 0 || aufgegeben.has(zeile.disciplineId)) continue;
    const zugewinn = Math.max(0, (werte[zeile.disciplineId] ?? 0) - zeile.schwelle) / zeile.plaetze;
    if (zugewinn <= 0) continue;
    const luecke = zeile.mitte - zeile.eigen;
    const anteil = Math.min(zugewinn, luecke) / zeile.mitte + (zugewinn >= luecke ? SPRUNG_ZUSCHLAG : 0);
    summe += anteil * Math.pow(zeile.eigen / zeile.mitte, NAEHE_EXPONENT) * (zeile.plaetze >= DREI_PUNKTE_AB_PLAETZEN ? 1.5 : 1);
  }
  return summe * bedarf;
}

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}
