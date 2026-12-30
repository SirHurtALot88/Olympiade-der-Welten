import { beforeEach, describe, expect, it, vi } from "vitest";

const lage = { boden: null as number | null, handelsklub: false };
vi.mock("@/lib/finance/handelsklub", () => ({
  HANDELSKLUB: { kaufDeckel: 1.05 },
  handelsUntergrenze: () => lage.boden,
  istHandelsklub: () => lage.handelsklub,
}));

import { kiKaufDeckel, kiMindestPreis } from "@/lib/market/ki-kaufpreis";
import { stempleKiKaufpreisNeuesSpiel } from "@/lib/resolve/ki-kaufpreis";

const stand = () =>
  stempleKiKaufpreisNeuesSpiel({
    season: { id: "season-1" },
    teams: [{ teamId: "A", cash: 100 }],
    rosters: [],
    players: [],
    seasonState: { seasonId: "season-1", matchdayResults: [] },
  } as never);

describe("KI-Kaufpreis und Handelsklub", () => {
  beforeEach(() => Object.assign(lage, { boden: null, handelsklub: false }));

  it("Mindestpreis: höchstens Marktwert, beim Handelsklub bleibt Einstand plus Gewinn stehen", () => {
    const auftrag = { teamId: "A", playerId: "p", mindestPreis: 33 };
    expect(kiMindestPreis(stand(), auftrag, 25)).toBe(25);
    lage.boden = 33;
    expect(kiMindestPreis(stand(), auftrag, 25)).toBe(33);
    // Ohne eigene Grenze (Kasse im Minus) wieder wie jeder andere.
    lage.boden = null;
    expect(kiMindestPreis(stand(), auftrag, 25)).toBe(25);
  });

  it("Kaufdeckel: 115 %, der Handelsklub höchstens 105 %", () => {
    expect(kiKaufDeckel(stand(), "A", "p", 20)).toBe(23);
    lage.handelsklub = true;
    expect(kiKaufDeckel(stand(), "A", "p", 20)).toBe(21);
  });
});
