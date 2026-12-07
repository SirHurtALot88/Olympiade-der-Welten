/**
 * Scout-Urteil (Note 1+ bis 6, Empfehlung, Bericht) und seine Anzeige (FM27-Bewertungskreis).
 * Konzept: docs/design/scouting-ausbau-konzept-11-11.md, Abschnitte 1–3.
 *
 * CHRIS (10.11.) hat drei der fünf offenen Fragen aus dem PR beantwortet und hier als eigene
 * `describe`-Blöcke nachgezogen: Potenzial fließt jetzt gewichtet in die Note ein, aber erst bei
 * vollem Scouting (unten: „Potenzial …"); Preis vergleicht jetzt gegen Current Ability statt
 * rohem Achsen-Mittel (unten: „Preis/Leistung …"); und die Note-Sichtbarkeit darf nicht mehr vom
 * globalen Bauphasen-Schalter `DEBUG_FORCE_PLAYER_VISIBILITY` abhängen (unten: „Note-Fog …").
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import ScoutingModern from "@/app/foundation/scouting-modern/ScoutingModern";
import type { ScoutingHubV2ClientProps, ScoutingQueueRow } from "@/app/foundation/scouting-modern/scouting-modern-types";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import {
  buildScoutVerdict,
  formatScoutGradeDisplay,
  getScoutGradeVisibility,
  getScoutRecommendation,
  scoreToScoutGrade,
  type ScoutVerdict,
} from "@/lib/scouting/scout-verdict-service";

const TEAM = "M-M";

function player(id: string, axes: { pow: number; spe: number; men: number; soc: number }, marketValue: number): Player {
  return {
    id,
    name: id,
    rating: 60,
    marketValue,
    salaryDemand: 2,
    className: "Hero",
    race: "Human",
    alignment: "N",
    gender: "x",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: axes,
    preferredDisciplineIds: [],
    disciplineRatings: {},
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
    flavorEn: "",
    flavorDe: "",
    fatigue: 0,
    form: 0,
    potential: 70,
    trainingMode: null,
  } as Player;
}

/**
 * Kader: acht solide, aber auf SOC schwache Spieler. Markt: Vergleichsspieler aller Stärken zu
 * einem Preis, der mit der Stärke steigt (Ø-Achse 40 → 10 Mio, 60 → 30 Mio).
 *
 * `potentialByPlayerId` setzt `hiddenPotentialScore` (1..99, DIE Quelle laut
 * `resolvePlayerPotentialScoreFromGameState`) — bewusst mit `confidence: 0`, damit der
 * Potenzial-Record NICHT nebenbei den Scouting-Fortschritt (Auto-Reveal) anhebt; der Fortschritt
 * kommt in diesen Tests ausschließlich aus `certaintyByPlayerId`.
 */
function buildState(
  candidates: Player[],
  certaintyByPlayerId: Record<string, number> = {},
  potentialByPlayerId: Record<string, number> = {},
): GameState {
  const roster = Array.from({ length: 8 }, (_, index) => player(`r-${index}`, { pow: 50, spe: 48, men: 46, soc: 30 }, 15));
  const market = Array.from({ length: 30 }, (_, index) => {
    const level = 35 + index; // Ø-Achse 35..64
    return player(`m-${index}`, { pow: level, spe: level, men: level, soc: level }, Math.max(1, level - 30));
  });
  return {
    gamePhase: "season_active",
    season: { id: "season-2", name: "Season 2", year: 2, currentMatchday: 1, matchdayIds: ["md-1"] },
    seasonState: {
      seasonId: "season-2",
      schedule: [],
      standings: {},
      transferWishlist: [],
      scoutIntelByTeamId: {
        [TEAM]: Object.entries(certaintyByPlayerId).map(([playerId, certainty]) => ({
          playerId,
          teamId: TEAM,
          seasonId: "season-2",
          source: "wishlist_mirror" as const,
          certainty,
          startedAt: "2026-06-25T00:00:00.000Z",
          lastTickAt: null,
          ticksCompleted: 0,
        })),
      },
      teamFacilities: { [TEAM]: { facilities: { scouting_office: { level: 1, enabled: true } } } },
    },
    teams: [{ teamId: TEAM, name: "Mayhem", shortCode: TEAM, budget: 100, cash: 500, identityId: TEAM, humanControlled: true, rosterLimit: 14 }],
    teamIdentities: [{ teamId: TEAM, playerMin: 7, playerOpt: 10 }],
    players: [...roster, ...market, ...candidates],
    rosters: roster.map((entry) => ({ id: entry.id, teamId: TEAM, playerId: entry.id })),
    disciplines: [],
    playerPotential: Object.entries(potentialByPlayerId).map(([playerId, hiddenPotentialScore]) => ({
      playerId,
      potentialBand: "unknown" as const,
      hiddenPotentialScore,
      confidence: 0,
      source: "generated" as const,
    })),
  } as unknown as GameState;
}

describe("Scout-Note: Skala 1+ bis 6", () => {
  it("legt 16 Stufen gleichmäßig auf den Empfehlungswert 0..100", () => {
    expect(scoreToScoutGrade(100).label).toBe("1+");
    expect(scoreToScoutGrade(92).label).toBe("1+");
    expect(scoreToScoutGrade(91.9).label).toBe("1");
    expect(scoreToScoutGrade(74).label).toBe("2+");
    expect(scoreToScoutGrade(50)).toEqual({ label: "3", whole: 3 });
    expect(scoreToScoutGrade(8).label).toBe("5−");
    expect(scoreToScoutGrade(7.9)).toEqual({ label: "6", whole: 6 });
  });

  it("ordnet jeder ganzen Note eine Empfehlung zu, unbekannt bleibt ohne Urteil", () => {
    expect(getScoutRecommendation(1)).toEqual({ label: "Sofort holen", tone: "elite" });
    expect(getScoutRecommendation(2).label).toBe("Klare Empfehlung");
    expect(getScoutRecommendation(3).label).toBe("Solide Option");
    expect(getScoutRecommendation(4).label).toBe("Nur als Ergänzung");
    expect(getScoutRecommendation(6).label).toBe("Finger weg");
    expect(getScoutRecommendation(null).label).toBe("Noch kein Urteil");
  });

  it("zeigt die Note erst mit dem Scouting-Fortschritt schärfer: ? → Spanne → ≈ → genau", () => {
    expect(getScoutGradeVisibility(10)).toBe("unknown");
    expect(getScoutGradeVisibility(30)).toBe("range");
    expect(getScoutGradeVisibility(70)).toBe("approx");
    expect(getScoutGradeVisibility(100)).toBe("exact");
    expect(getScoutGradeVisibility(5, true)).toBe("exact");

    const base = { exactGrade: "2+", wholeGrade: 2, playerId: "x" };
    expect(formatScoutGradeDisplay({ ...base, visibility: "unknown" })).toEqual({ display: "?", wholeForLabel: null });
    expect(formatScoutGradeDisplay({ ...base, visibility: "approx" }).display).toBe("≈2");
    expect(formatScoutGradeDisplay({ ...base, visibility: "exact" }).display).toBe("2+");
    // Spanne: enthält die echte Note, bleibt in 1..6 und ist je Spieler stabil.
    for (const wholeGrade of [1, 2, 3, 4, 5, 6]) {
      for (const playerId of ["a", "b", "c", "d"]) {
        const first = formatScoutGradeDisplay({ exactGrade: String(wholeGrade), wholeGrade, playerId, visibility: "range" });
        const again = formatScoutGradeDisplay({ exactGrade: String(wholeGrade), wholeGrade, playerId, visibility: "range" });
        expect(first).toEqual(again);
        const [low, high] = first.display.split("–").map(Number);
        expect(low).toBeGreaterThanOrEqual(1);
        expect(high).toBeLessThanOrEqual(6);
        expect(high - low).toBe(1);
        expect([low, high]).toContain(wholeGrade);
      }
    }
  });
});

describe("buildScoutVerdict", () => {
  const star = player("star", { pow: 52, spe: 50, men: 50, soc: 72 }, 6);
  const dud = player("dud", { pow: 36, spe: 34, men: 33, soc: 22 }, 25);

  it("empfiehlt einen günstigen Spieler, der die SOC-Lücke schließt — mit Begründung", () => {
    const verdict = buildScoutVerdict({ gameState: buildState([star, dud]), teamId: TEAM, playerId: "star", forceVisible: true })!;
    expect(verdict.visibility).toBe("exact");
    expect(verdict.displayWholeGrade).toBeLessThanOrEqual(2);
    expect(["Sofort holen", "Klare Empfehlung"]).toContain(verdict.recommendation);
    const byId = Object.fromEntries(verdict.criteria.map((entry) => [entry.id, entry]));
    expect(byId.gap?.tone).toBe("positive");
    expect(byId.gap?.text).toContain("SOC");
    expect(byId.price?.tone).toBe("positive");
    expect(byId.skill?.tone).toBe("positive");
    expect(verdict.summary).toMatch(/^Ich würde es holen/);
    // Einordnung wie im Transfermarkt: Rang im Kader je Achse, SOC wäre die Nr. 1.
    const soc = verdict.axisComparison.find((row) => row.axis === "soc")!;
    expect(soc.rankLabel).toBe("#1/9");
    expect(soc.value).toBe(72);
  });

  it("rät von einem teuren, schwachen Spieler ab", () => {
    const verdict = buildScoutVerdict({ gameState: buildState([star, dud]), teamId: TEAM, playerId: "dud", forceVisible: true })!;
    expect(verdict.displayWholeGrade).toBeGreaterThanOrEqual(4);
    const byId = Object.fromEntries(verdict.criteria.map((entry) => [entry.id, entry]));
    expect(byId.price?.tone).toBe("negative");
    expect(byId.skill?.tone).toBe("negative");
    expect(verdict.summary).toMatch(/^Ich rate ab/);
  });

  it("verrät unter Nebel weder Note noch Achswerte — aber der Empfehlungswert ist derselbe", () => {
    const state = buildState([star]);
    const hidden = buildScoutVerdict({ gameState: state, teamId: TEAM, playerId: "star", forceVisible: false })!;
    const open = buildScoutVerdict({ gameState: state, teamId: TEAM, playerId: "star", forceVisible: true })!;
    expect(hidden.scoutingPercent).toBe(0);
    expect(hidden.gradeDisplay).toBe("?");
    expect(hidden.recommendation).toBe("Noch kein Urteil");
    expect(hidden.axisComparison.every((row) => row.value == null && row.rankLabel == null)).toBe(true);
    expect(hidden.criteria.find((entry) => entry.id === "skill")?.tone).toBe("neutral");
    expect(hidden.score).toBe(open.score);

    // Halb gescoutet (Level 1: voll ab 100 Certainty): Spanne, Ränge als Schätzung.
    const half = buildScoutVerdict({ gameState: buildState([star], { star: 40 }), teamId: TEAM, playerId: "star", forceVisible: false })!;
    expect(half.scoutingPercent).toBe(40);
    expect(half.visibility).toBe("range");
    expect(half.gradeDisplay).toMatch(/^\d–\d$/);
    expect(half.axisComparison.every((row) => row.value == null)).toBe(true);
    expect(half.axisComparison.find((row) => row.axis === "soc")?.rankLabel).toMatch(/^ca\. #/);
  });
});

describe("Potenzial fließt erst bei vollem Scouting in die Note ein (Chris, 10.11.)", () => {
  // Mittelstarker Kandidat (nicht an der Score-Obergrenze) — so zeigt ein Elite-Potenzial auch
  // sichtbar eine andere Note, statt an einer schon gekappten 100 zu verschwinden.
  const mid = player("pot-mid", { pow: 45, spe: 44, men: 40, soc: 35 }, 12);

  it("zählt ohne Potenzial-Record gar nicht mit — Basis-Kriterien werden exakt auf 100 hochskaliert", () => {
    const withoutRecord = buildScoutVerdict({ gameState: buildState([mid]), teamId: TEAM, playerId: "pot-mid", forceVisible: true })!;
    expect(withoutRecord.criteria.find((entry) => entry.id === "potential")).toBeUndefined();
    // Dieselbe Zahl, die auch vor dem Potenzial-Ausbau herauskam: die alten Gewichte
    // 35/20/20/15/10 sind exakt die mit 100/90 hochskalierten neuen Basis-Gewichte.
    expect(withoutRecord.score).toBeCloseTo(47.3, 1);
  });

  it("zeigt Potenzial ab 50 % nur als Hinweis — die Note bleibt dieselbe wie ohne Record", () => {
    const withoutRecord = buildScoutVerdict({ gameState: buildState([mid]), teamId: TEAM, playerId: "pot-mid", forceVisible: false })!;
    const state = buildState([mid], { "pot-mid": 60 }, { "pot-mid": 95 });
    const hinted = buildScoutVerdict({ gameState: state, teamId: TEAM, playerId: "pot-mid", forceVisible: false })!;
    expect(hinted.visibility).toBe("approx");
    const potential = hinted.criteria.find((entry) => entry.id === "potential");
    expect(potential?.tone).toBe("positive");
    expect(potential?.text).toContain("Zählt erst in die Note");
    expect(potential?.text).toContain("60 %");
    // Die Note selbst ist trotz Elite-Potenzial-Hinweis unverändert gegenüber „kein Record".
    expect(hinted.score).toBe(withoutRecord.score);
  });

  it("zählt gewichtet mit (Weight 10), sobald der Spieler komplett gescoutet ist", () => {
    const state = buildState([mid], {}, { "pot-mid": 95 });
    const notFull = buildScoutVerdict({ gameState: state, teamId: TEAM, playerId: "pot-mid", forceVisible: false })!;
    const full = buildScoutVerdict({ gameState: state, teamId: TEAM, playerId: "pot-mid", forceVisible: true })!;
    expect(notFull.score).toBeCloseTo(47.3, 1);
    // full = baseWeighted + Weight(potential) × Score(potential) = baseWeighted + 10 × 1,
    // waehrend notFull = baseWeighted × 100/90 ist — der Zuwachs ist also NICHT einfach 10
    // Punkte, sondern 10 − baseWeighted/9 (hier: 10 − 42,57/9 ≈ 5,3).
    expect(full.score).toBeGreaterThan(notFull.score);
    expect(full.score).toBeCloseTo(52.6, 1);
    const potential = full.criteria.find((entry) => entry.id === "potential");
    expect(potential?.score).toBeCloseTo(1, 5);
    expect(potential?.text).toContain("fließt jetzt in die Note mit ein");
  });

  it("niedriges Potenzial drückt die Note nach unten, sobald es voll gescoutet mitzählt", () => {
    const state = buildState([mid], {}, { "pot-mid": 20 });
    const notFull = buildScoutVerdict({ gameState: state, teamId: TEAM, playerId: "pot-mid", forceVisible: false })!;
    const full = buildScoutVerdict({ gameState: state, teamId: TEAM, playerId: "pot-mid", forceVisible: true })!;
    expect(full.score).toBeLessThan(notFull.score);
    expect(full.criteria.find((entry) => entry.id === "potential")?.tone).toBe("negative");
  });
});

describe("Preis/Leistung statt reiner Budget-Check (Chris, 10.11.)", () => {
  const star = player("star", { pow: 52, spe: 50, men: 50, soc: 72 }, 6);
  const dud = player("dud", { pow: 36, spe: 34, men: 33, soc: 22 }, 25);

  it("vergleicht gegen Spieler mit ähnlicher Current Ability, nicht gegen rohe Achsen-Mittel", () => {
    const verdict = buildScoutVerdict({ gameState: buildState([star, dud]), teamId: TEAM, playerId: "star", forceVisible: true })!;
    const price = verdict.criteria.find((entry) => entry.id === "price")!;
    expect(price.tone).toBe("positive");
    expect(price.text).toContain("vergleichbar starke Spieler kosten im Schnitt");
    expect(price.score).toBeGreaterThan(0.5);
  });

  it("der Budget-Hinweis bleibt ein Zusatztext und ändert die Note nicht", () => {
    const expensiveStar = player("expensive-star", { pow: 52, spe: 50, men: 50, soc: 72 }, 600);
    const state = buildState([expensiveStar]);
    const withBudgetHint = buildScoutVerdict({ gameState: state, teamId: TEAM, playerId: "expensive-star", forceVisible: true })!;
    const price = withBudgetHint.criteria.find((entry) => entry.id === "price")!;
    expect(price.text).toContain("übersteigt der Preis unser Cash");
    // Teuer im Vergleich zu seiner CA UND über dem Cash — beides steckt im selben Score, kein
    // separater Budget-Bonus/-Malus.
    expect(price.tone).toBe("negative");
  });
});

describe("Note-Fog ist unabhängig vom Bauphasen-Schalter DEBUG_FORCE_PLAYER_VISIBILITY (Chris, 10.11.)", () => {
  const star = player("star", { pow: 52, spe: 50, men: 50, soc: 72 }, 6);

  it("zeigt die Note weiterhin als „?“ bei 0 % — auch im Dev-Standard, wo der Schalter an ist", () => {
    // Ohne gesetzte Env-Variable ist der Schalter per Default AN (Standard in Dev, siehe
    // lib/foundation/debug-player-visibility.ts) — exakt der Zustand, in dem der Bug vorher
    // auftrat. `buildScoutVerdict` bekommt hier KEIN forceVisible übergeben, genau wie bei den
    // echten Aufrufen aus scouting-hub-targets-service.ts und scouting-report-service.ts.
    expect(process.env.NEXT_PUBLIC_DEBUG_PLAYER_ATTRIBUTES).not.toBe("0");
    const verdict = buildScoutVerdict({ gameState: buildState([star]), teamId: TEAM, playerId: "star" })!;
    expect(verdict.visibility).toBe("unknown");
    expect(verdict.gradeDisplay).toBe("?");
  });

  it("der Ring zeigt trotzdem immer den echten Fortschritt, nicht die Note", () => {
    const verdict = buildScoutVerdict({ gameState: buildState([star], { star: 40 }), teamId: TEAM, playerId: "star" })!;
    expect(verdict.scoutingPercent).toBe(40);
    expect(verdict.visibility).toBe("range");
  });
});

describe("Bewertungskreis und Scout-Bericht (Render, Scouting im neuen Stil)", () => {
  const verdict = buildScoutVerdict({
    gameState: buildState([player("star", { pow: 52, spe: 50, men: 50, soc: 72 }, 6)], { star: 64 }),
    teamId: TEAM,
    playerId: "star",
    forceVisible: false,
  }) as ScoutVerdict;

  const row = (playerId: string, queueState: ScoutingQueueRow["queueState"]): ScoutingQueueRow => ({
    playerId,
    playerName: playerId,
    className: "Hero",
    race: "Human",
    certainty: 64,
    effectiveScoutingLevel: 2,
    isActiveSlot: queueState === "active",
    isFocusTarget: false,
    isFullyScouted: queueState === "completed",
    queueState,
    verdict: { ...verdict, playerId },
  });
  const props = (entries: ScoutingQueueRow[], activeTab: ScoutingHubV2ClientProps["activeTab"] = "overview"): ScoutingHubV2ClientProps => ({
    teamName: "Test",
    scoutingFacilityLevel: 2,
    scoutingFacilityLabel: "Scouting Office",
    recruitmentBudget: "10 C",
    rosterCount: 8,
    rosterMinimum: 8,
    rosterOptimum: 10,
    draftContextNote: "",
    disclosureLevel: 2,
    visibleAtTier: [],
    hiddenAtTier: [],
    baseInfoAlwaysVisible: [],
    activeScoutTargets: [],
    activeTab,
    wishlistSlotLimit: 10,
    onOpenMarket: () => {},
    onOpenPlayer: () => {},
    queueEntries: entries,
  });

  it("zeigt Ring-Fortschritt = Scouting-%, Note in der Mitte und die Empfehlung", () => {
    const html = renderToStaticMarkup(<ScoutingModern {...props([row("star", "active")])} />);
    expect(html).toContain('data-testid="scout-grade-ring"');
    expect(html).toContain(`>${verdict.gradeDisplay}<`);
    expect(verdict.gradeDisplay).toMatch(/^≈\d$/);
    expect(html).toContain("64 %");
    expect(html).toContain(verdict.recommendation);
  });

  it("das Kurzprofil zeigt Fazit und alle Kriterien des Urteils", () => {
    const html = renderToStaticMarkup(<ScoutingModern {...props([row("star", "active")])} />);
    expect(html).toContain('data-testid="scout-verdict"');
    for (const id of ["skill", "gap", "complement", "fit", "price"]) {
      const kriterium = verdict.criteria.find((c) => c.id === id);
      expect(kriterium).toBeTruthy();
      expect(html).toContain(`<b>${kriterium!.label}</b>`);
    }
  });

  it("der Report-Reiter fuehrt die Einordnung im Kader (POW/SPE/MEN/SOC) und wartet auf den Report", () => {
    const html = renderToStaticMarkup(<ScoutingModern {...props([row("star", "active")], "reports")} />);
    expect(html).toContain("Einordnung im Kader");
    expect(html).toContain('data-testid="scouting-report-top6-impact"');
  });

  it("die Wunschliste traegt je Zeile einen Kreis und benennt die Wartenden", () => {
    const html = renderToStaticMarkup(
      <ScoutingModern {...props([row("a", "active"), row("b", "completed"), row("c", "waiting"), row("d", "waiting")])} />,
    );
    expect(html.match(/data-testid="scouting-queue-row"/g)).toHaveLength(4);
    // vier Zeilen plus der grosse Ring im Kurzprofil des gewaehlten Spielers
    expect(html.match(/data-testid="scout-grade-ring"/g)).toHaveLength(5);
    expect(html).toContain("Wartet");
    expect(html).toContain("Kaufbereit");
    expect(html).toContain("von 10 Slots belegt");
  });
});
