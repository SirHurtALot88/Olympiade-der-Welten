import { describe, expect, it } from "vitest";
import { altersStufe, kaderAusblick } from "@/lib/contracts/kader-ausblick";

describe("kader-ausblick", () => {
  it("Alters-Risiko ist relativ zum Volk", () => {
    expect(altersStufe(33, 2)).toBe("mittel");
    expect(altersStufe(33, -2)).toBe("hoch");
    expect(altersStufe(null, 0)).toBe("niedrig");
  });

  it("zeigt nur, wer in zwei Saisons gehen kann", () => {
    const gs = {
      season: { id: "season-1" },
      seasonState: {},
      players: [
        { id: "a", marketValue: 40 },
        { id: "b", marketValue: 20 },
      ],
      rosters: [
        { teamId: "T", playerId: "a", contractLength: 1 },
        { teamId: "T", playerId: "b", contractLength: 4 },
      ],
    } as never;
    const ausblick = kaderAusblick(gs, "T");
    expect(ausblick.zeilen.map((z) => z.playerId)).toEqual(["a"]);
    expect(ausblick.kaderWert).toBe(60);
    expect(ausblick.ersatzBedarf).toBe(20);
  });
});
