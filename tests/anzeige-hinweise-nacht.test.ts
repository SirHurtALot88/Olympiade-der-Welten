/** Anzeige-Hinweise: „voraussichtlich“ bei leerer Einsatzliste, Gebäude-Name im Vorstandsziel, Zusage beim Verkauf, Gegner nur vermutet. */
import { describe, expect, it } from "vitest";

import { tagDisziplinen } from "@/lib/ausruestung/ausruestung-seite-modell";
import { bauePoolZiel } from "@/lib/board/ziel-pool";
import type { GameState } from "@/lib/data/olyDataTypes";
import { FACILITY_CATALOG } from "@/lib/facilities/facility-catalog";
import { gegnerVermutetText } from "@/lib/lineups/gegner-schaetzung-text";
import { zusageVerkaufHinweis } from "@/lib/morale/zusage-verkauf";

import { IDS, spielstand } from "./ausruestung-hilfe";
import { zielPoolSpielstand } from "./helpers/ziel-pool-stand";

describe("Anzeige-Hinweise", () => {
  it("Ausrüstung: ohne Einsatzliste ist „aufgestellt“ nur eine Prognose", () => {
    const basis = spielstand();
    const gs = {
      ...basis,
      players: [{ id: "p1", name: "p1", disciplineRatings: { sprint: 50 } }],
      rosters: [{ id: "r1", teamId: "T-H1", playerId: "p1" }],
      matchdayState: { matchdayId: IDS[0] },
      seasonState: {
        ...basis.seasonState,
        disciplineSchedule: [{ seasonId: "s1", matchdayId: IDS[0], discipline1: { disciplineId: "sprint", playerCount: 1 }, discipline2: { disciplineId: "schach", playerCount: 1 } }],
      },
    } as unknown as GameState;
    const leer = tagDisziplinen(gs, "T-H1", IDS[0]);
    expect(leer.length).toBeGreaterThan(0);
    expect(leer.every((d) => d.ausEinsatzliste === false)).toBe(true);
    const mit = { ...gs, seasonState: { ...gs.seasonState, lineupDrafts: [{ teamId: "T-H1", seasonId: "s1", matchdayId: IDS[0], entries: [{ disciplineId: "sprint", playerId: "p1", activePlayerId: "r1" }] }] } } as unknown as GameState;
    expect(tagDisziplinen(mit, "T-H1", IDS[0]).every((d) => d.ausEinsatzliste)).toBe(true);
  });

  it("Vorstandsziel nennt das Gebäude, auch bei einem schon festgelegten Ziel", () => {
    const gebaeude = FACILITY_CATALOG[0]!;
    const gs = zielPoolSpielstand({ saison: 2, saat: "x" });
    (gs.seasonState as { teamSeasonObjectives: unknown[] }).teamSeasonObjectives = [
      { seasonId: "season-2", teamId: "A-A", objectiveId: "pool-gebaeude", label: "Gebäude ausbauen", poolStand: { gebaeudeId: gebaeude.facilityId, zielStufe: 1 } },
    ];
    expect(bauePoolZiel(gs, "A-A", "gebaeude")!.label).toBe(`${gebaeude.label} ausbauen`);
  });

  it("Verkauf: offene Zusage wird genannt, ohne Zusage steht nichts da", () => {
    const gs = {
      season: { id: "s1" },
      seasonState: {
        seasonId: "s1",
        ereignisBuch: { version: 1, eintraege: [{ id: "e1", teamId: "M", seasonId: "s1", spielerId: "p1", zusage: { spielerId: "p1", status: "offen", stand: 1, einsaetze: 3, abSpieltag: 1, bisSpieltag: 6 } }] },
      },
    } as unknown as GameState;
    expect(zusageVerkaufHinweis(gs, "M", "p1")).toBe("Zusage offen: 1 von 3 Einsätzen bis Spieltag 6. Verlässt der Spieler vorher den Kader, entfällt sie ohne Moralabzug.");
    expect(zusageVerkaufHinweis(gs, "M", "p2")).toBeNull();
    expect(zusageVerkaufHinweis(gs, "K", "p1")).toBeNull();
  });

  it("Gegner: Namen und Plätze heißen vermutet", () => {
    const text = gegnerVermutetText({ status: "geschaetzt", gegnerName: "Cash Creators", quelle: "prognose", treffsicherheitPct: 20 } as never);
    expect(text).toBe("Vermutete Aufstellung: Cash Creators · Namen, Plätze und Stärke geschätzt (Treffer ca. 20 %)");
    const solo = gegnerVermutetText({ status: "geschaetzt", gegnerName: "Cash Creators", quelle: "prognose", treffsicherheitPct: 20 } as never, true);
    expect(solo).toBe("Vermutete Aufstellung: Cash Creators (Treffer ca. 20 %) · wer auf wen trifft, entscheidet die Leistung");
  });
});
