import { describe, expect, it, vi } from "vitest";

const offen = vi.hoisted(() => ({ mitte: true }));
vi.mock("@/lib/market/transfer-mitte-fenster", async (orig) => ({ ...(await orig<object>()), istMittelFensterOffen: () => offen.mitte }));
vi.mock("@/lib/market/transfer-wechsel-fenster", async (orig) => ({ ...(await orig<object>()), istWechselFensterOffen: () => false }));

import { kaderVollFuerKauf } from "@/lib/foundation/entwicklungsplaetze-kader";
import { kaderUeberhangSperrgruende } from "@/lib/market/fenster-ueberhang-schluss";

const stand = (anzahl: number) =>
  ({
    season: { id: "s1", currentMatchday: 1 },
    matchdayState: { matchdayId: "md-1" },
    seasonState: {},
    scenarioMeta: { gameMode: "battle" },
    teams: [{ teamId: "A", name: "A" }],
    players: [],
    rosters: Array.from({ length: anzahl }, (_, i) => ({ id: `r${i}`, teamId: "A", playerId: `p${i}` })),
  }) as never;

describe("fensterUeberhang", () => {
  it("im offenen Fenster geht es bis 20 ueber den Hoechstkader hinaus, ohne Fenster nicht", () => {
    offen.mitte = true;
    expect(kaderVollFuerKauf(stand(19), "A", "neu", 19, 16)).toBe(false);
    expect(kaderVollFuerKauf(stand(20), "A", "neu", 20, 16)).toBe(true);
    offen.mitte = false;
    expect(kaderVollFuerKauf(stand(16), "A", "neu", 16, 16)).toBe(true);
  });

  it("wer zu viele hat, sperrt nur als selbst verkaufender Mensch", () => {
    const gs = stand(19) as { seasonState: Record<string, unknown> };
    expect(kaderUeberhangSperrgruende(gs as never)).toEqual([]);
    gs.seasonState = { teamControlSettings: { A: { teamId: "A", controlMode: "manual", ownerId: "u1" } } };
    expect(kaderUeberhangSperrgruende(gs as never)).toEqual(["kader_ueberhang:A:5"]);
  });
});
