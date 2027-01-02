import { describe, expect, it, vi } from "vitest";

import { leiheGrund } from "@/lib/klub/klub-leihe-grund";

// Fremde Spieler (`fremd-*`) sieht T-G nur als Spanne; `wissen` steuert, wie viel T-G über sie weiß.
const sicht = vi.hoisted(() => ({ spannen: {} as Record<string, [number, number]>, wissen: 50 }));
vi.mock("@/lib/scouting/scout-fremd", () => ({
  scoutFremdSichtFuer: (_gs: unknown, _team: string, p: { id: string }) => {
    const s = sicht.spannen[p.id];
    return s ? { disziplinen: { fechten: { von: s[0], bis: s[1], exakt: false } } } : null;
  },
}));
vi.mock("@/lib/scouting/scout-sicht", () => ({ scoutWissenProzentFuer: () => sicht.wissen }));

/** `leih` gehört mir (80), beim Ausleiher steht ein fremder Spieler, dessen WAHRER Wert (90) höher ist als das, was ich sehe. */
const gs = {
  players: [{ id: "leih", disciplineRatings: { fechten: 80 } }, { id: "fremd-1", disciplineRatings: { fechten: 90 } }],
  rosters: [{ teamId: "H-T", playerId: "fremd-1" }],
  disciplines: [{ id: "fechten", name: "Fechten" }],
} as never;
const satz = () => leiheGrund(gs, "T-G", "H-T", "leih", true);

describe("Grund an der Leihe: nur aus eigenem Wissen", () => {
  it("rechnet fremde Spieler mit der Spanne, nie mit dem wahren Wert, und sagt „wohl“", () => {
    sicht.spannen = { "fremd-1": [50, 70] };
    sicht.wissen = 50;
    expect(satz()).toBe("Wäre wohl ihr Bester in Fechten.");
  });
  it("ohne brauchbares Wissen nur „Könnte helfen“", () => {
    sicht.wissen = 0;
    expect(satz()).toBe("Könnte ihnen in Fechten helfen.");
  });
  it("ohne Nebel gilt der genaue Satz", () => {
    sicht.spannen = {};
    expect(satz()).toBe("Wäre ihr Zweitbester in Fechten.");
  });
});
