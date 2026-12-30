import { describe, expect, it } from "vitest";
import { pflichtKaderFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import { GELDPLAN, geldplanSperrtKauf, klubGeldplan } from "@/lib/finance/klub-geldplan";

function stand(cash: number, gehalt: number) {
  return {
    gamePhase: "season_active",
    season: { id: "season-2", matchdayIds: [] },
    matchdayState: null,
    teams: [{ teamId: "T", shortCode: "T", cash }],
    teamIdentities: [],
    players: [],
    rosters: Array.from({ length: 12 }, (_, i) => ({ teamId: "T", playerId: `p${i}`, salary: gehalt, contractLength: 2 })),
    seasonState: { seasonId: "season-2", standings: {}, loans: [] },
  } as never;
}

describe("klubGeldplan: Verteilung", () => {
  it("fuellt die Toepfe in fester Reihenfolge und gibt nie mehr aus, als da ist", () => {
    const plan = klubGeldplan(stand(100, 2), "T");
    expect(plan.toepfe.map((t) => t.id)).toEqual(["gehalt_raten", "kader", "apron", "ruecklage", "schulden", "verjuengen", "wunsch", "verleihen"]);
    const verteilt = plan.toepfe.filter((t) => t.id !== "verleihen").reduce((s, t) => s + t.betrag, 0);
    expect(verteilt + plan.verleihen).toBeLessThanOrEqual(plan.kasse + plan.einnahmen + 0.05);
    expect(plan.gehaltJahr).toBe(24);
    expect(plan.toepfe[3]!.betrag).toBeLessThanOrEqual(plan.einnahmenJahr * GELDPLAN.ruecklageAnteil * GELDPLAN.ruecklageUnsicher + 0.05);
  });

  it("ohne Geld fuer die Gehaelter: Fehlbetrag, kein Kaufgeld", () => {
    const plan = klubGeldplan(stand(0, 50), "T");
    expect(plan.fehlbetrag).toBeGreaterThan(0);
    expect(plan.kaufGeld).toBe(0);
  });
});

describe("geldplanSperrtKauf: Gehaltsgrenze bei Neuverpflichtungen", () => {
  const kauf = (kaderVorher: number) => ({ fee: 0, gehalt: 30, gehaltZugesagt: 0, kaderVorher, vertragslos: true });
  const neu = () => {
    const s = stand(0, 50) as unknown as { seasonState: Record<string, unknown>; teams: Array<Record<string, unknown>> };
    s.seasonState.klubGeldplan = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
    s.teams[0]!.humanControlled = false;
    (s as unknown as { seasonState: Record<string, unknown> }).seasonState.teamControlSettings = { T: { teamId: "T", controlMode: "ai" } };
    return s as never;
  };

  it("sperrt ueber der Grenze, aber nie bis zum Pflichtkader und nie ohne Regel", () => {
    expect(geldplanSperrtKauf(neu(), "T", kauf(12))).toBe(true);
    expect(geldplanSperrtKauf(neu(), "T", kauf(pflichtKaderFuer(neu()) - 1))).toBe(false);
    expect(geldplanSperrtKauf(stand(0, 50), "T", kauf(12))).toBe(false);
  });

  it("ueber der Grenze darf getauscht werden: nur so viel Gehalt, wie vorher abgegeben wurde", () => {
    const s = neu() as unknown as { transferHistory: unknown[] };
    s.transferHistory = [{ transferType: "sell", seasonId: "season-2", fromTeamId: "T", salary: 30, fee: 10 }];
    expect(geldplanSperrtKauf(s as never, "T", kauf(12))).toBe(false);
    expect(geldplanSperrtKauf(s as never, "T", { ...kauf(12), gehalt: 31 })).toBe(true);
    s.transferHistory.push({ transferType: "buy", seasonId: "season-2", toTeamId: "T", salary: 1, fee: 0 });
    expect(geldplanSperrtKauf(s as never, "T", kauf(12))).toBe(true);
    s.transferHistory = [{ transferType: "sell", seasonId: "season-1", fromTeamId: "T", salary: 30, fee: 10 }];
    expect(geldplanSperrtKauf(s as never, "T", kauf(12))).toBe(true);
  });

  it("unter der Grenze gilt die Abloese gegen das Kaufgeld weiter", () => {
    const s = stand(1000, 1) as unknown as { seasonState: Record<string, unknown> };
    s.seasonState.klubGeldplan = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
    s.seasonState.teamControlSettings = { T: { teamId: "T", controlMode: "ai" } };
    const geld = klubGeldplan(s as never, "T").kaufGeld;
    const basis = { gehalt: 0, gehaltZugesagt: 0, kaderVorher: 12, vertragslos: false };
    expect(klubGeldplan(s as never, "T").verkaufen.muss).toBe(false);
    expect(geldplanSperrtKauf(s as never, "T", { ...basis, fee: geld + 1 })).toBe(true);
    expect(geldplanSperrtKauf(s as never, "T", { ...basis, fee: geld + 1, vertragslos: true })).toBe(false);
  });
});
