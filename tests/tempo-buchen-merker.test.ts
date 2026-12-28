import { describe, expect, it } from "vitest";

import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { mitRechenMerker } from "@/lib/foundation/rechen-merker";
import { makePlayer, makeRosterEntry } from "./_fixtures/game-entity-fixtures";

describe("Vertragswerte im Merker-Block (Tempo, 28.12.)", () => {
  const player = makePlayer({ id: "p1", name: "Star", marketValue: 40, salaryDemand: 6 });
  const eintrag = makeRosterEntry({ id: "r1", teamId: "t1", playerId: "p1", salary: 5 });
  const anderer = makeRosterEntry({ id: "r2", teamId: "t2", playerId: "p1", salary: 9 });

  it("sind dieselben wie ohne Block, je Vertrag getrennt", () => {
    const ohne = [eintrag, anderer, null].map((rosterEntry) => resolvePlayerEconomyContract({ player, rosterEntry }));
    const im = mitRechenMerker(() =>
      [eintrag, anderer, null, eintrag, anderer, null].map((rosterEntry) => resolvePlayerEconomyContract({ player, rosterEntry })),
    );
    expect(im).toEqual([...ohne, ...ohne]);
  });

  it("nimmt eigene Vorgaben nie aus dem Merker", () => {
    const vorgabe = resolvePlayerEconomyContract({ player, rosterEntry: eintrag, salaryMarketValueOverride: 80 });
    const im = mitRechenMerker(() => {
      resolvePlayerEconomyContract({ player, rosterEntry: eintrag });
      return resolvePlayerEconomyContract({ player, rosterEntry: eintrag, salaryMarketValueOverride: 80 });
    });
    expect(im).toEqual(vorgabe);
  });
});
