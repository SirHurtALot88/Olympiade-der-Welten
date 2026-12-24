// Altregel-Test: Notreserve (Stempel notReserve) ist hier bewusst aus; die neue Regel prüft tests/not-reserve-wirkung.test.ts.
process.env.OLY_NOT_RESERVE = "alt";
/**
 * VORSTAND_GESPRAECH_REGEL „neu" (13.12.): Ersatzangebote beim Ziel-Tausch, neue Gegenleistungen, weiches Einfrieren,
 * Lieblingsspieler vor dem ersten Spieltag, Gegenvorschlag mit der kleinsten passenden Gegenleistung, Verbrauch erst mit der
 * Vereinbarung, Mehrspieler. Die alte Regel prueft `tests/office-vorstand-21-11.test.ts` (dort `OLY_VORSTAND_GESPRAECH=alt`).
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { getTeamObjectivePool, istZielTauschbar, refreshTeamObjectiveState } from "@/lib/board/team-season-objectives-service";
import { ermittleLieblingsspieler, GESPRAECH_EINFRIEREN_ID, GESPRAECH_ZUSATZ_ID } from "@/lib/board/vorstand-ziele-erweitert";
import { lattenArtVon } from "@/lib/board/ziel-latte";
import { zielTauschAngebote, tauscheZielMitAngebot, ZIELTAUSCH_AUFSCHLAG } from "@/lib/board/ziel-tausch-angebote";
import type { GameState, Player, RosterEntry, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { buildOfficeModell } from "@/lib/finance/office-modell";
import { setzeUmschichtung } from "@/lib/finance/vorstand-budget-aktionen";
import {
  beurteileGespraech,
  bindeZusagen,
  gespraecheFrei,
  gespraecheLimit,
  nimmGegenangebotAn,
  stelleGespraechAntrag,
  zusatzZielFuer,
  ziehGegenangebotZurueck,
} from "@/lib/finance/vorstand-gespraech";
import { lesVorstandGespraech } from "@/lib/finance/vorstand-gespraech-zustand";
import { stempleVorstandGespraechRegel, vorstandGespraechNeuFuer } from "@/lib/resolve/vorstand-gespraech-regel";

const ENV = ["OLY_VORSTAND_GESPRAECH", "NEXT_PUBLIC_OLY_VORSTAND_GESPRAECH", "OLY_VORSTAND_VERHANDLUNG", "NEXT_PUBLIC_OLY_VORSTAND_VERHANDLUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};
beforeEach(() => {
  for (const n of ENV) {
    gemerkt[n] = process.env[n];
    delete process.env[n];
  }
  // Dieses Gespraech-Test prueft die Rechnung vor der Verhandlungs-Regel (x2, Grundpreise); die neue Rechnung steht in `tests/vorstand-verhandlung-13-12.test.ts`.
  process.env.OLY_VORSTAND_VERHANDLUNG = "alt-sofort";
});
afterEach(() => {
  for (const n of ENV) {
    if (gemerkt[n] === undefined) delete process.env[n];
    else process.env[n] = gemerkt[n];
  }
});

function team(teamId: string, humanControlled: boolean): Team {
  return { teamId, shortCode: teamId, name: `Team ${teamId}`, budget: 120, cash: 90, identityId: teamId, humanControlled, rosterLimit: 12, logoPath: null } as Team;
}
function identity(teamId: string, partial: Partial<TeamIdentity> = {}): TeamIdentity {
  return {
    teamId,
    playerType: null,
    pow: 8,
    spe: 7,
    men: 5,
    soc: 3,
    ambition: partial.ambition ?? 6,
    finances: partial.finances ?? 6,
    boardConfidence: 7,
    harmony: 5,
    manners: 5,
    popularity: 5,
    cooperation: 5,
    playerMin: 7,
    playerOpt: 10,
  } as TeamIdentity;
}
function player(id: string, marketValue: number): Player {
  return {
    id,
    name: id,
    rating: 60,
    marketValue,
    salaryDemand: 5,
    className: "Hero",
    race: "Human",
    alignment: "N",
    gender: "f",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 40, spe: 40, men: 40, soc: 40 },
    preferredDisciplineIds: [],
    disciplineRatings: { d1: 50 },
    disciplineTierCounts: { above20: 1, above40: 1, above60: 0, above80: 0 },
    fatigue: 0,
    form: 0,
    potential: 0,
    portraitPath: null,
    portraitUrl: null,
  } as unknown as Player;
}
function roster(teamId: string, playerId: string, ende: number): RosterEntry {
  return { id: `roster:${teamId}:${playerId}`, teamId, playerId, contractLength: ende - 3 + 1, contractEndSeasonNumber: ende, salary: 3, upkeep: 4, purchasePrice: 20, currentValue: 20, joinedSeasonId: "season-1" } as RosterEntry;
}

/** Saison 3, zwei menschliche Teams (H-1 Kaufmann, H-2 Kassenwart) und ein KI-Team. Noch kein Spieltag gespielt. */
function fixture(vertrauen: Record<string, number> = { "H-1": 6.2, "H-2": 8, "K-1": 5 }): GameState {
  const teams = [team("H-1", true), team("H-2", true), team("K-1", false)];
  const players: Player[] = [];
  const rosters: RosterEntry[] = [];
  const enden = [3, 4, 5, 6, 4, 5, 3, 6, 4, 5];
  for (const t of teams) {
    enden.forEach((ende, i) => {
      const id = `${t.teamId}-p${i}`;
      players.push(player(id, 30 - i));
      rosters.push(roster(t.teamId, id, ende));
    });
  }
  return {
    season: { id: "season-3", name: "Season 3", year: 2026, currentMatchday: 1, matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-3",
      schedule: [],
      standings: { "K-1": { points: 100, rank: 1 }, "H-2": { points: 90, rank: 2 }, "H-1": { points: 80, rank: 3 } },
      boardConfidence: Object.fromEntries(Object.entries(vertrauen).map(([k, v]) => [k, { teamId: k, value: v, pressure: 11 - v, warnings: [] }])),
      matchdayResults: [],
      disciplineResults: [],
      playerDisciplinePerformances: [],
      contractEvents: [],
      seasonSnapshots: [],
    },
    gamePhase: "transfer_buy_phase",
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams,
    teamIdentities: [identity("H-1"), identity("H-2", { finances: 9, ambition: 3 }), identity("K-1")],
    players,
    disciplines: [],
    rosters,
    contracts: [],
    transferListings: [],
    transferHistory: [],
    playerMoraleState: players.map((p) => ({ playerId: p.id, teamId: p.id.slice(0, 3), morale: 60, visibleMood: "neutral", lastUpdatedSeasonId: "season-3", reasons: [], contractIntent: "open" })),
    logs: [],
    mappingReport: {},
  } as unknown as GameState;
}

/** Mit festem Vertrauen: der Refresh rechnet das Vertrauen aus den Zielen neu, danach wird es gesetzt (wie der Spielstand nach einer Abrechnung). */
const basis = (vertrauen: Record<string, number> = { "H-1": 6.2, "H-2": 8, "K-1": 5 }) => {
  const gs = refreshTeamObjectiveState(fixture(vertrauen));
  return {
    ...gs,
    seasonState: {
      ...gs.seasonState,
      boardConfidence: Object.fromEntries(Object.entries(gs.seasonState.boardConfidence ?? {}).map(([k, v]) => [k, { ...v, value: vertrauen[k] ?? v.value }])),
    },
  } as GameState;
};
const tauschbare = (gs: GameState, teamId: string) =>
  (gs.seasonState.teamSeasonObjectives ?? []).filter((o) => o.teamId === teamId && o.seasonId === gs.season.id && istZielTauschbar(o));

describe("Stempel: alt, neu, Notbremse", () => {
  it("ohne Schalter gilt neu; =alt bringt das alte Gespraech zurueck; =alt-sofort ist die Notbremse auch mit Stempel neu", () => {
    const gs = stempleVorstandGespraechRegel(fixture());
    expect(vorstandGespraechNeuFuer(gs)).toBe(true);
    process.env.OLY_VORSTAND_GESPRAECH = "alt";
    // Der Stempel steht im Spielstand: =alt wirkt erst ab dem naechsten gewerteten Spieltag, ein frisch geladener Stempel folgt dem Schalter.
    expect(vorstandGespraechNeuFuer(stempleVorstandGespraechRegel(fixture()))).toBe(false);
    process.env.OLY_VORSTAND_GESPRAECH = "alt-sofort";
    expect(vorstandGespraechNeuFuer(gs)).toBe(false);
    expect(vorstandGespraechNeuFuer(fixture())).toBe(false);
  });

  it("laufender Spielstand mit gebuchtem Spieltag: die Saison laeuft alt zu Ende, der Saisonwechsel stempelt neu", () => {
    const laufend = fixture();
    (laufend.seasonState as { matchdayResults: unknown[] }).matchdayResults = [{ seasonId: "season-3", matchdayId: "md-1" }];
    const gs = stempleVorstandGespraechRegel(laufend);
    expect(vorstandGespraechNeuFuer(gs)).toBe(false);
    const neueSaison = {
      ...gs,
      season: { ...gs.season, id: "season-4", name: "Season 4" },
      seasonState: { ...gs.seasonState, seasonId: "season-4", matchdayResults: [] },
    } as GameState;
    expect(vorstandGespraechNeuFuer(stempleVorstandGespraechRegel(neueSaison))).toBe(true);
  });

  it("alt: kein Angebot, kein Zusatzziel, vier Gegenleistungen, Gespraech wie bisher", () => {
    process.env.OLY_VORSTAND_GESPRAECH = "alt";
    const gs = basis();
    const e = beurteileGespraech(gs, "H-1", { bitte: "stufe", zusagen: [] });
    expect(Object.keys(e.zusagenVerfuegbar).sort()).toEqual(["binden", "deckel", "vertrauen", "zielhoch"]);
    expect(e.angebot).toBeUndefined();
  });
});

describe("Ziel tauschen: Ersatzangebote", () => {
  it("fuer jedes tauschbare Ziel gibt es mindestens ein Angebot, jedes Angebot laesst sich buchen, nie „kein Ersatz“", () => {
    for (const teamId of ["H-1", "H-2"]) {
      const gs = basis();
      const ziele = tauschbare(gs, teamId);
      expect(ziele.length).toBeGreaterThan(0);
      for (const ziel of ziele) {
        const angebote = zielTauschAngebote(gs, teamId, ziel.objectiveId);
        expect(angebote.length, `${teamId} ${ziel.objectiveId}`).toBeGreaterThan(0);
        expect(new Set(angebote.map((a) => a.id)).size).toBe(angebote.length);
        for (const a of angebote) {
          const r = tauscheZielMitAngebot(gs, teamId, ziel.objectiveId, a.id);
          expect(r.ok, `${ziel.objectiveId} -> ${a.id}: ${r.meldung}`).toBe(true);
          const nachher = (r.gameState.seasonState.teamSeasonObjectives ?? []).filter((o) => o.teamId === teamId);
          expect(nachher.some((o) => o.label === a.ziel.label)).toBe(true);
          // Kein Scheintausch: das neue Ziel ist nicht dasselbe wie vorher.
          expect(a.ziel.label === ziel.label && JSON.stringify(a.ziel.targetValue) === JSON.stringify(ziel.targetValue)).toBe(false);
        }
      }
    }
  });

  it("selbst wenn im Bereich nichts anderes bleibt, gibt es die andere Latte (Konzept: dieser Platz ist die Garantie)", () => {
    const gs = basis();
    const mitLatte = tauschbare(gs, "H-1").filter((o) => lattenArtVon(o) != null);
    expect(mitLatte.length).toBeGreaterThan(0);
    for (const ziel of mitLatte) {
      const angebote = zielTauschAngebote(gs, "H-1", ziel.objectiveId);
      expect(angebote.some((a) => a.art === "latte"), ziel.objectiveId).toBe(true);
    }
  });

  it("die Latte bleibt nach dem Refresh stehen, Marke, Text und Vertrauenswirkung rechnen gegen die getauschte Marke", () => {
    const gs = basis();
    const ziel = tauschbare(gs, "H-1").find((o) => lattenArtVon(o) != null)!;
    const leichter = zielTauschAngebote(gs, "H-1", ziel.objectiveId).find((a) => a.id === "latte:leichter");
    expect(leichter).toBeTruthy();
    const r = tauscheZielMitAngebot(gs, "H-1", ziel.objectiveId, "latte:leichter");
    expect(r.ok).toBe(true);
    const neu = refreshTeamObjectiveState(r.gameState);
    const gespeichert = (neu.seasonState.teamSeasonObjectives ?? []).find((o) => o.teamId === "H-1" && o.objectiveId === ziel.objectiveId)!;
    expect(gespeichert.lattenTausch).toBeTruthy();
    expect(gespeichert.label).toBe(leichter!.ziel.label);
    expect(gespeichert.targetValue).toBe(leichter!.ziel.targetValue);
    expect(gespeichert.targetValue).not.toBe(ziel.targetValue);
    // Leichter: halber Lohn bei Erreichen.
    expect(gespeichert.lattenTausch!.deltaOk).toBeLessThanOrEqual(leichter!.lohnOk + 1e-9);
  });

  it("der Preis haengt am Angebot und am Charakter: leichter teurer als der Grundpreis 6, anderer Bereich +3", () => {
    const gs = basis();
    const ziel = tauschbare(gs, "H-1").find((o) => lattenArtVon(o) != null)!;
    const grund = beurteileGespraech(gs, "H-1", { bitte: "ziel", zielId: ziel.objectiveId, zusagen: [] }).verlangt;
    expect(grund).toBe(6);
    const preis = (angebotId: string) => beurteileGespraech(gs, "H-1", { bitte: "ziel", zielId: ziel.objectiveId, angebotId, zusagen: [] }).verlangt;
    // H-1 ist der Kaufmann: leichter +5, anderer Bereich +3.
    expect(preis("latte:leichter")).toBe(11);
    const andere = zielTauschAngebote(gs, "H-1", ziel.objectiveId).find((a) => a.art === "anderer_bereich");
    expect(andere).toBeTruthy();
    expect(preis(andere!.id)).toBe(9);
    // Tabelle des Konzepts (Abschnitt 2): schwerer ist billiger als der Grundpreis.
    expect(ZIELTAUSCH_AUFSCHLAG.schwerer).toEqual({ antreiber: -4, kaufmann: -3, kassenwart: -2 });
    expect(ZIELTAUSCH_AUFSCHLAG.leichter).toEqual({ antreiber: 8, kaufmann: 5, kassenwart: 3 });
  });

  it("Ziel tauschen ohne Angebot ist ein Bedienfehler und verbraucht kein Gespraech", () => {
    const gs = basis();
    const ziel = tauschbare(gs, "H-1")[0]!;
    const r = stelleGespraechAntrag(gs, "H-1", { bitte: "ziel", zielId: ziel.objectiveId, zusagen: [] });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("antrag_unvollstaendig");
    expect(r.gameState).toBe(gs);
  });

  it("gezeigt = gebucht: Zustimmung bucht genau das gewaehlte Angebot und das Gespraech ist verbraucht", () => {
    const gs = basis();
    const ziel = tauschbare(gs, "H-1").find((o) => lattenArtVon(o) != null)!;
    const a = zielTauschAngebote(gs, "H-1", ziel.objectiveId).find((x) => x.id === "latte:leichter")!;
    const r = stelleGespraechAntrag(gs, "H-1", { bitte: "ziel", zielId: ziel.objectiveId, angebotId: a.id, zusagen: ["zielhoch", "vertrauen", "binden"] });
    expect(r.ausgang).toBe("zustimmung");
    expect(lesVorstandGespraech(r.gameState, "H-1").genutzt).toBe(1);
    const gebucht = (r.gameState.seasonState.teamSeasonObjectives ?? []).find((o) => o.teamId === "H-1" && o.objectiveId === a.ziel.objectiveId)!;
    expect(gebucht.label).toBe(a.ziel.label);
  });
});

describe("vorstandEinZiel: Zieltausch und höheres Ziel nacheinander", () => {
  it("erst leichter getauscht, dann höher zugesagt: die getauschte Marke wandert sofort mit", () => {
    const start = basis({ "H-1": 2, "H-2": 8, "K-1": 5 });
    const gs: GameState = { ...start, seasonState: { ...start.seasonState, vorstandEinZiel: "neu" } };
    const ziel = (z: GameState) => z.seasonState.teamSeasonObjectives!.find((o) => o.teamId === "H-1" && o.objectiveId === "expectation-rank")!.targetValue;
    const r1 = stelleGespraechAntrag(gs, "H-1", { bitte: "ziel", zielId: "expectation-rank", angebotId: "latte:leichter", zusagen: ["vertrauen", "binden", "deckel"] });
    expect(ziel(r1.gameState)).toBe("Top 4");
    const r2 = stelleGespraechAntrag(r1.gameState, "H-1", { bitte: "ziel", zielId: "roster-form-color-cover", angebotId: "ersatz:facility-training_center", zusagen: ["zielhoch"] });
    expect(lesVorstandGespraech(r2.gameState, "H-1").zusagen.map((z) => z.art)).toContain("zielhoch");
    expect(ziel(r2.gameState)).toBe("Top 3");
  });
});

describe("Gespraech: Verbrauch, Gegenvorschlag, nur binden was noetig ist", () => {
  it("eine feste Sperre kostet kein Gespraech und aendert nichts", () => {
    const gs = basis();
    const r = stelleGespraechAntrag(gs, "H-1", { bitte: "liebling", zusagen: ["binden"] });
    // Liebling-freigeben mit der Zusage „verlaengern“ widerspricht sich: die Zusage faellt weg, die Bitte selbst geht; hier testen wir
    // die echte Sperre: „Alles auf eine Karte“ ohne Transferfenster.
    void r;
    const g2 = { ...gs, gamePhase: "matchday_planning" } as GameState;
    const s = stelleGespraechAntrag(g2, "H-1", { bitte: "alles", zusagen: [] });
    expect(s.ok).toBe(false);
    expect(s.reason).toBe("gesperrt");
    expect(s.gameState).toBe(g2);
    expect(lesVorstandGespraech(s.gameState, "H-1").genutzt).toBe(0);
  });

  it("Gegenvorschlag: die kleinste Gegenleistung, die die Luecke schliesst, und er kostet noch kein Gespraech", () => {
    const gs = basis();
    // H-1 (Kaufmann, Vertrauen 6,2 = 12,4): Freigabe anheben kostet 14, es fehlen 1,6. Kleinste passende: „Zweites Gespraech abgeben“ (2).
    const e = beurteileGespraech(gs, "H-1", { bitte: "stufe", zusagen: [] });
    expect(e.urteil).toBe("gegenangebot");
    expect(e.vorschlag).toEqual(["gespraech"]);
    const r = stelleGespraechAntrag(gs, "H-1", { bitte: "stufe", zusagen: [] });
    expect(r.ausgang).toBe("gegenangebot");
    const z = lesVorstandGespraech(r.gameState, "H-1");
    expect(z.offen?.vorschlag).toEqual(["gespraech"]);
    expect(z.genutzt).toBe(0);
    // Annehmen: vereinbart, verbraucht, und das zweite Gespraech ist abgegeben (danach 0 von 2 frei).
    const an = nimmGegenangebotAn(r.gameState, "H-1");
    expect(an.ausgang).toBe("zustimmung");
    const nach = lesVorstandGespraech(an.gameState, "H-1");
    expect(nach.genutzt).toBe(1);
    expect(nach.abgegeben).toBe(1);
    expect(gespraecheLimit(an.gameState, "H-1")).toBe(1);
    expect(gespraecheFrei(an.gameState, "H-1")).toBe(0);
    expect(stelleGespraechAntrag(an.gameState, "H-1", { bitte: "liebling", zusagen: [] }).reason).toBe("keine_gespraeche");
  });

  it("Zurueckziehen nach dem Gegenvorschlag verbraucht das Gespraech, nichts wird gebunden", () => {
    const gs = basis();
    const r = stelleGespraechAntrag(gs, "H-1", { bitte: "stufe", zusagen: [] });
    const z = ziehGegenangebotZurueck(r.gameState, "H-1");
    expect(z.ausgang).toBe("zurueckgezogen");
    const nach = lesVorstandGespraech(z.gameState, "H-1");
    expect(nach.genutzt).toBe(1);
    expect(nach.zusagen).toEqual([]);
  });

  it("Ablehnung nach Gewicht (zu viel auf einmal) verbraucht nichts", () => {
    const gs = basis({ "H-1": 1.8, "H-2": 8, "K-1": 5 });
    const e = beurteileGespraech(gs, "H-1", { bitte: "stufe", zusagen: [] });
    expect(e.sperre).toBeNull();
    expect(e.urteil).toBe("ablehnung");
    const r = stelleGespraechAntrag(gs, "H-1", { bitte: "stufe", zusagen: [] });
    expect(r.ausgang).toBe("ablehnung");
    expect(lesVorstandGespraech(r.gameState, "H-1").genutzt).toBe(0);
  });

  it("Er nimmt nur, was er braucht: reicht das Vertrauen allein, geht alles Angebotene zurueck", () => {
    const gs = basis({ "H-1": 9, "H-2": 8, "K-1": 5 });
    const r = stelleGespraechAntrag(gs, "H-1", { bitte: "liebling", zusagen: ["vertrauen", "zusatz"] });
    expect(r.reason).toBeNull();
    expect(r.ausgang).toBe("zustimmung");
    expect(r.zurueckgegeben?.sort()).toEqual(["vertrauen", "zusatz"]);
    expect(lesVorstandGespraech(r.gameState, "H-1").zusagen).toEqual([]);
  });

  it("gebunden wird die wertvollste Gegenleistung zuerst, der Rest geht zurueck", () => {
    const gs = basis({ "H-1": 6.5, "H-2": 8, "K-1": 5 });
    // 13 gegen 14: es fehlt 1. „Zusatzziel“ (4 beim Kaufmann) reicht allein, „Vertrauen“ (3) geht zurueck.
    const r = stelleGespraechAntrag(gs, "H-1", { bitte: "stufe", zusagen: ["vertrauen", "zusatz"] });
    expect(r.ausgang).toBe("zustimmung");
    expect(lesVorstandGespraech(r.gameState, "H-1").zusagen.map((z) => z.art)).toEqual(["zusatz"]);
    expect(r.zurueckgegeben).toEqual(["vertrauen"]);
  });
});

describe("Zusatzziel uebernehmen", () => {
  it("der Vorstand schlaegt ein Ziel aus dem Pool vor, kein zweites Rangziel, ohne das getauschte Ziel", () => {
    const gs = basis();
    const ziel = tauschbare(gs, "H-1")[0]!;
    const z = zusatzZielFuer(gs, "H-1", { bitte: "ziel", zielId: ziel.objectiveId });
    expect(z).toBeTruthy();
    expect(z!.objectiveId).not.toBe(ziel.objectiveId);
    expect(/^sport-rank-|expectation-rank|sport-axis-rank-/.test(z!.objectiveId)).toBe(false);
  });

  it("gebunden wird es als Ziel: Verfehlen kostet 0,2 Vertrauen, Erreichen den vollen Lohn", () => {
    const gs = basis();
    const vorschlag = zusatzZielFuer(gs, "H-1", { bitte: "stufe" })!;
    const gebunden = bindeZusagen(gs, "H-1", ["zusatz"], vorschlag.objectiveId);
    const zus = lesVorstandGespraech(gebunden, "H-1").zusagen.find((x) => x.art === "zusatz")!;
    expect(zus.zielId).toBe(vorschlag.objectiveId);
    const neu = refreshTeamObjectiveState(gebunden);
    const ziel = (neu.seasonState.teamSeasonObjectives ?? []).find((o) => o.teamId === "H-1" && o.objectiveId === GESPRAECH_ZUSATZ_ID);
    expect(ziel, "Zusatzziel steht in den Zielen").toBeTruthy();
    expect(ziel!.label).toContain(vorschlag.label);
    expect(ziel!.optional).toBeFalsy();
    if (ziel!.status === "failed") expect(ziel!.boardConfidenceDelta).toBeCloseTo(-0.2);
    if (ziel!.status === "open") expect(ziel!.boardConfidenceDelta).toBe(0);
  });

  it("im Ziel-Tausch kommt das getauschte Ziel nie als Zusatzziel zurueck", () => {
    const gs = basis();
    for (const ziel of tauschbare(gs, "H-1")) {
      for (const a of zielTauschAngebote(gs, "H-1", ziel.objectiveId)) {
        const z = zusatzZielFuer(gs, "H-1", { bitte: "ziel", zielId: ziel.objectiveId, angebotId: a.id });
        if (z) {
          expect(z.objectiveId).not.toBe(ziel.objectiveId);
          expect(z.objectiveId).not.toBe(a.ziel.objectiveId);
        }
      }
    }
  });
});

describe("Gehaltsbudget einfrieren ist weich (PM-Entscheid 13.12.)", () => {
  it("Umschichten ins Gehalt bleibt moeglich und kostet 0,3 Vertrauen; ohne Umschichten kostet es nichts", () => {
    const gs = basis();
    const mitZusage = bindeZusagen(gs, "H-2", ["deckel"]);
    const ohne = refreshTeamObjectiveState(mitZusage);
    const ziel0 = (ohne.seasonState.teamSeasonObjectives ?? []).find((o) => o.teamId === "H-2" && o.objectiveId === GESPRAECH_EINFRIEREN_ID)!;
    expect(ziel0.boardConfidenceDelta ?? 0).toBe(0);
    expect(ziel0.status).toBe("open");
    const r = setzeUmschichtung(mitZusage, "H-2", 1);
    expect(r.ok, r.meldung).toBe(true);
    const nach = refreshTeamObjectiveState(r.gameState);
    const ziel = (nach.seasonState.teamSeasonObjectives ?? []).find((o) => o.teamId === "H-2" && o.objectiveId === GESPRAECH_EINFRIEREN_ID)!;
    expect(ziel.status).toBe("failed");
    expect(ziel.boardConfidenceDelta).toBeCloseTo(-0.3);
    // Zurueck auf 0: kein Bruch.
    const zurueck = refreshTeamObjectiveState(setzeUmschichtung(r.gameState, "H-2", 0).gameState);
    expect((zurueck.seasonState.teamSeasonObjectives ?? []).find((o) => o.teamId === "H-2" && o.objectiveId === GESPRAECH_EINFRIEREN_ID)!.boardConfidenceDelta ?? 0).toBe(0);
  });

  it("alt: weiter eine harte Sperre", () => {
    process.env.OLY_VORSTAND_GESPRAECH = "alt";
    const gs = bindeZusagen(basis(), "H-2", ["deckel"]);
    const r = setzeUmschichtung(gs, "H-2", 1);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("gehaltsdeckel_zugesagt");
  });

  it("die Zusage heisst „Gehaltsbudget einfrieren“, der Name Gehaltsdeckel kommt in der neuen Regel nicht mehr vor", async () => {
    const { ZUSAGE_TEXT_NEU } = await import("@/lib/finance/vorstand-gespraech");
    expect(ZUSAGE_TEXT_NEU.deckel.titel).toBe("Gehaltsbudget einfrieren");
    expect(JSON.stringify(ZUSAGE_TEXT_NEU)).not.toMatch(/Gehaltsdeckel/);
  });
});

describe("Zweites Gespraech abgeben", () => {
  it("ist nur moeglich, solange nach diesem Gespraech noch eines bleibt", () => {
    const gs = basis();
    expect(beurteileGespraech(gs, "H-1", { bitte: "stufe", zusagen: [] }).zusagenVerfuegbar.gespraech).toBeNull();
    const gebunden = bindeZusagen(gs, "H-1", ["gespraech"]);
    expect(gespraecheLimit(gebunden, "H-1")).toBe(1);
    // Ein zweites Mal abgeben geht nicht (schon zugesagt) und mit einem verbrauchten Gespraech auch nicht.
    const verbraucht = { ...gs, seasonState: { ...gs.seasonState, vorstandGespraeche: { "H-1": { ...lesVorstandGespraech(gs, "H-1"), genutzt: 1 } } } } as GameState;
    expect(beurteileGespraech(verbraucht, "H-1", { bitte: "stufe", zusagen: [] }).zusagenVerfuegbar.gespraech).toMatch(/kein zweites Gespräch/);
  });

  it("das Office-Modell zeigt die freien Gespraeche nach der Abgabe", () => {
    const gs = bindeZusagen(basis(), "H-1", ["gespraech"]);
    expect(buildOfficeModell(gs, "H-1")!.gespraech.frei).toBe(1);
    expect(buildOfficeModell(gs, "H-2")!.gespraech.frei).toBe(2);
  });
});

describe("Lieblingsspieler vor dem ersten Spieltag", () => {
  it("ohne PP ist es der Spieler mit dem hoechsten Marktwert, danach zaehlt wie bisher die PP", () => {
    const gs = basis();
    const l = ermittleLieblingsspieler(gs, "H-1")!;
    expect(l.playerId).toBe("H-1-p0");
    expect(l.quelle).toBe("marktwert");
    const buero = buildOfficeModell(gs, "H-1")!;
    expect(buero.liebling?.playerId).toBe("H-1-p0");
    expect(buero.liebling?.quelle).toBe("marktwert");
    const mitPp = {
      ...gs,
      seasonState: {
        ...gs.seasonState,
        seasonSnapshots: [{ seasonId: "season-2", playerPerformances: [{ playerId: "H-1-p3", pps: 55, appearances: 10 }] }],
      },
    } as unknown as GameState;
    const l2 = ermittleLieblingsspieler(mitPp, "H-1")!;
    expect(l2.playerId).toBe("H-1-p3");
    expect(l2.quelle).toBe("vorsaison");
  });

  it("die Wahl bleibt fuer die Saison fest (steht im Ziel), auch wenn der Marktwert sich aendert", () => {
    const gs = basis();
    const z = (gs.seasonState.teamSeasonObjectives ?? []).find((o) => o.teamId === "H-1" && o.objectiveId === "board-lieblingsspieler");
    expect(z?.targetValue).toBe("H-1-p0");
    expect(z?.detail).toMatch(/teuerster Spieler/);
  });

  it("alt: weiterhin kein Lieblingsspieler ohne PP", () => {
    process.env.OLY_VORSTAND_GESPRAECH = "alt";
    expect(ermittleLieblingsspieler(basis(), "H-1")).toBeNull();
  });
});

describe("Mehrspieler", () => {
  it("jedes Team hat seine eigenen Gespraeche, Angebote und Zusagen; die KI bekommt keine", () => {
    let gs = basis();
    gs = stelleGespraechAntrag(gs, "H-1", { bitte: "stufe", zusagen: [] }).gameState;
    expect(lesVorstandGespraech(gs, "H-1").offen).toBeTruthy();
    expect(lesVorstandGespraech(gs, "H-2").offen).toBeNull();
    expect(lesVorstandGespraech(gs, "H-2").genutzt).toBe(0);
    const a1 = zielTauschAngebote(gs, "H-1", tauschbare(gs, "H-1")[0]!.objectiveId).map((a) => a.id);
    const a2 = zielTauschAngebote(gs, "H-2", tauschbare(gs, "H-2")[0]!.objectiveId, "kassenwart");
    expect(a1.length).toBeGreaterThan(0);
    expect(a2.length).toBeGreaterThan(0);
    // Ein unbekanntes Team hat nichts zu tauschen.
    expect(zielTauschAngebote(gs, "nicht-da", tauschbare(gs, "H-1")[0]!.objectiveId)).toEqual([]);
    expect(tauscheZielMitAngebot(gs, "nicht-da", tauschbare(gs, "H-1")[0]!.objectiveId, "latte:leichter").ok).toBe(false);
    // Die Gegenleistungen von H-1 binden H-2 nicht.
    const gebunden = bindeZusagen(gs, "H-1", ["vertrauen"]);
    expect(lesVorstandGespraech(gebunden, "H-2").zusagen).toEqual([]);
  });

  it("der Kassenwart (H-2) zahlt andere Preise als der Kaufmann (H-1)", () => {
    const gs = basis();
    const z2 = tauschbare(gs, "H-2").find((o) => lattenArtVon(o) != null)!;
    const leichter = beurteileGespraech(gs, "H-2", { bitte: "ziel", zielId: z2.objectiveId, angebotId: "latte:leichter", zusagen: [] }).verlangt;
    expect(leichter).toBe(9);
  });

  it("die Route laesst nur das eigene Team verhandeln (Schreibweg ueber authorizeServerRoomWrite)", async () => {
    const { readFileSync } = await import("node:fs");
    const quelle = readFileSync("app/api/finance/vorstand/route.ts", "utf8");
    expect(quelle).toContain("authorizeServerRoomWrite");
    expect(quelle).toContain("resolveAuthoritativeWriteOwnerId");
    expect(quelle).not.toMatch(/user_local|teams\[0\]/);
  });

  it("die Pool-Abfrage fuer ein anderes Team liefert keine Ziele aus dem Spielstand des ersten", () => {
    const gs = basis();
    expect(getTeamObjectivePool(gs, "H-1").length).toBeGreaterThan(0);
    expect(getTeamObjectivePool(gs, "nicht-da")).toEqual([]);
  });
});
