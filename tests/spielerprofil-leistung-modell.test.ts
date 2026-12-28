import { describe, expect, it, vi } from "vitest";

// Scheibe P2 der Profil-Startseite (20.12.): Leistung, Rolle im Kader, Karriere. Die gebuchten Quellen (Ledger, Laufbahn-Zähler,
// Spielplan) werden gesetzt, geprüft wird nur, was die Rechenstelle daraus macht.
const eintrag = (playerId: string, disciplineId: string, matchdayId: string, rank: number, points: number, extra: object = {}) => ({
  playerId,
  disciplineId,
  matchdayId,
  disciplineSide: "d1",
  points,
  baseValue: 50,
  rankInDiscipline: rank,
  isMvpCandidate: rank === 1,
  ...extra,
});

const mocks = vi.hoisted(() => ({
  ledger: [] as unknown[],
  laufbahn: new Map<string, unknown>(),
  plan: [] as unknown[],
}));
vi.mock("@/lib/foundation/season-points-ledger", () => ({ buildSeasonPointsLedger: () => ({ pointEntries: mocks.ledger }) }));
vi.mock("@/lib/season/season-discipline-schedule", () => ({
  buildSeasonDisciplinePlayerCountMap: () => new Map([["zeitfahren", 6], ["schach", 2]]),
  getSeasonDisciplineSchedule: () => mocks.plan,
}));
// Nur die zwei Weichen ersetzen: andere Module im Importbaum brauchen die Konstanten (z. B. `LEAGUE_SIZE`).
vi.mock("@/lib/season/league-split", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/season/league-split")>()),
  isLeagueSplitActive: () => false,
  getLeagueOf: () => "liga1",
}));

import { spieltagText } from "@/lib/foundation/spielerprofil-modell";
import { baueKarriereStart, baueLeistungStart, baueRolleStart, medailleFuerPlatz, summeMedaillen } from "@/lib/foundation/spielerprofil-leistung-modell";

const gameState = {
  season: { id: "season-3", currentMatchday: 3 },
  rosters: [{ teamId: "T", playerId: "a" }, { teamId: "T", playerId: "b" }, { teamId: "X", playerId: "c" }],
} as never;

describe("Profil-Startseite P2: Leistung", () => {
  it("medailleFuerPlatz: 1 Gold, 2 Silber, 3 Bronze, sonst keine", () => {
    expect([1, 2, 3, 4, null].map((r) => medailleFuerPlatz(r))).toEqual(["gold", "silber", "bronze", null, null]);
  });

  it("zählt Medaillen, MVP, Top 10 und Top 25 aus den gebuchten Platzierungen", () => {
    mocks.ledger = [
      eintrag("a", "zeitfahren", "matchday-1", 1, 4.8),
      eintrag("a", "schach", "matchday-1", 12, 1.1, { disciplineSide: "d2" }),
      eintrag("a", "zeitfahren", "matchday-2", 3, 2.9),
      eintrag("b", "zeitfahren", "matchday-1", 2, 3.5),
      eintrag("b", "zeitfahren", "matchday-2", 30, 0.1),
    ];
    const l = baueLeistungStart(gameState, "a", () => "spe")!;
    expect(l.einsaetze).toBe(3);
    expect(l.pp).toBe(8.8);
    expect(l.medaillen).toEqual({ gold: 1, silber: 0, bronze: 1, podium: 0 });
    expect(l.mvp).toBe(1);
    expect(l.top10).toBe(2);
    expect(l.top25).toBe(3);
    expect(l.kaderPlatz).toEqual({ platz: 1, von: 2 });
    // Feld in der Disziplin an diesem Spieltag: a und b am 1. Spieltag im Zeitfahren.
    expect(l.einsatzListe.find((e) => e.spieltag === 1 && e.disziplinId === "zeitfahren")?.feld).toBe(2);
    expect(l.bereiche.find((b) => b.achse === "spe")).toMatchObject({ pp: 8.8, platz: 1, von: 2 });
  });

  it("ohne Einsatz kein Leistungsblock", () => {
    mocks.ledger = [eintrag("b", "zeitfahren", "matchday-1", 2, 3.5)];
    expect(baueLeistungStart(gameState, "a", () => "spe")).toBeNull();
  });
});

describe("Spieltag aus der Kennung", () => {
  it("ab Saison 2 zählt die Zahl am Ende, nicht die Saison", () => {
    mocks.ledger = [eintrag("a", "zeitfahren", "season-3-matchday-12", 1, 4.8), eintrag("a", "schach", "season-3-matchday-4", 9, 1.1)];
    const leistung = baueLeistungStart(gameState, "a", () => "spe")!;
    expect(leistung.einsatzListe.map((e) => e.spieltag)).toEqual([4, 12]);
    expect(spieltagText("season-3-matchday-12")).toBe("ST 12");
    expect(spieltagText("matchday-5", "Spieltag")).toBe("Spieltag 5");
    expect(spieltagText("season-3-playoff-2-r1")).toBe("Playoff");
  });
});

describe("Profil-Startseite P2: Rolle im Kader", () => {
  it("Stammplatz heißt: Kaderplatz liegt innerhalb der Plätze der Disziplin; Nächstes überspringt Gespieltes", () => {
    mocks.ledger = [eintrag("a", "zeitfahren", "matchday-1", 1, 4.8), eintrag("b", "schach", "matchday-1", 1, 1)];
    mocks.plan = [
      { matchdayIndex: 1, matchdayId: "matchday-1", discipline1: { disciplineId: "zeitfahren" }, discipline2: { disciplineId: "schach" } },
      { matchdayIndex: 3, matchdayId: "matchday-3", discipline1: { disciplineId: "schach" }, discipline2: { disciplineId: "zeitfahren" } },
      { matchdayIndex: 4, matchdayId: "matchday-4", discipline1: { disciplineId: "zeitfahren" }, discipline2: null },
    ];
    const rang = new Map([["zeitfahren", 4], ["schach", 3]]);
    const r = baueRolleStart(gameState, "a", ["zeitfahren", "schach"], (id) => rang.get(id), 3);
    expect(r.disziplinen.map((d) => d.stamm)).toEqual([true, false]);
    expect(r.stamm).toBe(1);
    expect(r.nummerEins).toBe(0);
    expect(r.eingesetzt).toBe(1);
    expect(r.gespielt).toBe(2);
    expect(r.naechste).toEqual([
      { spieltag: 3, heute: true, disziplinId: "schach" },
      { spieltag: 3, heute: true, disziplinId: "zeitfahren" },
      { spieltag: 4, heute: false, disziplinId: "zeitfahren" },
    ]);
  });
});

describe("Profil-Startseite P2: Karriere", () => {
  it("Saisons mit Platz-Zählern: Silber und Bronze getrennt, Top 10/25/50 aus den Schnappschüssen", () => {
    mocks.ledger = [];
    const k = baueKarriereStart(
      gameState,
      {
        playerId: "a",
        disziplinLaufbahn: [
          {
            disciplineId: "schach",
            seasons: [
              { seasonId: "season-2", seasonName: "Season 2", isActiveSeason: false, appearances: 9, counters: { siege: 1, podien: 4, silber: 2, bronze: 1, top10: 6, top25: 8, top50: 9 } },
            ],
          },
        ],
        historyRows: [
          { seasonId: "season-2", seasonName: "Season 2", isActiveSeason: false, teamName: "T", teamCode: "T", appearances: 9, totalPoints: 30, pps: 30, ppsRank: 4, marketValue: 30 },
        ],
        seasonAwards: [],
        injuryHistoryRows: [],
        transferHistory: [],
        karten: null,
        seasonHistory: [],
        ovrLigaVerlauf: [],
      } as never,
      (id) => id,
    );
    expect(k.saisons[0]!.medaillen).toEqual({ gold: 1, silber: 2, bronze: 1, podium: 0 });
    expect(k.saisons[0]!.plaetze).toEqual({ top10: 6, top25: 8, top50: 9 });
    expect([k.gesamt.top25, k.gesamt.top50, k.gesamt.plaetzeUnvollstaendig]).toEqual([8, 9, false]);
  });

  it("Medaillen der laufenden Saison einzeln, frühere aus Siegen und Podien; Awards und Verletzungen als Stationen", () => {
    mocks.ledger = [eintrag("a", "zeitfahren", "matchday-4", 2, 3.1)];
    mocks.laufbahn = new Map([
      [
        "schach",
        {
          disciplineId: "schach",
          seasons: [
            { seasonId: "season-2", seasonName: "Season 2", isActiveSeason: false, appearances: 5, counters: { siege: 1, podien: 3 } },
            { seasonId: "season-3", seasonName: "Season 3", isActiveSeason: true, appearances: 1, counters: { siege: 0, podien: 0 } },
          ],
        },
      ],
    ]);
    const k = baueKarriereStart(
      gameState,
      {
        playerId: "a",
        disziplinLaufbahn: [...mocks.laufbahn.values()],
        historyRows: [
          { seasonId: "season-2", seasonName: "Season 2", isActiveSeason: false, teamName: "T", teamCode: "T", appearances: 27, totalPoints: 61.3, pps: 61.3, ppsRank: 34, marketValue: 27.9 },
          { seasonId: "season-3", seasonName: "Season 3", isActiveSeason: true, teamName: "T", teamCode: "T", appearances: 1, totalPoints: 3.1, pps: 3.1, ppsRank: 40, marketValue: 31.2 },
        ],
        seasonAwards: [{ seasonId: "season-2", seasonName: "Season 2", awardId: "x", label: "Sprung der Saison", icon: "🚀", value: 1, reason: "" }],
        injuryHistoryRows: [{ seasonId: "season-2", matchdayId: "matchday-7", matchdaysMissed: 3 }],
        transferHistory: [],
        karten: { karriere: { gelb: 4, zeit: 1, rot: 0 } },
        seasonHistory: [{ seasonId: "season-2", top10Count: 6 }],
        ovrLigaVerlauf: [{ seasonId: "season-1", wert: -4.5 }, { seasonId: "season-2", wert: 112.3 }],
      } as never,
      (id) => id,
    );
    // OVR in unserer Liga: ungekappt (über 100, unter 0), laufende Saison und Saison ohne Wert zeigen einen Strich (null).
    expect(k.saisons.map((s) => s.ovrLiga)).toEqual([null, 112.3]);
    expect(k.ovrVerlauf.map((p) => p.wert)).toEqual([-4.5, 112.3]);
    expect(k.saisons.map((s) => s.seasonName)).toEqual(["Season 3", "Season 2"]);
    expect(k.saisons[0]!.medaillen).toEqual({ gold: 0, silber: 1, bronze: 0, podium: 0 });
    expect(k.saisons[1]!.medaillen).toEqual({ gold: 1, silber: 0, bronze: 0, podium: 2 });
    expect(k.saisons[1]!.awards).toBe(1);
    expect(summeMedaillen(k.gesamt.medaillen)).toBe(4);
    expect(k.gesamt.top10).toBe(7);
    // Die Saison von vor der Zählung kennt nur Top 10 (aus dem Archiv), Top 25 und 50 bleiben leer und die Summe ist als Teilsumme markiert.
    expect(k.saisons.map((s) => s.plaetze)).toEqual([
      { top10: 1, top25: 1, top50: 1 },
      { top10: 6, top25: null, top50: null },
    ]);
    expect([k.gesamt.top25, k.gesamt.top50, k.gesamt.plaetzeUnvollstaendig]).toEqual([1, 1, true]);
    expect(k.gesamt.verletzungen).toBe(1);
    expect(k.gesamt.karten).toEqual({ gelb: 4, zeit: 1, rot: 0 });
    // Neueste zuerst: Silber in Saison 3, dann der Award am Ende von Saison 2, dann Gold und Podien früherer Saison.
    expect(k.stationen.map((s) => `${s.art}:${s.titel}`)).toEqual(["medaille:Silber", "award:Sprung der Saison", "medaille:Gold", "medaille:Podium", "verletzung:Verletzung"]);
    expect(k.stationen[0]!.wann).toBe("S3 · ST 4");
  });
});
