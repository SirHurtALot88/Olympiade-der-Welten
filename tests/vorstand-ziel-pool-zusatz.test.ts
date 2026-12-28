import { describe, expect, it } from "vitest";

import { baueGespraechZusageZiele, GESPRAECH_ZUSATZ_ID, zusatzZielLohn } from "@/lib/board/vorstand-ziele-erweitert";
import { ZIEL_POOL_KATALOG } from "@/lib/board/ziel-pool";
import type { GameState } from "@/lib/data/olyDataTypes";
import { zielPoolSpielstand } from "./helpers/ziel-pool-stand";

describe("Zusatzziel aus dem Ziel-Pool", () => {
  const rivale = { objectiveId: "pool-rivale", category: "sport", label: "Den Rivalen schlagen", status: "open", boardConfidenceDelta: 0 } as const;

  it("erscheint nach dem Abschluss als eigenes Ziel und zahlt den Katalogwert", () => {
    const stand = zielPoolSpielstand({ saison: 1, saat: "z" });
    const seasonState = { ...stand.seasonState, vorstandGespraeche: { "A-A": { seasonId: stand.season.id, zusagen: [{ art: "zusatz", zielId: "pool-rivale" }] } } };
    const ziele = baueGespraechZusageZiele({ ...stand, seasonState } as unknown as GameState, "A-A", null, [{ ...rivale }]);
    expect(ziele.map((z) => z.objectiveId)).toContain(GESPRAECH_ZUSATZ_ID);
    expect(zusatzZielLohn(rivale)).toBe(ZIEL_POOL_KATALOG.rivale.plus);
  });

  it("laesst den Lohn alter Zusatzziele wie bisher", () => {
    expect(zusatzZielLohn({ objectiveId: "player-top20-repeat", status: "open", boardConfidenceDelta: 0 })).toBe(0.3);
  });
});
