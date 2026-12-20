import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { findeSeitenTour, istSchrittGeeignet } from "@/lib/tutorial/tutorial-logik";
import { SEITEN_TOUREN, schritteDerSeitenTour } from "@/lib/tutorial/touren";
import { LIGA_SCHRITTE, LIGA_TOUREN } from "@/lib/tutorial/touren-liga";
import type { GameState } from "@/lib/data/olyDataTypes";

/**
 * T5 (20.12.): Inbox, Spielplan, Raenge, Bestenliste und drei Historie-Reiter. Jedes Ziel muss in der Datei der Komponente stehen, die es
 * zeichnet (der allgemeine Waechter in `tutorial-touren.test.ts` findet sonst `touren-liga.ts` selbst).
 */
const QUELLEN: Record<string, string[]> = {
  inbox: ["app/foundation/inbox-v2/PostfachModern.tsx"],
  spielplan: [
    "app/foundation/spielplan-modern/SpielplanModern.tsx",
    "app/foundation/spielplan-modern/SpielplanWeg.tsx",
    "app/foundation/spielplan-modern/SpielplanSpiel.tsx",
    "app/foundation/spielplan-modern/SpielplanDisziplinen.tsx",
  ],
  raenge: ["app/foundation/ranks-v2/RanksModern.tsx"],
  bestenliste: ["app/foundation/league-leaders-v2/LeadersModern.tsx"],
  "historie-archiv": ["components/foundation/historie/historie-bits.tsx", "components/foundation/historie/HistorieArchiv.tsx", "components/foundation/historie/HistorieZeitleiste.tsx"],
  "historie-transfers": ["components/foundation/historie/historie-bits.tsx", "components/foundation/historie/HistorieTransfers.tsx", "components/foundation/historie/HistorieZeitleiste.tsx"],
  "historie-ewig": ["components/foundation/historie/HistorieTeamHistorie.tsx"],
};
const id = (auswahl: string) => /data-testid="([^"]+)"/.exec(auswahl)![1]!;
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

describe("Tutorial T5: Postfach, Spielplan und Liga", () => {
  it("sieben Touren mit 2 bis 4 Schritten, in SEITEN_TOUREN eingehaengt, keine Schritt-ID doppelt", () => {
    expect(LIGA_TOUREN.map((x) => x.id)).toEqual(["inbox", "spielplan", "raenge", "bestenliste", "historie-archiv", "historie-transfers", "historie-ewig"]);
    for (const tour of LIGA_TOUREN) {
      expect(SEITEN_TOUREN).toContain(tour);
      expect(tour.schritte.length, tour.id).toBeGreaterThanOrEqual(2);
      expect(tour.schritte.length, tour.id).toBeLessThanOrEqual(4);
      expect(schritteDerSeitenTour(tour).length, tour.id).toBe(tour.schritte.length);
    }
    expect(LIGA_SCHRITTE.length).toBe(LIGA_TOUREN.reduce((n, x) => n + x.schritte.length, 0));
    expect(new Set(LIGA_SCHRITTE.map((s) => s.id)).size).toBe(LIGA_SCHRITTE.length);
  });

  it("jeder Anker und jedes Ziel steht in der Datei der Komponente, die es zeichnet", () => {
    for (const tour of LIGA_TOUREN) {
      const text = QUELLEN[tour.id]!.map((datei) => readFileSync(path.join(process.cwd(), datei), "utf8")).join("\n");
      for (const kennung of [id(tour.anker), ...schritteDerSeitenTour(tour).map((s) => id(s.ziel))]) {
        expect(text.includes(`data-testid="${kennung}"`) || text.includes(`testId="${kennung}"`), `${tour.id}: ${kennung}`).toBe(true);
      }
    }
  });

  it("die Seite wird an ihrem Anker und nur in ihrer Ansicht erkannt", () => {
    for (const tour of LIGA_TOUREN) {
      const da = [tour.anker];
      for (const ansicht of tour.ansichten) expect(findeSeitenTour({ activeView: ansicht, zielDa: (a) => da.includes(a) })?.id, `${tour.id}/${ansicht}`).toBe(tour.id);
      expect(findeSeitenTour({ activeView: "homeV2", zielDa: (a) => da.includes(a) })?.id, tour.id).not.toBe(tour.id);
    }
  });

  it("Schritte erscheinen nur in der eigenen Ansicht und nur, wenn ihr Ziel da ist", () => {
    for (const s of LIGA_SCHRITTE) {
      const eigene = s.ansichten![0]!;
      expect(istSchrittGeeignet(s, umfeld("homeV2", [s.ziel])), s.id).toBe(false);
      expect(istSchrittGeeignet(s, umfeld(eigene, [])), s.id).toBe(false);
      expect(istSchrittGeeignet(s, umfeld(eigene, [s.ziel])), s.id).toBe(true);
    }
  });

  it("Glossar und Kuerzel: kein „Trait“, kein „Office“; Rang 1 ist der Beste bleibt auf den Raengen stehen", () => {
    const alle = LIGA_SCHRITTE.map((s) => `${s.titel} ${s.was} ${s.tust} ${s.wirkt}`).join(" ");
    expect(alle).not.toMatch(/Trait|Office/);
    expect(LIGA_SCHRITTE.find((s) => s.id === "raenge.staerke")!.was).toMatch(/Rang 1 ist immer der Beste/);
  });
});
