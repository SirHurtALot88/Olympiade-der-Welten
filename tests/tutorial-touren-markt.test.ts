import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { findeSeitenTour, istSchrittGeeignet } from "@/lib/tutorial/tutorial-logik";
import { SEITEN_TOUREN, schritteDerSeitenTour } from "@/lib/tutorial/touren";
import { MARKT_SCHRITTE, MARKT_TOUREN } from "@/lib/tutorial/touren-markt";
import type { GameState } from "@/lib/data/olyDataTypes";

/**
 * T4 (20.12.): Scouting (Uebersicht, Auftraege, Scouting Report) und Merkliste sind vier Touren in EINER Ansicht (`scoutingCenterV2`).
 * Jede Tour hat einen Anker, der nur auf ihrem Reiter steht. Jedes Ziel muss in der Datei der Komponente stehen, die es zeichnet
 * (der allgemeine Waechter in `tutorial-touren.test.ts` sucht nur im ganzen Quelltext und findet `touren-markt.ts` selbst).
 */
const QUELLE: Record<string, string> = {
  scouting: "app/foundation/scouting-modern/ScoutingModern.tsx",
  "scouting-report": "app/foundation/scouting-modern/ScoutingModern.tsx",
  "scouting-auftraege": "app/foundation/scouting-auftraege/ScoutAuftraegeSeite.tsx",
  merkliste: "app/foundation/merkliste-v2/MerklisteClient.tsx",
};
const id = (auswahl: string) => /data-testid="([^"]+)"/.exec(auswahl)![1]!;
const z = (kennung: string) => `[data-testid="${kennung}"]`;
const umfeld = (activeView: string, da: string[]) => ({
  activeView,
  zielDa: (a: string) => da.includes(a),
  gameState: {
    season: { id: "season-1", currentMatchday: 1, year: 1 },
    matchdayState: { matchdayId: "matchday-1" },
    teams: [{ teamId: "t1" }],
    seasonState: { matchdayResults: [], teamControlSettings: { t1: { teamId: "t1", controlMode: "manual", ownerId: "user_local" } } },
  } as unknown as GameState,
  teamId: "t1",
});

describe("Tutorial T4: Scouting und Merkliste", () => {
  it("vier Touren mit 3 bis 4 Schritten, alle in der Ansicht scoutingCenterV2, in SEITEN_TOUREN eingehaengt", () => {
    expect(MARKT_TOUREN.map((x) => x.id)).toEqual(["scouting", "scouting-auftraege", "scouting-report", "merkliste"]);
    for (const tour of MARKT_TOUREN) {
      expect(SEITEN_TOUREN).toContain(tour);
      expect(tour.ansichten).toEqual(["scoutingCenterV2"]);
      expect(tour.schritte.length, tour.id).toBeGreaterThanOrEqual(3);
      expect(tour.schritte.length, tour.id).toBeLessThanOrEqual(4);
      expect(schritteDerSeitenTour(tour).length, tour.id).toBe(tour.schritte.length);
    }
    expect(MARKT_SCHRITTE.length).toBe(MARKT_TOUREN.reduce((n, x) => n + x.schritte.length, 0));
  });

  it("jeder Anker und jedes Ziel steht in der Datei der Komponente, die es zeichnet", () => {
    for (const tour of MARKT_TOUREN) {
      const text = readFileSync(path.join(process.cwd(), QUELLE[tour.id]!), "utf8");
      for (const kennung of [id(tour.anker), ...schritteDerSeitenTour(tour).map((s) => id(s.ziel))]) {
        expect(text.includes(`data-testid="${kennung}"`), `${tour.id}: ${kennung}`).toBe(true);
      }
    }
  });

  it("der Anker erkennt genau den eigenen Reiter und keinen der drei anderen", () => {
    for (const tour of MARKT_TOUREN) {
      const da = [id(tour.anker)];
      expect(findeSeitenTour({ activeView: "scoutingCenterV2", zielDa: (a) => da.includes(id(a)) })?.id).toBe(tour.id);
      expect(findeSeitenTour({ activeView: "homeV2", zielDa: (a) => da.includes(id(a)) })?.id).not.toBe(tour.id);
    }
  });

  it("Schritte erscheinen nur in der Ansicht und nur, wenn ihr Ziel da ist", () => {
    for (const s of MARKT_SCHRITTE) {
      expect(s.ansichten, s.id).toEqual(["scoutingCenterV2"]);
      expect(istSchrittGeeignet(s, umfeld("homeV2", [s.ziel])), s.id).toBe(false);
      expect(istSchrittGeeignet(s, umfeld("scoutingCenterV2", [])), s.id).toBe(false);
      expect(istSchrittGeeignet(s, umfeld("scoutingCenterV2", [s.ziel])), s.id).toBe(true);
    }
  });

  it("Glossar: kein „Office“ und kein „Trait“ in den Texten", () => {
    const alle = MARKT_SCHRITTE.map((s) => `${s.titel} ${s.was} ${s.tust} ${s.wirkt}`).join(" ");
    expect(alle).not.toMatch(/Office|Trait/);
  });
});
