import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { findeSeitenTour, istSchrittGeeignet } from "@/lib/tutorial/tutorial-logik";
import { SEITEN_TOUREN, schritteDerSeitenTour } from "@/lib/tutorial/touren";
import { NDS_REIHE, REST_SCHRITTE, REST_TOUREN, SAISONSTAND_REIHE } from "@/lib/tutorial/touren-rest";
import type { GameState } from "@/lib/data/olyDataTypes";

/**
 * T6 (20.12.): Marketing, Saisonende (Liste, Feier, Rueckblick, Album), fremdes Teamprofil, dazu Zusaetze an Saisonstand und Nach dem Spieltag.
 * Jedes Ziel muss in der Datei der Komponente stehen, die es zeichnet (der allgemeine Waechter in `tutorial-touren.test.ts` findet sonst
 * `touren-rest.ts` selbst).
 */
const QUELLEN: Record<string, string[]> = {
  marketing: ["app/foundation/marketing/MarketingModern.tsx", "app/foundation/marketing/MarketingFans.tsx"],
  saisonende: ["app/foundation/season-v2/FoundationSeasonFinalePanel.tsx"],
  "saisonende-feier": ["app/foundation/saisonende-feier/SaisonendeFeier.tsx", "app/foundation/saisonende-feier/FeierSzene.tsx"],
  erinnerungsfotos: ["app/foundation/saisonende-feier/SaisonendeFeier.tsx"],
  teamprofil: [
    "app/foundation/team-ueberblick/TeamUeberblick.tsx",
  ],
};
const ZUSATZ_QUELLEN: Record<string, string[]> = {
  "saison.bilanz": ["app/foundation/season-v2/SeasonStandingsModern.tsx"],
  "saison.welt": ["app/foundation/welt-ansicht/WeltTeile.tsx"],
  "nds.pp": ["app/foundation/nach-dem-spieltag/NachDemSpieltag.tsx"],
};
const lies = (dateien: string[]) => dateien.map((d) => readFileSync(path.join(process.cwd(), d), "utf8")).join("\n");
const id = (auswahl: string) => /data-testid="([^"]+)"/.exec(auswahl)![1]!;
const steht = (text: string, kennung: string) => text.includes(`data-testid="${kennung}"`) || text.includes(`testId="${kennung}"`);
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

describe("Tutorial T6: Marketing, Saisonende, Teamprofil", () => {
  it("fuenf Touren mit 2 bis 5 Schritten, in SEITEN_TOUREN eingehaengt, keine Schritt-ID doppelt", () => {
    expect(REST_TOUREN.map((x) => x.id)).toEqual(["marketing", "saisonende", "saisonende-feier", "erinnerungsfotos", "teamprofil"]);
    for (const tour of REST_TOUREN) {
      expect(SEITEN_TOUREN).toContain(tour);
      expect(tour.schritte.length, tour.id).toBeGreaterThanOrEqual(2);
      expect(tour.schritte.length, tour.id).toBeLessThanOrEqual(5);
      expect(schritteDerSeitenTour(tour).length, tour.id).toBe(tour.schritte.length);
    }
    expect(REST_SCHRITTE.length).toBe(REST_TOUREN.reduce((n, x) => n + x.schritte.length, 0) + Object.keys(ZUSATZ_QUELLEN).length);
    expect(new Set(REST_SCHRITTE.map((s) => s.id)).size).toBe(REST_SCHRITTE.length);
  });

  it("die Zusatz-Schritte haengen hinten an Saisonstand und Nach dem Spieltag, die alten Schritte bleiben", () => {
    const saison = SEITEN_TOUREN.find((x) => x.id === "saisonstand")!;
    expect(saison.schritte).toEqual(SAISONSTAND_REIHE);
    for (const alt of ["ergebnis.tabelle", "saison.gegner", "saison.steht"]) expect(saison.schritte, alt).toContain(alt);
    const nds = SEITEN_TOUREN.find((x) => x.id === "nds")!;
    expect(nds.schritte).toEqual(NDS_REIHE);
    for (const alt of ["ergebnis.tageswertung", "nds.form"]) expect(nds.schritte, alt).toContain(alt);
  });

  it("jeder Anker und jedes Ziel steht in der Datei der Komponente, die es zeichnet", () => {
    for (const tour of REST_TOUREN) {
      const text = lies(QUELLEN[tour.id]!);
      for (const kennung of [id(tour.anker), ...schritteDerSeitenTour(tour).map((s) => id(s.ziel))]) {
        expect(steht(text, kennung), `${tour.id}: ${kennung}`).toBe(true);
      }
    }
    for (const [schritt, dateien] of Object.entries(ZUSATZ_QUELLEN)) {
      const s = REST_SCHRITTE.find((x) => x.id === schritt)!;
      expect(steht(lies(dateien), id(s.ziel)), `${schritt}: ${s.ziel}`).toBe(true);
    }
  });

  it("die Seite wird an ihrem Anker und nur in ihrer Ansicht erkannt", () => {
    for (const tour of REST_TOUREN) {
      const da = [tour.anker];
      for (const ansicht of tour.ansichten) expect(findeSeitenTour({ activeView: ansicht, zielDa: (a) => da.includes(a) })?.id, `${tour.id}/${ansicht}`).toBe(tour.id);
      expect(findeSeitenTour({ activeView: "homeV2", zielDa: (a) => da.includes(a) })?.id, tour.id).not.toBe(tour.id);
    }
  });

  it("nach dem letzten Spieltag gewinnt die Saisonende-Tour, davor bleibt der Saisonstand die Tour der Seite", () => {
    expect(findeSeitenTour({ activeView: "seasonV2", zielDa: (a) => a === '[data-testid="saisonstand-modern"]' })?.id).toBe("saisonstand");
    expect(findeSeitenTour({ activeView: "seasonV2", zielDa: (a) => a === '[data-testid="saisonstand-modern"]' || a === '[data-testid="season-finale"]' })?.id).toBe("saisonende");
  });

  it("Schritte erscheinen nur in der eigenen Ansicht und nur, wenn ihr Ziel da ist", () => {
    for (const s of REST_SCHRITTE) {
      const eigene = s.ansichten![0]!;
      expect(istSchrittGeeignet(s, umfeld("homeV2", [s.ziel])), s.id).toBe(false);
      expect(istSchrittGeeignet(s, umfeld(eigene, [])), s.id).toBe(false);
      expect(istSchrittGeeignet(s, umfeld(eigene, [s.ziel])), s.id).toBe(true);
    }
  });

  it("Glossar: kein „Trait“, kein „Office“; der Nebel und die Bilanz-Schreibweise stimmen", () => {
    const alle = REST_SCHRITTE.map((s) => `${s.titel} ${s.was} ${s.tust} ${s.wirkt}`).join(" ");
    expect(alle).not.toMatch(/Trait|Office/);
    expect(REST_SCHRITTE.find((s) => s.id === "saison.bilanz")!.titel).toBe("Die Bilanz 3P-2P-U-N");
    expect(REST_SCHRITTE.find((s) => s.id === "teamprofil.kopf")!.wirkt).toMatch(/Nebel/);
  });
});
