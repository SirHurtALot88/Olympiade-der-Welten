import { describe, expect, it } from "vitest";

import { ensureNulaOnProjectSuicide } from "@/lib/foundation/ensure-nula-on-project-suicide";

const base = () =>
  ({
    teams: [
      { teamId: "P-S", cash: 100 },
      { teamId: "A-A", cash: 50 },
    ],
    players: [{ id: "player-2311-nula", marketValue: 10, salaryDemand: 2 }],
    rosters: [] as any[],
    season: { id: "season-1" },
  }) as any;

const nulaEntry = (gs: any) => gs.rosters.filter((r: any) => r.playerId === "player-2311-nula");
const cashOf = (gs: any, teamId: string) => gs.teams.find((t: any) => t.teamId === teamId).cash;

describe("ensureNulaOnProjectSuicide", () => {
  it("buys Nula onto P-S with the maximum contract when she is a free agent (P-S pays the price)", () => {
    const gs = ensureNulaOnProjectSuicide(base());
    const entries = nulaEntry(gs);
    expect(entries).toHaveLength(1);
    expect(entries[0].teamId).toBe("P-S");
    expect(entries[0].contractLength).toBe(5);
    expect(entries[0].purchasePrice).toBe(10);
    // HEIMRABATT (Chris: „sie ist aber 50% günstiger für P-S weil sie sich dort immer mega wohl
    // fühlt"). Der Rabatt liegt bewusst auf dem GEHALT und nicht auf der Abloese — die wechselt
    // bei einem Team-zu-Team-Transfer den Besitzer, ein halber Preis bei vollem Gegenwert wuerde
    // Geld erzeugen. `purchasePrice` bleibt deshalb der volle Marktwert.
    expect(entries[0].salary).toBe(1);
    // P-S paid her market value; a free-agent buy leaves the system, so no team is credited.
    expect(cashOf(gs, "P-S")).toBe(90);
    expect(cashOf(gs, "A-A")).toBe(50);
  });

  it("transfers Nula from another team onto P-S (P-S pays, selling team is credited)", () => {
    const g = base();
    g.rosters = [
      { id: "r1", teamId: "A-A", playerId: "player-2311-nula", contractLength: 2, salary: 2, upkeep: 0, joinedSeasonId: "season-1" },
    ];
    const gs = ensureNulaOnProjectSuicide(g);
    const entries = nulaEntry(gs);
    expect(entries).toHaveLength(1);
    expect(entries[0].teamId).toBe("P-S");
    expect(entries[0].contractLength).toBe(5);
    // Team-to-team transfer is balance-neutral: P-S −10, A-A +10.
    expect(cashOf(gs, "P-S")).toBe(90);
    expect(cashOf(gs, "A-A")).toBe(60);
  });

  it("tops up an existing P-S contract to max without charging again, then is a no-op (idempotent)", () => {
    const g = base();
    g.rosters = [
      { id: "r1", teamId: "P-S", playerId: "player-2311-nula", contractLength: 2, salary: 2, upkeep: 0, joinedSeasonId: "season-1" },
    ];
    const gs1 = ensureNulaOnProjectSuicide(g);
    expect(nulaEntry(gs1)[0].contractLength).toBe(5);
    // Pure contract renewal — she is already owned, so no purchase is charged.
    expect(cashOf(gs1, "P-S")).toBe(100);
    const gs2 = ensureNulaOnProjectSuicide(gs1);
    expect(gs2).toBe(gs1); // already correct → unchanged reference
  });

  it("moves the fixed end season along, so the contract never runs out, even after five seasons", () => {
    const g = base();
    g.season = { id: "season-6" };
    g.rosters = [
      { id: "r1", teamId: "P-S", playerId: "player-2311-nula", contractLength: 5, contractEndSeasonNumber: 5, salary: 1, upkeep: 0, joinedSeasonId: "season-1" },
    ];
    const gs = ensureNulaOnProjectSuicide(g);
    expect(nulaEntry(gs)[0].contractEndSeasonNumber).toBe(10);
    expect(cashOf(gs, "P-S")).toBe(100);
    expect(ensureNulaOnProjectSuicide(gs)).toBe(gs);
  });

  it("is a no-op when P-S or Nula is absent", () => {
    const noTeam = base();
    noTeam.teams = [{ teamId: "A-A", cash: 50 }];
    expect(ensureNulaOnProjectSuicide(noTeam).rosters).toHaveLength(0);

    const noNula = base();
    noNula.players = [];
    expect(ensureNulaOnProjectSuicide(noNula).rosters).toHaveLength(0);
  });
});

const auslandMitNula = () => ({
  teams: [
    { id: "AUR-1-01", spieler: [{ p: "player-2311-nula", g: 1, e: 3 }, { p: "player-x", g: 1, e: 3 }] },
    { id: "AUR-1-02", spieler: [{ p: "player-y", g: 1, e: 3 }] },
  ],
});
const imAusland = (gs: any) => gs.schattenWelt.teams.flatMap((t: any) => t.spieler).filter((v: any) => v.p === "player-2311-nula");

describe("ensureNulaOnProjectSuicide: nie in zwei Kadern", () => {
  it("takes Nula out of a foreign club even when her P-S contract is already right", () => {
    const g = ensureNulaOnProjectSuicide(base());
    g.schattenWelt = auslandMitNula() as any;
    const gs = ensureNulaOnProjectSuicide(g);
    expect(imAusland(gs)).toHaveLength(0);
    expect(gs.schattenWelt!.teams[0]!.spieler.map((v) => v.p)).toEqual(["player-x"]);
    // A new world object, so `schattenSpielerIds` does not answer from its per-object cache.
    expect(gs.schattenWelt).not.toBe(g.schattenWelt);
    expect(gs.rosters).toEqual(g.rosters);
    expect(cashOf(gs, "P-S")).toBe(90);
    expect(ensureNulaOnProjectSuicide(gs)).toBe(gs);
  });

  it("brings her back after a sale abroad without leaving a second copy there", () => {
    const g = base();
    g.schattenWelt = auslandMitNula();
    const gs = ensureNulaOnProjectSuicide(g);
    expect(nulaEntry(gs).map((r: any) => r.teamId)).toEqual(["P-S"]);
    expect(imAusland(gs)).toHaveLength(0);
  });

  it("keeps only the P-S entry when she sits in two of our squads", () => {
    const g = ensureNulaOnProjectSuicide(base());
    g.rosters = [{ ...g.rosters[0]!, id: "r-fremd", teamId: "A-A" }, ...g.rosters];
    const gs = ensureNulaOnProjectSuicide(g);
    expect(nulaEntry(gs).map((r: any) => r.teamId)).toEqual(["P-S"]);
    expect(cashOf(gs, "P-S")).toBe(90);
    expect(cashOf(gs, "A-A")).toBe(50);
    expect(ensureNulaOnProjectSuicide(gs)).toBe(gs);
  });
});
