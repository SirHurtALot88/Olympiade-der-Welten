import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { WIEDERSEHEN, wiedersehenAm, wiedersehenLage, wiedersehenZugaben } from "@/lib/klub/wiedersehen";
import { buildFormMoralMultipliers, buildFormWirkungMap } from "@/lib/morale/form-moral-modifikator";
import { MENSCHEN_TEILE, ruesteMenschenTeileNach, stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";

/** Spieler p1 spielt bei B und trifft an md-2 auf A, den Klub, den er verlassen hat. */
function stand(opts: { abgang?: string; wert?: number; teile?: string[]; abgangSaison?: string } = {}): GameState {
  const basis = {
    season: { id: "season-2", matchdayIds: ["md-1", "md-2"] },
    matchdayState: { matchdayId: "md-2" },
    seasonState: {
      seasonId: "season-2",
      schedule: [{ matchdayId: "md-2", homeTeamId: "A", awayTeamId: "B" }],
      klubBuch:
        opts.wert == null ? undefined : { version: 1, paare: { p1: { A: { f: opts.wert, b: 0, s: 1, von: 1, weg: 1, log: [] } } } },
    },
    rosters: [
      { teamId: "A", playerId: "a1" },
      { teamId: "A", playerId: "a2" },
      { teamId: "B", playerId: "p1" },
      { teamId: "B", playerId: "b1" },
    ],
    transferHistory: [
      { id: "t1", playerId: "p1", fromTeamId: "A", toTeamId: "B", transferType: "sell", seasonId: opts.abgangSaison ?? "season-1", matchdayId: "md-2", abgang: opts.abgang },
    ],
    playerFormState: [{ playerId: "p1", form: 50 }],
    playerMoraleState: [{ playerId: "p1", teamId: "B", morale: 60 }],
    teams: [],
  } as unknown as GameState;
  return stempleMenschenRegelNeuesSpiel(basis, opts.teile ?? MENSCHEN_TEILE);
}

describe("Wiedersehen mit dem alten Klub", () => {
  it("Streit: der Spieler und die alte Kabine bekommen die Zugabe, seine neue nicht", () => {
    const gs = stand({ abgang: "wort" });
    expect(wiedersehenAm(gs, "B", "md-2")).toMatchObject([{ playerId: "p1", alterKlubId: "A", art: "streit" }]);
    expect([...wiedersehenZugaben(gs, "B")]).toEqual([["p1", { ...WIEDERSEHEN.spieler }]]);
    expect([...wiedersehenZugaben(gs, "A")]).toEqual([["a1", { ...WIEDERSEHEN.kabine }], ["a2", { ...WIEDERSEHEN.kabine }]]);
  });

  it("wirkt nur an diesem Spieltag und nur in den Prozenten", () => {
    const gs = stand({ abgang: "stimmung" });
    const ohne = buildFormMoralMultipliers(stand({ abgang: "stimmung", teile: [] }), "B").get("p1")!;
    const mit = buildFormMoralMultipliers(gs, "B").get("p1")!;
    expect(mit.multiplier).toBeGreaterThan(ohne.multiplier);
    expect([mit.form, mit.morale]).toEqual([ohne.form, ohne.morale]);
    expect(buildFormWirkungMap(gs, ["p1"], { formMoral: true, dosisPct: 1 })!.p1!.multiplier).toBeGreaterThan(1);
    const spaeter = { ...gs, matchdayState: { ...gs.matchdayState, matchdayId: "md-1" } };
    expect(wiedersehenZugaben(spaeter, "B").size).toBe(0);
    expect(gs.playerFormState![0]!.form).toBe(50);
  });

  it("klubBuch entscheidet ohne Grund: Groll ist Streit, Wohlwollen nur Geste, sonst nichts", () => {
    expect(wiedersehenLage(stand({ wert: -20 }), "p1", "A")?.art).toBe("streit");
    expect(wiedersehenLage(stand({ wert: 20 }), "p1", "A")?.art).toBe("gut");
    expect(wiedersehenLage(stand({ wert: 3 }), "p1", "A")).toBeNull();
    expect(wiedersehenLage(stand({ abgang: "geld" }), "p1", "A")).toBeNull();
    expect(wiedersehenZugaben(stand({ wert: 20 }), "A").size).toBe(0);
  });

  it("der alte Abgangsgrund verjährt, ein Abgang aus der Zukunft zählt nicht", () => {
    const alt = stand({ abgang: "wort", abgangSaison: "season-2" });
    expect(wiedersehenLage(alt, "p1", "A", 1)).toBeNull();
    const lange = { ...stand({ abgang: "wort" }), season: { id: "season-4", matchdayIds: ["md-1", "md-2"] } } as GameState;
    expect(wiedersehenLage(lange, "p1", "A")).toBeNull();
  });

  it("steht in der Nachrüst-Liste: ein markiertes Spiel bekommt den Teil beim nächsten Saisonwechsel", () => {
    const vorher = stand({ abgang: "wort", teile: MENSCHEN_TEILE.filter((t) => t !== "wiedersehen") });
    expect(wiedersehenZugaben(vorher, "B").size).toBe(0);
    const naechste = { ...vorher, season: { ...vorher.season, id: "season-3" }, seasonState: { ...vorher.seasonState, seasonId: "season-3" } } as GameState;
    const { gameState, neu } = ruesteMenschenTeileNach(naechste);
    expect(neu).toContain("wiedersehen");
    expect(wiedersehenZugaben(gameState, "B").get("p1")).toEqual({ ...WIEDERSEHEN.spieler });
  });
});
