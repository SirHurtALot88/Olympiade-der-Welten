import { describe, expect, it } from "vitest";

import { baueAusblickSpalten, type SpaltenEingabe } from "@/lib/foundation/kader-ausblick-spalten";
import type { AltersStufe } from "@/lib/contracts/kader-ausblick";

const z = (playerId: string, o: Partial<SpaltenEingabe> = {}): SpaltenEingabe => ({ playerId, mw: 10, angekuendigt: false, verlaengert: false, ...o });
const g = (playerId: string, vertragEndetIn: number | null, altersRisiko: AltersStufe = "niedrig") => ({ playerId, vertragEndetIn, altersRisiko });

describe("Kader-Ausblick, Spalten", () => {
  it("stellt jeden Spieler nur in die erste Saison, die ihn trifft", () => {
    const risiko: Record<string, readonly [AltersStufe, AltersStufe]> = { alt: ["hoch", "hoch"], mittel: ["mittel", "mittel"], bald: ["mittel", "hoch"] };
    const { saisons, sicher, kaderMw } = baueAusblickSpalten(
      [z("endet1"), z("endet2"), z("alt"), z("mittel"), z("bald"), z("zugesagt", { verlaengert: true }), z("aus", { angekuendigt: true })],
      [g("endet1", 1), g("endet2", 2), g("alt", 2, "hoch"), g("zugesagt", 1)],
      (x) => risiko[x.playerId] ?? ["niedrig", "niedrig"],
    );
    expect(saisons[0]!.posten.map((p) => [p.zeile.playerId, p.art])).toEqual([["aus", "karriereende"], ["endet1", "vertrag"], ["alt", "alter"]]);
    expect(saisons[1]!.posten.map((p) => p.zeile.playerId)).toEqual(["endet2", "bald"]);
    expect(sicher.map((p) => p.zeile.playerId)).toEqual(["mittel", "zugesagt"]);
    expect(saisons[0]!.vertragMw).toBe(10);
    expect(saisons[0]!.alterMw).toBe(20);
    expect(saisons[0]!.anteil).toBeCloseTo((30 / kaderMw) * 100);
  });
});
