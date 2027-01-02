import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { buildTeamKontoauszug } from "@/lib/finance/kontoauszug";

/** Generalprobe 23.12.: „Spielschulden“ (Vorschuss) stand nur mit der Auszahlung im Kontoauszug, die Raten fehlten. */
function stand(zurueck: number): GameState {
  return {
    season: { id: "season-1", matchdayIds: ["matchday-1", "matchday-2", "matchday-3", "matchday-4", "matchday-5"] },
    teams: [{ teamId: "M-M", name: "Mayhem Mavericks", budget: 0, cash: 0 }],
    players: [],
    transferHistory: [],
    seasonState: {
      seasonId: "season-1",
      ereignisBuch: {
        eintraege: [
          {
            id: "e1",
            teamId: "M-M",
            seasonId: "season-1",
            matchdayId: "matchday-1",
            titel: "Fear hat Spielschulden",
            zurueck,
            antwort: {
              spieltag: 1,
              wirkung: [
                { art: "kasse", betrag: 3, an: "Fear" },
                { art: "vorschuss", spielerId: "p", wer: "Fear", betrag: 3, raten: 5 },
              ],
            },
          },
        ],
      },
    },
  } as unknown as GameState;
}

describe("Kontoauszug: Vorschuss aus Ereignis-Briefen", () => {
  it("zeigt die Auszahlung und die zurückgeflossenen Raten", () => {
    const auszug = buildTeamKontoauszug(stand(3), "M-M");
    const zeilen = auszug.zeilen.filter((z) => z.art === "ereignis" || z.art === "vorschuss_rate");
    expect(zeilen.map((z) => z.betrag)).toEqual([-3, 1.8]);
    expect(zeilen[1]).toMatchObject({ matchdayId: "matchday-3", text: "Fear hat Spielschulden: Rückzahlung (3 von 5 Raten)" });
  });

  it("nach allen Raten ist der Vorschuss ausgeglichen", () => {
    const summe = buildTeamKontoauszug(stand(5), "M-M").zeilen.filter((z) => z.art === "ereignis" || z.art === "vorschuss_rate").reduce((x, z) => x + z.betrag, 0);
    expect(summe).toBeCloseTo(0, 6);
  });
});
