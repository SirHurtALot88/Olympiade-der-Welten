import type { GameState, SponsorOffer, SponsorOfferComponent, SponsorRarity } from "@/lib/data/olyDataTypes";
import { SPONSOR_RARITIES } from "@/lib/sponsor/sponsor-curve-shapes";
import { buildTeamSeasonOverviewRows } from "@/lib/foundation/team-management-overview";
import { readLockedRankPayout } from "@/lib/sponsor/sponsor-economy-calibration";
import { LEAGUE_SIZE } from "@/lib/season/league-split";
import { sponsorRangBloecke, sponsorRangraumFuer } from "@/lib/sponsor/sponsor-rangmarke";
import { getTeamDisplaySalaryTotal } from "@/lib/sponsor/sponsor-team-salary-display";
import { formatNlNumber } from "@/components/foundation/new-look/nl-tones";
import {
  getTeamAxisRank,
  parseAxisTargetValue,
  type SponsorAxisKey,
} from "@/lib/sponsor/sponsor-special-objectives";
import { sponsorV3CardByKey } from "@/lib/sponsor/sponsor-v3-model";
import { sponsorV4AxisDefinition, sponsorV4AxisKeyFromSpecialKey } from "@/lib/sponsor/sponsor-v4-axes";
import {
  getSponsorV3Terms, sponsorV3GuaranteedLadder, sponsorV3Settle, sponsorV3StandardDeviation,
} from "@/lib/sponsor/sponsor-v3-offer-service";

export type SponsorChallengeDifficulty = "leicht" | "mittel" | "hart";

export type SponsorSpecialPresentation = {
  specialKey: string;
  headline: string;
  detail: string;
  axisKey: SponsorAxisKey | null;
  axisLabel: string | null;
  difficulty: SponsorChallengeDifficulty;
  difficultyLabel: string;
};

export type SponsorOfferPresentation = {
  isChallenge: boolean;
  isGolden: boolean;
  offerBadge: string | null;
  special: SponsorSpecialPresentation | null;
  /**
   * SPONSORSYSTEM V3: die Struktur der Karte, fertig fuer die Anzeige. `null` = Angebot ohne
   * V3-Konditionen (nur in einem Spielstand moeglich, dessen Angebote noch nicht neu erzeugt wurden).
   *
   * WARUM EIGENE FELDER statt der alten `rewardCash`-Kacheln: die V3-Karte hat Achsen, die es
   * vorher nicht gab — einen Kurven-Tilt gegen den eingefrorenen Erwartungsanker und ein Sonderziel
   * mit SOCKELABZUG. Wer das in Belohnungs-Kacheln presst, zeigt Zahlen ohne die Bedingung, unter
   * der sie gelten; genau daran erkennt der Spieler sonst nicht, dass er auch VERLIEREN kann.
   */
  v3: SponsorV3Presentation | null;
};

/** Anzeigefertige V3-Struktur. Alle Betraege sind die, aus denen das Settlement zahlt. */
export type SponsorV3Presentation = {
  cardKey: string;
  cardName: string;
  cardNote: string;
  /** Kurven-Tilt der Karte in Prozent: negativ = gedaempft, 0 = Benchmark, positiv = verstaerkt. */
  tiltPercent: number;
  /** Startrang, gegen den der Platzierungsbonus der Leiter rechnet. */
  startRank: number;
  /** Eingefrorener Erwartungsanker — der Betrag, um den die Karte dreht. */
  anchor: number;
  /** Garantiert auf JEDEM Endrang — der Boden der Karte. */
  guaranteedFloor: number;
  /** Auszahlung bei Titelgewinn, ohne Sonderziel. */
  guaranteedTop: number;
  /** Streuung der Karte ueber die Erwartungsverteilung — die Risikoachse. */
  risk: number;
  goal: {
    label: string;
    /** Praemie bei voller Erfuellung. */
    payout: number;
    /** Sockelabzug −p·G, der IMMER faellig wird (auch bei Erfolg schon eingepreist). */
    upfrontCost: number;
    probability: number;
    difficultyLabel: string;
  } | null;
  /** Bestwert der Karte: Titel plus erreichtes Sonderziel. */
  maxPayout: number;
  /** Schlechtestwert: letzter Platz, Ziel verfehlt. */
  minPayout: number;
};

const AXIS_LABELS: Record<SponsorAxisKey, string> = {
  pow: "POW",
  spe: "SPE",
  men: "MEN",
  soc: "SOC",
};

const DIFFICULTY_LABELS: Record<SponsorChallengeDifficulty, string> = {
  leicht: "Leicht",
  mittel: "Mittel",
  hart: "Hart",
};

function resolveAxisDifficulty(currentRank: number | null, targetTopRank: number): SponsorChallengeDifficulty {
  if (currentRank == null) {
    return "mittel";
  }
  const gap = currentRank - targetTopRank;
  if (gap <= 2) {
    return "leicht";
  }
  if (gap <= 4) {
    return "mittel";
  }
  return "hart";
}

function resolveSalaryDifficulty(currentSalary: number, targetSalary: number): SponsorChallengeDifficulty {
  if (currentSalary <= 0 || targetSalary <= 0) {
    return "mittel";
  }
  const reductionRatio = (currentSalary - targetSalary) / currentSalary;
  if (reductionRatio <= 0.05) {
    return "leicht";
  }
  if (reductionRatio <= 0.12) {
    return "mittel";
  }
  return "hart";
}

function resolveTransferDifficulty(target: number): SponsorChallengeDifficulty {
  if (target <= 4) {
    return "leicht";
  }
  if (target <= 6) {
    return "mittel";
  }
  return "hart";
}

/**
 * Presentation-Metadaten für die Teil-B-Bonusziele (14 Standard + 6 Golden aus sponsor-special-objectives.ts:
 * buildBonusObjectiveComponent / buildGoldenObjectiveComponent). Ohne diese Tabelle fielen alle Keys außer den
 * vier Legacy-Keys (axis_rank_top / salary_pressure_max / transfer_profit_min / discipline_top3_count) in den
 * irreführenden Fallback „Kader-Breite über Form-Farben" (FIX F5a). Jeder Eintrag beschreibt, was das Team tun
 * muss (aus label/stages abgeleitet), plus eine plausible Schwierigkeit. `salary_pressure_max` (auch von
 * salary_discipline genutzt) wird weiterhin von der bestehenden Salary-Branch abgedeckt.
 */
const BONUS_OBJECTIVE_META: Record<string, { detail: string; difficulty: SponsorChallengeDifficulty }> = {
  // Standard-Bonusziele
  underdog_story: { detail: "Die Saison deutlich über der Qualitäts-Erwartung beenden", difficulty: "mittel" },
  momentum_series: { detail: "Mehrere starke Spieltage im oberen Ligadrittel liefern (Gesamtzahl, nicht am Stück)", difficulty: "mittel" },
  discipline_dominance: { detail: "Großen Kaderanteil in den Disziplin-Spitzenrängen stellen", difficulty: "mittel" },
  // axis_ascension wird gesondert behandelt (axisKey/axisLabel aus targetValue).
  fan_cult_player: { detail: "Einen Spieler an die Spitze seiner Marktwert-Klasse bringen (Medaillenplätze sammeln, der Wesenszug Fanliebling hilft)", difficulty: "hart" },
  homegrown_elevation: { detail: "Ein Eigengewächs in die Bracket-Elite entwickeln", difficulty: "hart" },
  rival_humiliation: { detail: "Den Rivalen in der Abschlusstabelle hinter sich lassen", difficulty: "mittel" },
  fan_infrastructure: { detail: "Einkommens-Gebäude ausbauen (Fanshop / Arena)", difficulty: "leicht" },
  form_color_cover: { detail: "Kader-Vielfalt über mehrere verschiedene Spielerklassen abdecken", difficulty: "leicht" },
  solvency_series: { detail: "Zum Saisonende mit positiver Kasse dastehen", difficulty: "leicht" },
  transfer_trader: { detail: "Positive Netto-Bilanz in der Wechselperiode erzielen", difficulty: "mittel" },
  sustainability_architect: { detail: "Gebäude-Einnahmen decken deren Unterhalt (selbsttragend, Einkommensgebäude nötig)", difficulty: "mittel" },
  fatigue_management: { detail: "Den Kader bis zum Saisonende frisch halten (niedrige Match-Fatigue)", difficulty: "mittel" },
  // Neue Ziele (Fable B)
  market_value_growth: { detail: "Den Gesamt-Marktwert des Kaders über die Saison steigern", difficulty: "mittel" },
  discipline_specialist: { detail: "In EINER benannten Disziplin einen Team-Spitzenplatz erreichen", difficulty: "mittel" },
  beliebtheit_climb: { detail: "Die Beliebtheit des Teams steigern (Siege, Helden, Infrastruktur)", difficulty: "mittel" },
  captain_era: { detail: "Einen Captain ernennen und ihn in der Disziplin-Spitze abliefern lassen", difficulty: "mittel" },
  injury_prevention: { detail: "Wenige Verletzungen über die Saison (Rotation/Belastung steuern)", difficulty: "mittel" },
  debt_payoff: { detail: "Bestehende Kredite über die Saison abbauen/tilgen", difficulty: "mittel" },
  facility_condition: { detail: "Die gebauten Gebäude gut instand halten (Ø Zustand hoch)", difficulty: "leicht" },
  contract_stability: { detail: "Auslaufende Verträge bis Saisonende verlängern", difficulty: "leicht" },
  // Golden-Bonusziele
  golden_fairytale: { detail: "Die Saison weit über der Erwartung beenden (Märchensaison)", difficulty: "hart" },
  golden_crowd_favorites: { detail: "Mehrere Publikumslieblinge (Bracket-Helden) formen", difficulty: "hart" },
  golden_talent_forge: { detail: "Mehrere Spieler stark im Marktwert entwickeln", difficulty: "hart" },
  golden_discipline_monopoly: { detail: "Mehrere Spieler in die Disziplin-Spitze bringen", difficulty: "hart" },
  golden_title_shock: { detail: "Als schwaches Team ganz nach oben klettern", difficulty: "hart" },
  golden_rival_deluxe: { detail: "Den Rivalen klar distanzieren (großer Rang-Vorsprung)", difficulty: "hart" },
};

/** Leitet aus den (optionalen) Stufen einer Bonusziel-Komponente eine kompakte Leiter-Beschreibung ab. */
function describeStageLadder(component: SponsorOfferComponent): string | null {
  const stages = component.stages;
  if (!stages || stages.length === 0) {
    return null;
  }
  return stages.map((entry) => entry.label).join(" / ");
}

function buildSpecialPresentation(input: {
  component: SponsorOfferComponent;
  gameState?: GameState;
  teamId?: string;
}): SponsorSpecialPresentation {
  const specialKey = input.component.specialKey ?? "unknown";
  const base = {
    specialKey,
    headline: input.component.label,
    detail: "",
    axisKey: null as SponsorAxisKey | null,
    axisLabel: null as string | null,
    difficulty: "mittel" as SponsorChallengeDifficulty,
    difficultyLabel: DIFFICULTY_LABELS.mittel,
  };

  // V4-ZIELACHSE. Ohne diesen Zweig fiele sie in den generischen Fallback ganz unten und stuende
  // dort als "Saison-Bonusziel — siehe Stufen" mit erfundener Schwierigkeit "mittel". Beides waere
  // falsch: eine Achse hat keine Stufen (sie ist stufenlos), und ihre Schwierigkeit ist per
  // Konstruktion fuer jedes Team dieselbe — sie misst den eigenen Zuwachs gegen die eigene
  // Ausgangslage. Genau das muss auf der Karte stehen, sonst waehlt der Mensch schlechter
  // informiert als die KI.
  const v4AxisKey = sponsorV4AxisKeyFromSpecialKey(specialKey);
  if (v4AxisKey) {
    const definition = sponsorV4AxisDefinition(v4AxisKey);
    const read = (tag: string): number | null => {
      const raw = typeof input.component.targetValue === "string"
        ? new RegExp(`(?:^|;)${tag}:([^;]*)`).exec(input.component.targetValue)?.[1]
        : null;
      const parsed = raw != null ? Number(raw) : NaN;
      return Number.isFinite(parsed) ? parsed : null;
    };
    const scale = read("axisscale") ?? definition.scale;
    const offset = read("axisoffset") ?? definition.offset;
    const baseline = read("axisbase");
    const ziel = Math.round((scale - offset) * 10) / 10;
    return {
      ...base,
      headline: `Zielachse · ${definition.label}`,
      difficulty: "mittel",
      difficultyLabel: DIFFICULTY_LABELS.mittel,
      // Jede Achse erklaert sich selbst (`erklaerung` in sponsor-v4-axes.ts). Vorher stand hier ein
      // Sammelsatz fuer alle fuenf Achsen — er sagte nie, WAS gezaehlt wird, und war fuer die
      // Entwicklungs-Achse sogar falsch: die hat gar keine Ausgangslage, gegen die man "Zuwachs
      // gegenueber dem Saisonstart" messen koennte. Gemeldet von Chris ("was bedeutet 20 Sprünge?").
      //
      // Das Leerzeichen zwischen Zahl und Einheit ist Absicht: vorher stand dort "20Sprünge".
      detail:
        definition.erklaerung.replace("{ziel}", `${ziel} ${definition.unit}`) +
        (baseline != null && baseline !== 0 ? ` · Ausgangswert ${baseline} ${definition.unit}` : "") +
        " · anteilige Auszahlung",
    };
  }

  if (specialKey === "axis_rank_top") {
    const parsed = parseAxisTargetValue(input.component.targetValue);
    const axisKey = parsed?.axis ?? null;
    const targetTopRank = parsed?.topRank ?? 16;
    let currentRank: number | null = null;
    if (input.gameState && input.teamId && axisKey) {
      const rows = buildTeamSeasonOverviewRows({ gameState: input.gameState });
      currentRank = getTeamAxisRank(rows, input.teamId, axisKey, input.gameState).rank;
    }
    const difficulty = resolveAxisDifficulty(currentRank, targetTopRank);
    return {
      ...base,
      axisKey,
      axisLabel: axisKey ? AXIS_LABELS[axisKey] : null,
      difficulty,
      difficultyLabel: DIFFICULTY_LABELS[difficulty],
      detail:
        currentRank != null
          ? `Aktuell #${currentRank} · Ziel Top ${targetTopRank}`
          : `Saisonziel: Top ${targetTopRank} in ${axisKey ? AXIS_LABELS[axisKey] : "Achse"}`,
    };
  }

  if (specialKey === "salary_pressure_max") {
    const target =
      typeof input.component.targetValue === "number"
        ? input.component.targetValue
        : Number(input.component.targetValue);
    let currentSalary = 0;
    if (input.gameState && input.teamId) {
      const row = buildTeamSeasonOverviewRows({ gameState: input.gameState }).find((entry) => entry.teamId === input.teamId);
      currentSalary = row?.salaryTotal ?? getTeamDisplaySalaryTotal(input.gameState, input.teamId);
    }
    const difficulty = resolveSalaryDifficulty(currentSalary, target);
    return {
      ...base,
      difficulty,
      difficultyLabel: DIFFICULTY_LABELS[difficulty],
      detail:
        currentSalary > 0
          ? `Aktuell ${formatNlNumber(currentSalary, 1)} C · Deckel ${Number.isFinite(target) ? formatNlNumber(target, 1) : "—"} C`
          : "Gehaltsdeckel einhalten",
    };
  }

  if (specialKey === "transfer_profit_min") {
    const target = typeof input.component.targetValue === "number" ? input.component.targetValue : 5;
    const difficulty = resolveTransferDifficulty(target);
    return {
      ...base,
      difficulty,
      difficultyLabel: DIFFICULTY_LABELS[difficulty],
      detail: `Netto-Transfergewinn mindestens ${target} C`,
    };
  }

  if (specialKey === "discipline_top3_count") {
    return {
      ...base,
      difficulty: "mittel",
      difficultyLabel: DIFFICULTY_LABELS.mittel,
      detail: "Disziplin-Ranglisten in der Saison",
    };
  }

  // Teil-B-Achsen-Aufstieg: eigene Branch, damit axisKey/axisLabel (aus targetValue) gesetzt sind.
  if (specialKey === "axis_ascension") {
    const parsed = parseAxisTargetValue(input.component.targetValue);
    const axisKey = parsed?.axis ?? null;
    const ladder = describeStageLadder(input.component);
    const difficulty: SponsorChallengeDifficulty = "mittel";
    const axisLabel = axisKey ? AXIS_LABELS[axisKey] : "Achse";
    return {
      ...base,
      axisKey,
      axisLabel: axisKey ? AXIS_LABELS[axisKey] : null,
      difficulty,
      difficultyLabel: DIFFICULTY_LABELS[difficulty],
      detail: ladder
        ? `${axisLabel} in der Saison verbessern · Stufen: ${ladder}`
        : `${axisLabel} in der Saison verbessern`,
    };
  }

  // Übrige Teil-B-Bonusziele (Standard + Golden) über die Metadaten-Tabelle; Detail um die Stufen-Leiter ergänzt.
  const meta = BONUS_OBJECTIVE_META[specialKey];
  if (meta) {
    const ladder = describeStageLadder(input.component);
    return {
      ...base,
      difficulty: meta.difficulty,
      difficultyLabel: DIFFICULTY_LABELS[meta.difficulty],
      detail: ladder ? `${meta.detail} · Stufen: ${ladder}` : meta.detail,
    };
  }

  // Generisch-korrekter Fallback (statt der irreführenden Kader-Breite-Meldung): wenn Stufen vorhanden sind,
  // aus ihnen ableiten, sonst neutral auf die Stufen verweisen.
  const ladder = describeStageLadder(input.component);
  return {
    ...base,
    difficulty: "mittel",
    difficultyLabel: DIFFICULTY_LABELS.mittel,
    detail: ladder ? `Saison-Bonusziel · Stufen: ${ladder}` : "Saison-Bonusziel — siehe Stufen",
  };
}

export function isChallengeSponsorOffer(offer: SponsorOffer): boolean {
  return offer.isChallengeOffer === true || offer.flavor.includes("Challenge-Sponsor");
}

export function isGoldenSponsorOffer(offer: SponsorOffer): boolean {
  return offer.isGolden === true;
}

export function buildSponsorOfferPresentation(input: {
  offer: SponsorOffer;
  gameState?: GameState;
  teamId?: string;
}): SponsorOfferPresentation {
  const isChallenge = isChallengeSponsorOffer(input.offer);
  const isGolden = isGoldenSponsorOffer(input.offer);
  const specialComponent = input.offer.components.find((component) => component.kind === "special") ?? null;
  // Golden koexistiert mit Challenge (kein CSS/Karten-Umbau hier — nur das Badge-Feld für die spätere UI).
  const badgeParts = [isGolden ? "Golden" : null, isChallenge ? "Challenge" : null].filter(
    (part): part is string => part != null,
  );
  return {
    isChallenge,
    isGolden,
    offerBadge: badgeParts.length > 0 ? badgeParts.join(" · ") : null,
    special: specialComponent
      ? buildSpecialPresentation({
          component: specialComponent,
          gameState: input.gameState,
          teamId: input.teamId ?? input.offer.teamId,
        })
      : null,
    v3: buildSponsorV3Presentation(input.offer, sponsorRangraumFuer(input.gameState)),
  };
}

/**
 * Baut die V3-Anzeige aus den EINGEFRORENEN Konditionen des Angebots — nicht aus einer zweiten
 * Rechnung. `sponsorV3GuaranteedLadder` und `sponsorV3Settle` sind exakt die Funktionen, aus denen
 * auch das Settlement zahlt; die Karte kann deshalb keine anderen Zahlen zeigen als die gebuchten.
 */
export function buildSponsorV3Presentation(
  offer: SponsorOffer,
  /**
   * Rangraum des Spielstands (`sponsorRangraumFuer`): bei Liga-Split liga-lokal 16. Neue Vertraege
   * haben dann selbst 16 Sprossen; Bestandsvertraege aus der laufenden Saison koennen noch 32 tragen,
   * ein Team einer 16er-Liga erreicht aber nur Platz 1..16 — der schlechteste ERREICHBARE Platz ist
   * deshalb Platz 16, nicht Sprosse 32.
   */
  leagueSize: number = LEAGUE_SIZE,
): SponsorV3Presentation | null {
  const terms = getSponsorV3Terms(offer);
  if (!terms) return null;
  const ladder = sponsorV3GuaranteedLadder(terms);
  const lastReachableRank = Math.max(1, Math.min(ladder.length, Math.round(leagueSize)));
  const card = sponsorV3CardByKey(terms.cardKey);
  const hasGoal = terms.goalSize > 0 && terms.goalKey != null;
  return {
    cardKey: terms.cardKey,
    cardName: terms.cardName,
    cardNote: card.note,
    tiltPercent: Math.round(terms.tilt * 100),
    startRank: terms.startRank,
    anchor: roundOfferCash(terms.anchor),
    guaranteedFloor: roundOfferCash(ladder[lastReachableRank - 1] ?? 0),
    guaranteedTop: roundOfferCash(ladder[0] ?? 0),
    risk: roundOfferCash(sponsorV3StandardDeviation(terms)),
    goal: hasGoal
      ? {
          label: terms.goalKey ?? "Sonderziel",
          payout: roundOfferCash(terms.goalSize),
          upfrontCost: roundOfferCash(terms.goalP * terms.goalSize),
          probability: Math.round(terms.goalP * 100) / 100,
          difficultyLabel: terms.goalP >= 0.55 ? "Leicht" : terms.goalP >= 0.35 ? "Mittel" : "Hart",
        }
      : null,
    maxPayout: roundOfferCash(sponsorV3Settle(terms, 1, 1)),
    minPayout: roundOfferCash(sponsorV3Settle(terms, lastReachableRank, 0)),
  };
}

export function getSponsorComponentKindLabel(kind: SponsorOfferComponent["kind"]) {
  if (kind === "base") return "Basis";
  if (kind === "rank") return "Gewinnstufen";
  if (kind === "improvement") return "Tabellenziel";
  if (kind === "overperformance") return "Überperformance";
  return "Sonderziel";
}

/**
 * Seltenheitsgrad-Label je Sponsor-Stufe (1–5). Ersetzt die frühere
 * Stern-Anzeige (`★n`) durch eine benannte, farbcodierbare Rarität
 * (Farben je Stufe: `.nl-sponsor-rarity.is-r{1..5}` in globals.css).
 */
export const SPONSOR_RARITY_LABELS: Record<number, string> = {
  1: "Gewöhnlich",
  2: "Solide",
  3: "Selten",
  4: "Episch",
  5: "Legendär",
};

export function getSponsorRarityLabel(tier: number): string {
  return SPONSOR_RARITY_LABELS[tier] ?? `Stufe ${tier}`;
}

/**
 * DIE SPROSSEN DER ANGEZEIGTEN GEWINNSTUFEN-LEITER — reine BESCHRIFTUNG, keine Oekonomie.
 *
 * Die Betraege kommen aus der eingefrorenen Leiter des Vertrags; diese Tabelle sagt nur, an welchen
 * Raengen die Karte Sprossen zeigt. Frueher stand hier die Meilenstein-Leiter der alten
 * Auszahlungsmathematik (`SPONSOR_RANK_MILESTONES` samt Bonus-Betraegen) — die Betraege sind mit dem
 * V3-Umbau entfallen, die Beschriftung ist geblieben.
 *
 * AUS DER LIGAGROESSE ABGELEITET, nicht fest verdrahtet: hier stand bis zum 10.11. eine feste
 * 32er-Leiter (Top 28 … Top 4, Meister), obwohl die Liga laengst 16 Teams hat. Chris: „die
 * sponsorenanzeige ist noch nicht auf 16 teams konfiguriert da sind es immernoch 32! … dann sollte
 * es für alle 2 plätze mehr cash geben statt alle 4". Schrittweite `leagueSize / 8`:
 *   16 Teams → Top 14 / 12 / 10 / 8 / 6 / 4 / 2 / Meister
 *   32 Teams (Legacy-Spielstaende ohne Liga-Split) → Top 28 / 24 / … / 4 / Meister wie bisher.
 */
export type SponsorRankLadderRung = { maxRank: number; label: string };

export function buildSponsorRankLadderRungs(leagueSize: number = LEAGUE_SIZE): SponsorRankLadderRung[] {
  return sponsorRangBloecke(leagueSize).map((maxRank) => ({
    maxRank,
    label: maxRank === 1 ? "Meister" : `Top ${maxRank}`,
  }));
}

/** Die Leiter bei der heutigen Ligagroesse (`LEAGUE_SIZE` = 16). */
export const SPONSOR_RANK_LADDER_RUNGS: readonly SponsorRankLadderRung[] = buildSponsorRankLadderRungs(LEAGUE_SIZE);

export type SponsorRankTierRow = {
  label: string;
  rankAt: number;
  absolutePayout: number;
};

function roundOfferCash(value: number) {
  return Math.round(value * 10) / 10;
}

/**
 * Letzter Liga-Rang = garantierter Boden: hier ist keine Gewinnstufe freigeschaltet,
 * der Sponsor zahlt nur die Basis. Sichtbar gemacht, damit Teams auch den Worst-Case
 * (Tabellen-Letzter, Platz 16) auf der Leiter sehen — nicht nur ab „Top 14".
 * Bei Legacy-Spielstaenden ohne Liga-Split ist der letzte Platz 32 (`sponsorRankFloorLabel(32)`).
 */
export const SPONSOR_RANK_FLOOR_AT = LEAGUE_SIZE;
export function sponsorRankFloorLabel(leagueSize: number = SPONSOR_RANK_FLOOR_AT): string {
  return `Platz ${leagueSize}`;
}
export const SPONSOR_RANK_FLOOR_LABEL = sponsorRankFloorLabel(SPONSOR_RANK_FLOOR_AT);

/** Absolute sponsor cash (basis + unlocked rank share) at each Gewinnstufe threshold. */
export function buildSponsorRankTierRows(input: {
  baseCash: number;
  /**
   * Audit #4: Die gelockte curveShape-Rang-Payout-Leiter (1..32) des Angebots — dieselbe, aus der das
   * Settlement zahlt (buildOfferRankPayoutLadderPreview). Ersetzt den früheren generischen
   * `rankCash`-Split nach Meilenstein-Gewichtung, der curveShape ignorierte und von der echten
   * Auszahlung abwich.
   */
  rankLadder: number[];
  /**
   * Zeigt die garantierte Boden-Stufe (letzter Rang, nur Basis) als unterste Sprosse an.
   * Opt-in, damit der bestehende Milestone-Contract (8 Stufen ab „Top 14") stabil bleibt.
   */
  includeFloorRung?: boolean;
  /**
   * Rangraum des Spielstands (`sponsorRangraumFuer`): 16 bei Liga-Split (Default, `LEAGUE_SIZE`),
   * 32 bei Legacy-Spielstaenden. Bestimmt Sprossen und Boden-Stufe — nicht die Betraege.
   */
  leagueSize?: number;
}): SponsorRankTierRow[] {
  // EINE LEERE LEITER IST KEINE LEITER. `buildOfferRankPayoutLadderPreview` liefert `[]`, wenn ein
  // Angebot keine V3-Konditionen traegt — und `readLockedRankPayout([], rang)` gibt 0 zurueck. Ohne
  // diese Wache entstuenden daraus neun Gewinnstufen, die ALLE denselben Betrag (`baseCash`) zeigen:
  // eine erfundene flache Leiter, die es so nie gab. Lieber gar keine Stufen als falsche.
  if (input.rankLadder.length === 0) {
    return [];
  }
  // `baseCash` ist die Basis-Komponente des Angebots = Payout an der LETZTEN SPROSSE der
  // eingefrorenen Leiter (`ladder[ladder.length − 1]`, heute Sprosse 32, siehe
  // `applySponsorV3TermsToOffers`). Jede Stufe zeigt `baseCash + (Leiterwert − dieser Anker)`, also
  // exakt den Leiterwert, aus dem das Settlement zahlt. Der Anker MUSS deshalb die letzte Sprosse
  // bleiben, auch wenn die Liga nur 16 Plaetze hat — mit Rang 16 als Anker stuende jede Stufe um
  // `ladder[15] − ladder[31]` zu niedrig da.
  const ladderAnchor = readLockedRankPayout(input.rankLadder, input.rankLadder.length);
  const stufeBei = (rank: number) =>
    roundOfferCash(input.baseCash + Math.max(0, readLockedRankPayout(input.rankLadder, rank) - ladderAnchor));
  const leagueSize = Math.max(2, Math.round(input.leagueSize ?? LEAGUE_SIZE));
  const milestoneRows = buildSponsorRankLadderRungs(leagueSize).map((milestone) => ({
    label: milestone.label,
    rankAt: milestone.maxRank,
    absolutePayout: stufeBei(milestone.maxRank),
  }));
  if (!input.includeFloorRung) {
    return milestoneRows;
  }
  // Boden-Stufe (schlechtester ERREICHBARER Rang, keine Gewinnstufe) an den Anfang — die Leiter
  // ist aufsteigend nach Schwierigkeit (schlechtester Rang zuerst). Bei 32 Sprossen und 32 Teams ist
  // das exakt `baseCash`, bei einer 16er-Liga der Leiterwert auf Platz 16.
  return [
    { label: sponsorRankFloorLabel(leagueSize), rankAt: leagueSize, absolutePayout: stufeBei(leagueSize) },
    ...milestoneRows,
  ];
}

/**
 * Eine Zeile der Settlement-Aufschluesselung, so viel davon, wie die Anzeige braucht.
 * Strukturell gehalten, damit die Komponente ihre `SponsorSettlementRow` direkt uebergeben kann.
 */
export type SponsorPayoutBreakdownRow = {
  kind: string;
  cashDelta: number;
};

export type SponsorPayoutBreakdown<T extends SponsorPayoutBreakdownRow> = {
  /** Die EINE Basiszeile, die oben als "Saisonbasis (garantiert)" steht. */
  baseRow: T | null;
  /** Alles Weitere, was das Fenster als Liste zeigen MUSS — inklusive der Posten, die abziehen. */
  otherRows: T[];
  /** Ueberschrift ueber dieser Liste; sie heisst nur "Sonderziele", wenn auch nur solche drinstehen. */
  otherRowsLabel: string;
};

/**
 * WELCHE SETTLEMENT-ZEILEN DAS DETAILFENSTER ZEIGT — und dass KEINE unter den Tisch faellt.
 *
 * Diese Auswahl stand als zwei Filterzeilen in `FoundationSponsorsNewLook`, und genau daran
 * verschwand seinerzeit die Vorschuss-Verrechnung: sie hatte kein eigenes Kind und trug ebenfalls
 * `kind: "base"`. `find(kind === "base")` nahm nur die erste Basiszeile (Saisonbasis),
 * `filter(kind !== "base" && kind !== "rank")` warf die zweite weg. Ein echter, in `projectedCash`
 * enthaltener ABZUG stand damit nirgends im Fenster: gemessen am Save `s2`, Team L-R (Rang 6) —
 * Leitersprosse 76,1, sichtbare Zeilen 82,1, tatsaechliche Auszahlung 66,7.
 *
 * Den Vorschuss gibt es inzwischen nicht mehr (sponsor-v3-model.ts), diese Auswahl aber schon: sie
 * ist die Zusage, dass eine KUENFTIGE Zeilenart nicht wieder still aus dem Fenster faellt. Deshalb
 * filtert sie nach IDENTITAET statt nach Kind — ausgeschlossen wird nur, was das Fenster ohnehin
 * schon anders zeigt: die
 * eine Basiszeile oben und — nur wenn die Gewinnstufen-Leiter wirklich gerendert wird — die
 * Rang-Zeile, die diese Leiter grafisch ersetzt. Alles andere landet in der Liste, egal welches
 * Kind es traegt; kuenftige Zeilenarten ueberleben die Auswahl damit automatisch.
 */
export function buildSponsorPayoutBreakdown<T extends SponsorPayoutBreakdownRow>(input: {
  settlementRows: readonly T[];
  /** Zeigt das Fenster die Gewinnstufen-Leiter? Nur dann ist die Rang-Zeile schon sichtbar. */
  showsRankLadder: boolean;
}): SponsorPayoutBreakdown<T> {
  const baseRow = input.settlementRows.find((entry) => entry.kind === "base") ?? null;
  const otherRows = input.settlementRows.filter(
    (entry) => entry !== baseRow && !(input.showsRankLadder && entry.kind === "rank"),
  );
  const hasSpecialRow = otherRows.some((entry) => entry.kind === "special");
  const hasNonSpecialRow = otherRows.some((entry) => entry.kind !== "special");
  const otherRowsLabel =
    hasSpecialRow && hasNonSpecialRow
      ? "Sonderziele & Verrechnungen"
      : hasSpecialRow
        ? "Sonderziele"
        : "Verrechnungen";
  return { baseRow, otherRows, otherRowsLabel };
}

/** Sortiermodi der Liga-Sponsorenübersicht (#78). */
export type LeagueSponsorSort = "cash" | "sponsor" | "team" | "tier";

/**
 * Zeilenform der Liga-Sponsorenübersicht, soweit die Sortierung sie braucht.
 * Strukturell gehalten, damit die Komponente ihre reichere Zeile direkt
 * uebergeben kann, ohne sie hier zu duplizieren.
 */
export type LeagueSponsorSortRow = {
  teamName: string;
  sponsorName: string | null;
  rarity: SponsorRarity | null;
  projectedCash: number | null;
  isGolden: boolean;
};

/**
 * Sortiert die Liga-Sponsorenübersicht nach dem gewaehlten Modus.
 *
 * Der Modus bestimmt die Reihenfolge allein. Golden-Card-Sponsoren wurden
 * frueher unabhaengig vom Modus nach ganz oben gezogen; im Cash-Modus stand
 * dadurch ein Golden-Team mit kleinem Betrag zwischen den groessten Betraegen
 * und die Spalte war sichtbar nicht mehr absteigend. Golden bleibt an der Karte
 * (goldener Rahmen + Badge) erkennbar und dient nur noch als Gleichstand-
 * Kriterium; der Teamname haelt die Reihenfolge danach stabil.
 */
export function sortLeagueSponsorRows<T extends LeagueSponsorSortRow>(rows: readonly T[], sort: LeagueSponsorSort): T[] {
  const compareByMode = (left: T, right: T): number => {
    if (sort === "team") {
      return left.teamName.localeCompare(right.teamName, "de", { sensitivity: "base" });
    }
    if (sort === "sponsor") {
      if (left.sponsorName == null && right.sponsorName == null) return 0;
      if (left.sponsorName == null) return 1;
      if (right.sponsorName == null) return -1;
      return left.sponsorName.localeCompare(right.sponsorName, "de", { sensitivity: "base" });
    }
    if (sort === "tier") {
      const leftOrder = left.rarity ? SPONSOR_RARITIES[left.rarity].order : -1;
      const rightOrder = right.rarity ? SPONSOR_RARITIES[right.rarity].order : -1;
      return rightOrder - leftOrder;
    }
    // "cash": voraussichtliche Auszahlung beim aktuellen Rang, absteigend.
    // Teams ohne Vertrag (null) sortieren ans Ende.
    return (right.projectedCash ?? -1) - (left.projectedCash ?? -1);
  };
  return [...rows].sort((left, right) => {
    const byMode = compareByMode(left, right);
    if (byMode !== 0) {
      return byMode;
    }
    if (left.isGolden !== right.isGolden) {
      return left.isGolden ? -1 : 1;
    }
    return left.teamName.localeCompare(right.teamName, "de", { sensitivity: "base" });
  });
}

/**
 * Deckungsgrad: traegt der Sponsor die laufenden Fixkosten des Teams?
 *
 * Die Liga-Uebersicht zeigte bisher nur den Betrag. Ein Betrag allein sagt aber nichts, solange die
 * Teams unterschiedlich gross sind — 90 sind fuer einen Kader mit 84 Gehalt etwas anderes als fuer
 * einen mit 48. Erst das Verhaeltnis ist ueber alle 32 Zeilen vergleichbar.
 *
 * Bezugsgroesse sind Gehaelter PLUS Gebaeude-Unterhalt, nicht die Gehaelter allein: der Sponsor-
 * Sockel wird auf genau diese Summe geankert (getTeamSponsorBaseReferenceTotal). Nur die Gehaelter
 * zu nehmen wuerde die Deckung systematisch zu gut aussehen lassen.
 *
 * `null`, wenn kein Vertrag laeuft oder das Team keine Fixkosten hat — dann gibt es nichts zu decken
 * und eine Prozentzahl waere eine erfundene Aussage.
 */
export function computeSponsorCostCoverage(projectedCash: number | null, fixedCostTotal: number): number | null {
  if (projectedCash == null || !Number.isFinite(projectedCash)) return null;
  if (!Number.isFinite(fixedCostTotal) || fixedCostTotal <= 0) return null;
  return projectedCash / fixedCostTotal;
}

export type SponsorCoverageTone = "good" | "warn" | "bad";

/**
 * Ampel zum Deckungsgrad. Die Schwellen sind bewusst nicht symmetrisch: ab 100 % traegt sich das
 * Team aus dem Sponsor allein, unter 85 % reisst die Luecke so weit auf, dass Preisgeld und
 * Transfers sie in einer normalen Saison nicht mehr schliessen.
 *
 * Die Farbe ist in der UI nur Verstaerkung — der Prozentwert steht daneben, damit die Aussage auch
 * ohne Farbunterscheidung ankommt.
 */
export function getSponsorCoverageTone(coverage: number): SponsorCoverageTone {
  if (coverage >= 1) return "good";
  if (coverage >= 0.85) return "warn";
  return "bad";
}
