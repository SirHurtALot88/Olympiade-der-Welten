/**
 * KI_TALENT_EINSATZ (22.12.): KI-Klubs geben ihren Talenten Einsaetze dort, wo es wenig kostet (`lib/ai/ki-talent-einsatz.ts`).
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const alter = new Map<string, number>();
vi.mock("@/lib/alter/lebenslauf", () => ({ alterVonSpieler: (_gs: unknown, id: string) => alter.get(id) ?? null }));
const neigung = new Map<string, number>();
vi.mock("@/lib/foundation/team-development-tendency", () => ({
  getTeamDevelopmentTendency: (input: { team: { teamId: string } }) => ({ score: neigung.get(input.team.teamId) ?? 1, reason: "" }),
}));

import { planeTalentEinsaetze, type TalentKandidat, type TalentSeiteEingabe } from "@/lib/ai/ki-talent-einsatz";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
/** 12 Stammkraefte und zwei Junge (19, 20) auf 14 Plaetzen; `playerOpt` 12, die beiden Jungen sind Talente. */
const STAMM = Array.from({ length: 12 }, (_, i) => `s${i}`);
const TALENTE = ["t1", "t2"];

function spielstand(opt: { regel?: "neu" | "alt"; mensch?: boolean; spieltag?: number; ambition?: number; einsaetze?: Record<string, number> } = {}) {
  alter.clear();
  for (const id of STAMM) alter.set(id, 28);
  TALENTE.forEach((id, i) => alter.set(id, 19 + i));
  const spieltag = opt.spieltag ?? 4;
  const stempel = (format: string) => ({ seasonId: "season-2", wechsel: [{ ab: null, format }] });
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: spieltag, matchdayIds: MD },
    matchdayState: { matchdayId: MD[spieltag - 1], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: [],
      entwicklungsplaetze: stempel("neu"),
      kiNachwuchs: { ...stempel("neu"), ursprung: "neu" },
      kiTalentEinsatz: { ...stempel(opt.regel ?? "neu"), ursprung: "neu" },
    },
    teams: [{ teamId: "K1", name: "K1", rosterLimit: 14, humanControlled: opt.mensch ?? false }],
    teamIdentities: [{ teamId: "K1", playerOpt: 12, playerMin: 10, ambition: opt.ambition ?? 5 }],
    players: [...STAMM, ...TALENTE].map((id, i) => ({
      id,
      name: id,
      marketValue: TALENTE.includes(id) ? 2 : 20 + i,
      disciplineRatings: {},
      seasonTrainingAccumulator: {
        seasonId: "season-2",
        verlauf: Array.from({ length: opt.einsaetze?.[id] ?? 0 }, (_, n) => ({ m: MD[n], s: "t", y: { tdm: 1 } })),
      },
    })),
    rosters: [...STAMM, ...TALENTE].map((playerId) => ({ teamId: "K1", playerId })),
  } as never;
}

function plane(
  gameState: never,
  werte: { talent?: number; stamm?: number; stammFatigue?: number; talentFatigue?: number; seiten?: TalentSeiteEingabe[] } = {},
) {
  const seiten: TalentSeiteEingabe[] = werte.seiten ?? [{ side: "d1", disciplineId: "tdm", slotCount: 3, weight: 1, gewaehlt: ["s0", "s1", "s2"] }];
  const kandidat = (playerId: string): TalentKandidat => {
    const talent = TALENTE.includes(playerId);
    return {
      playerId,
      score: talent ? (werte.talent ?? 45) : (werte.stamm ?? 50),
      hatScore: true,
      fatigue: talent ? (werte.talentFatigue ?? 0) : (werte.stammFatigue ?? 0),
      injuryRiskPercent: 0,
      angeschlagen: false,
    };
  };
  return planeTalentEinsaetze({ gameState, teamId: "K1", matchdayId: "matchday-4", seiten, kandidat, mussRuhen: () => false });
}

afterEach(() => neigung.clear());

describe("ki-talent-einsatz", () => {
  it("kleiner Unterschied: ein Talent bekommt den Platz", () => {
    const tausche = plane(spielstand());
    expect(tausche).toHaveLength(1);
    expect(TALENTE).toContain(tausche[0]!.rein);
    expect(tausche[0]!.lage).toEqual(["klein"]);
  });

  it("hoechstens ein Talent je Disziplin, zwei bei zwei Disziplinen", () => {
    const seiten: TalentSeiteEingabe[] = [
      { side: "d1", disciplineId: "tdm", slotCount: 3, weight: 1.2, gewaehlt: ["s0", "s1", "s2"] },
      { side: "d2", disciplineId: "hockey", slotCount: 3, weight: 0.8, gewaehlt: ["s3", "s4", "s5"] },
    ];
    const tausche = plane(spielstand(), { seiten });
    expect(tausche.map((t) => t.side).sort()).toEqual(["d1", "d2"]);
    expect(new Set(tausche.map((t) => t.rein))).toEqual(new Set(TALENTE));
  });

  it("grosser Unterschied ohne Anlass: kein Tausch; ist der Stammspieler muede, doch", () => {
    expect(plane(spielstand(), { talent: 32 })).toEqual([]);
    const tausche = plane(spielstand(), { talent: 32, stammFatigue: 35 });
    expect(tausche).toHaveLength(1);
    expect(tausche[0]!.lage).toContain("stamm_muede");
  });

  it("wer im Plan liegt, bekommt keinen Platz geschenkt; wer weit zurueck liegt, darf mehr kosten", () => {
    expect(plane(spielstand({ einsaetze: { t1: 2, t2: 2 } }))).toEqual([]);
    // Spieltag 4: 1,2 Einsaetze Rueckstand erlauben 30 %; an Spieltag 16 sind es 4,8 Einsaetze und weit mehr.
    expect(plane(spielstand(), { talent: 30 })).toEqual([]);
    const spaet = planeTalentEinsaetze({
      gameState: spielstand({ spieltag: 16 }),
      teamId: "K1",
      matchdayId: "matchday-16",
      seiten: [{ side: "d1", disciplineId: "tdm", slotCount: 3, weight: 1, gewaehlt: ["s0", "s1", "s2"] }],
      kandidat: (playerId) => ({ playerId, score: TALENTE.includes(playerId) ? 30 : 50, hatScore: true, fatigue: 0, injuryRiskPercent: 0, angeschlagen: false }),
      mussRuhen: () => false,
    });
    expect(spaet).toHaveLength(1);
  });

  it("ehrgeizige Klubs nehmen weniger Verlust hin", () => {
    expect(plane(spielstand(), { talent: 41 })).toHaveLength(1);
    expect(plane(spielstand({ ambition: 9 }), { talent: 41 })).toEqual([]);
  });

  it("ein muedes Talent bleibt draussen", () => {
    expect(plane(spielstand(), { talentFatigue: 55 })).toEqual([]);
  });

  it("alte Regel und Menschen-Teams: nichts", () => {
    expect(plane(spielstand({ regel: "alt" }))).toEqual([]);
    expect(plane(spielstand({ mensch: true }))).toEqual([]);
  });
});
