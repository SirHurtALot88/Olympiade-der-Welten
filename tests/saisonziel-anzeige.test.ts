import { describe, expect, it } from "vitest";

import { saisonzielAnzeige } from "@/lib/board/saisonziel-anzeige";
import type { GameState } from "@/lib/data/olyDataTypes";

const spielstand = (betrag: number) =>
  ({
    season: { id: "season-1" },
    teams: [{ teamId: "W-D", humanControlled: true }],
    rosters: [{ teamId: "W-D", playerId: "p1", contractLength: 3 }],
    players: [],
    seasonState: {
      sponsorPayoutLogs: [{ seasonId: "season-1", teamId: "W-D", phase: "season_end", componentId: "x:topf:special", cashDelta: betrag }],
    },
  }) as unknown as GameState;

const zeile = (objectiveId: string, targetValue: string | null = null) => ({ objectiveId, status: "open", targetValue });
const anzeige = (row: ReturnType<typeof zeile>, abgerechnet = true, betrag = 13) =>
  saisonzielAnzeige({ gameState: spielstand(betrag), teamId: "W-D", row, abgerechnet });

describe("Saisonziele im Rückblick", () => {
  it("sind vor der Abrechnung offen", () => {
    expect(anzeige(zeile("sponsor-sterne-ziel"), false).wort).toBe("offen");
  });

  it("zeigen beim Sponsorziel, was gebucht wurde", () => {
    expect(anzeige(zeile("sponsor-sterne-ziel")).art).toBe("erfuellt");
    expect(anzeige(zeile("sponsor-sterne-ziel"), true, 0).art).toBe("verfehlt");
  });

  it("nennen die Transfer-Bilanz bewertet und den gehaltenen Lieblingsspieler gehalten", () => {
    expect(anzeige(zeile("vorstand-transfer-bilanz")).wort).toBe("bewertet");
    expect(anzeige(zeile("board-lieblingsspieler", "p1")).wort).toBe("gehalten");
    expect(anzeige(zeile("board-lieblingsspieler", "weg")).wort).toBe("offen");
  });
});
