import { describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { DRAFT_GEHALT_SPANNE_ANTEIL, draftGehaltSpanneVon } from "@/lib/draft/draft-gehalt-anzeige";
import { marktwertAnzeigeVon } from "@/lib/marktwert/marktwert-anzeige";

const spiel = (input: { neu?: boolean; saat?: number; status?: "laeuft" | "fertig" | null; kader?: string[] } = {}) =>
  ({
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      ...(input.neu === false ? {} : { draftGehaltSpanne: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } }),
      spannenSaat: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", saat: input.saat ?? 7 },
      ...(input.status === null ? {} : { ligaDraft: { saisonId: "season-1", status: input.status ?? "laeuft" } }),
    },
    rosters: (input.kader ?? []).map((playerId) => ({ playerId, teamId: "T-1" })),
    teams: [{ teamId: "T-1" }],
    players: [],
    disciplines: [],
  }) as unknown as GameState;

const spieler = Array.from({ length: 300 }, (_, i) => ({ id: `p-${i}` }) as unknown as Player);

describe("Draft-Gehalt als Spanne (Chris 23.12.)", () => {
  it("freie Spieler: Spanne um den echten Wert, schmaler als im laufenden Spiel", () => {
    for (const p of spieler.slice(0, 80)) {
      const s = draftGehaltSpanneVon(spiel(), "T-1", p, 20)!;
      expect(s.exakt).toBe(false);
      expect(s.von).toBeLessThanOrEqual(20);
      expect(s.bis).toBeGreaterThanOrEqual(20);
      const voll = marktwertAnzeigeVon(20, "x", { exakt: false, stufe: 0 });
      expect(s.bis - s.von).toBeLessThan((voll.bis - voll.von) * (DRAFT_GEHALT_SPANNE_ANTEIL + 0.05));
    }
  });

  it("die Lage ist von der Marktwert-Spanne unabhaengig: aus ihr folgt das Gehalt nicht", () => {
    // Gleiche Lage waere: Stelle des wahren Werts in beiden Spannen immer gleich.
    const stellen = spieler.map((p) => {
      const g = draftGehaltSpanneVon(spiel(), "T-1", p, 20)!;
      const mw = marktwertAnzeigeVon(20, `7~${p.id}`, { exakt: false, stufe: 0 });
      return Math.abs((20 - g.von) / (g.bis - g.von) - (20 - mw.von) / (mw.bis - mw.von));
    });
    expect(stellen.filter((d) => d < 0.03).length).toBeLessThan(spieler.length * 0.15);
  });

  it("je Spiel anders, im selben Spiel fest", () => {
    const von = (saat: number) => spieler.slice(0, 50).map((p) => draftGehaltSpanneVon(spiel({ saat }), "T-1", p, 20)!.von);
    expect(von(1)).toEqual(von(1));
    expect(von(1)).not.toEqual(von(2));
  });

  it("genau nach dem Pick, nach dem Draft und in alten Spielen", () => {
    expect(draftGehaltSpanneVon(spiel({ kader: ["p-1"] }), "T-1", spieler[1]!, 20)).toBeNull();
    expect(draftGehaltSpanneVon(spiel({ status: "fertig", kader: ["p-2"] }), "T-1", spieler[1]!, 20)).toBeNull();
    expect(draftGehaltSpanneVon(spiel({ status: null, kader: ["p-2"] }), "T-1", spieler[1]!, 20)).toBeNull();
    expect(draftGehaltSpanneVon(spiel({ neu: false }), "T-1", spieler[1]!, 20)).toBeNull();
    // Vor dem Start (noch kein Draft, keine Kader) gilt sie auch.
    expect(draftGehaltSpanneVon(spiel({ status: null }), "T-1", spieler[1]!, 20)).not.toBeNull();
  });
});
