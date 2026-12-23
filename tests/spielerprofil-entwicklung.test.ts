import { describe, expect, it } from "vitest";

import { abbauBand, alterWissenFuer, lernBand } from "@/lib/alter/alter-wissen";
import { alterFaktor } from "@/lib/training/wachstums-formel";

const stand = (saison: string, transfers: unknown[] = [], wochen = 0) =>
  ({
    season: { id: saison, matchdayIds: Array.from({ length: 20 }, (_, i) => `m${i + 1}`) },
    rosters: [{ playerId: "p", teamId: "A-A" }],
    players: [{ id: "p", seasonTrainingAccumulator: { seasonId: saison, verlauf: Array.from({ length: wochen }, () => ({ s: "t" })) } }],
    transferHistory: transfers,
  }) as never;

describe("Wissen ueber die Entwicklung (Chris, 22.12.)", () => {
  it("waechst mit den Jahren im Kader und faengt nach einem Wechsel neu an", () => {
    expect(alterWissenFuer(stand("season-1"), "p").stufe).toBe("unklar");
    expect(alterWissenFuer(stand("season-3"), "p").stufe).toBe("vermutlich");
    expect(alterWissenFuer(stand("season-4"), "p").stufe).toBe("bekannt");
    expect(alterWissenFuer(stand("season-4", [{ playerId: "p", toTeamId: "A-A", fromTeamId: "B-B", seasonId: "season-4" }]), "p").stufe).toBe("unklar");
  });

  it("zeigt die Zukunft ohne Wissen als breites Band um den normalen Verlauf", () => {
    const ohne = lernBand("spaetzuender", 30, 0);
    expect(ohne.mitte).toBeCloseTo(alterFaktor(30, "regel", "normal"), 6);
    const mit = lernBand("spaetzuender", 30, 1);
    expect(mit.mitte).toBeCloseTo(alterFaktor(30, "spaetzuender", "normal"), 6);
    expect(mit.oben - mit.unten).toBeLessThan(ohne.oben - ohne.unten);
  });

  it("verraet den Abbaustart nicht als einzelne Zahl", () => {
    const band = abbauBand({ playerId: "p", saisonId: "season-1", alter: 24, abbauStart: 30, klarheit: 1 });
    expect(band.laeuft).toBe(false);
    expect(band.bis).toBeGreaterThan(band.von);
  });
});
