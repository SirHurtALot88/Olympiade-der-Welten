import { describe, expect, it } from "vitest";
import { teamPunkteAusStand } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import { gruppenPunkteFuerPlatz } from "@/lib/foundation/battle-arena/arena-overlay-live";
import { punkteSchema } from "@/lib/foundation/battle-arena/arena-vorraum";
import { moeglichePunkteJeEinsatz, slotsJeEinsatz } from "@/lib/foundation/siegpunkte-je-einsatz";
import { baueDisziplinBedarf, spielplanLang } from "@/lib/market/transfermarkt-disziplin-bedarf";
import { stempleDreiPunkte } from "@/lib/resolve/drei-punkte";
import { maxPointsPerMatchdayFor } from "@/lib/season/title-race";

function spielstand(regel: "alt" | "neu") {
  const gs = stempleDreiPunkte({
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: [],
      disciplineSchedule: [
        { seasonId: "season-2", matchdayId: "md-1", discipline1: { disciplineId: "hockey", playerCount: 6 }, discipline2: { disciplineId: "schach", playerCount: 4 } },
        { seasonId: "season-2", matchdayId: "md-2", discipline1: { disciplineId: "hockey", playerCount: 5 }, discipline2: { disciplineId: "tennis", playerCount: 3 } },
      ],
    },
  } as never) as never as { seasonState: { dreiPunkte?: unknown } };
  if (regel === "alt") gs.seasonState.dreiPunkte = { seasonId: "season-2", wechsel: [{ ab: null, format: "alt" }] };
  return gs as never;
}

describe("Drei Punkte: Anzeigen lesen dieselbe Zahl wie die Buchung", () => {
  it("Vorstellung: Sieg bzw. Platz 1 zeigt 3, Remis und Niederlage bleiben", () => {
    expect(punkteSchema("duell").map((x) => x.punkte)).toEqual([2, 1, 0]);
    expect(punkteSchema("duell", 3).map((x) => x.punkte)).toEqual([3, 1, 0]);
    expect(punkteSchema("pod", 3).map((x) => x.punkte)).toEqual([3, 1, 0, 0]);
    // Große Staffel: die Leiter der Buchung statt 2-1-0-0.
    expect(punkteSchema("pod", 2, 20).map((x) => [x.label, x.punkte])).toEqual([["Platz 1", 5], ["Platz 2", 4.5], ["Platz 3", 4], ["Platz 20", 0]]);
  });

  it("Live-HUD: Stand und Gruppenplatz rechnen mit dem Siegwert", () => {
    expect(teamPunkteAusStand(5, 2)).toEqual([2, 0]);
    expect(teamPunkteAusStand(5, 2, 3)).toEqual([3, 0]);
    expect(teamPunkteAusStand(2, 5, 3)).toEqual([0, 3]);
    expect(teamPunkteAusStand(4, 4, 3)).toEqual([1, 1]);
    expect([1, 2, 3, 4].map((p) => gruppenPunkteFuerPlatz(p, 3))).toEqual([3, 1, 0, 0]);
    expect([1, 2].map((p) => gruppenPunkteFuerPlatz(p))).toEqual([2, 1]);
  });

  it("möglich je Einsatz: 3 in Disziplinen mit 5 oder 6 Slots, sonst 2; alte Regel immer 2", () => {
    const neu = spielstand("neu");
    expect(slotsJeEinsatz(neu, "md-1", "hockey")).toBe(6);
    expect(moeglichePunkteJeEinsatz(neu, "md-1", "hockey")).toBe(3);
    expect(moeglichePunkteJeEinsatz(neu, "md-2", "hockey")).toBe(3);
    expect(moeglichePunkteJeEinsatz(neu, "md-1", "schach")).toBe(2);
    expect(moeglichePunkteJeEinsatz(neu, "md-2", "tennis")).toBe(2);
    const alt = spielstand("alt");
    expect(moeglichePunkteJeEinsatz(alt, "md-1", "hockey")).toBe(2);
  });

  it("Höchstwert je Spieltag im Titelrennen: 6 mit der Regel, sonst 4", () => {
    expect(maxPointsPerMatchdayFor(true)).toBe(4);
    expect(maxPointsPerMatchdayFor(true, spielstand("alt"))).toBe(4);
    expect(maxPointsPerMatchdayFor(true, spielstand("neu"))).toBe(6);
    expect(maxPointsPerMatchdayFor(false, spielstand("neu"))).toBeGreaterThan(30);
  });

  it("Kaderstärke: Hover nennt 3 Punkte für den Sieg bei 5 oder 6 Slots", () => {
    const bedarf = baueDisziplinBedarf([
      [{ disciplineId: "hockey", playerCount: 6, siegPunkte: 3 }, { disciplineId: "schach", playerCount: 4, siegPunkte: 2 }],
      [{ disciplineId: "hockey", playerCount: 5, siegPunkte: 2 }],
    ]);
    const text = spielplanLang(bedarf.hockey, 3);
    expect(text).toContain("6 Slots, Sieg = 3 Punkte");
    expect(text).toContain("5 Slots (3 Punkte für den Sieg ab der nächsten Saison)");
    expect(spielplanLang(bedarf.schach, 3)).not.toContain("Punkte");
  });
});
