/**
 * W1 (Ranks-Umbau) — Wächter für das Vorsaison-Podium und die GameTerm-Fuzzy-Regel.
 *
 * STAND 22.11.: Die Ranks-Seite ist neu gebaut (`RanksModern`, Wächter: tests/ranks-modern-nebel.test.ts); die alte
 * Matrix samt Gruppenband, Heat-Stufen, Dein-Team-Chip und PP-Board-Leerzustand ist samt ihren Wächtern entfallen.
 * STAND 29.11.: Auch der Spielplan ist neu gebaut (`app/foundation/spielplan-modern`). Die alten Wächter der Diszis-Seite
 * (Klassen-Absicherung `nl-diszis-*`, W4-Feinschliff) sind samt der Seite entfallen; ihre Absichten stehen in
 * tests/spielplan-struktur.test.ts auf die neue Seite umgestellt (Details-Block, ein Hinweis statt vielfacher "ausstehend",
 * Original vs. Reihenfolge erklärt, Klassen-Absicherung).
 * Hier bleiben: das ECHTE Vorsaison-Podium aus den Season-Snapshots (`buildPreviousSeasonPodium`, von Leaders und Historie
 * genutzt) und die GameTerm-Fuzzy-Regel (ganze Wörter).
 */
import { describe, expect, it } from "vitest";

import { getGameTermTooltip } from "@/lib/ui/game-encyclopedia";
import { buildPreviousSeasonPodium } from "@/lib/foundation/ranks-previous-season-podium";
import type { GameState } from "@/lib/data/olyDataTypes";

describe("buildPreviousSeasonPodium: eine Quelle, nichts erfunden", () => {
  const gameStateMit = (snapshots: unknown[], liveSeasonId = "season-2") =>
    ({
      season: { id: liveSeasonId, name: "Season 2" },
      teams: [],
      seasonState: { seasonSnapshots: snapshots },
    }) as unknown as GameState;

  const snapshot = {
    seasonId: "season-1",
    seasonName: "Season 1",
    archivedAt: "",
    finalStandings: [
      { teamId: "t3", teamCode: "L-R", teamName: "Last Ride", rank: 3, points: 100 },
      { teamId: "t1", teamCode: "Z-H", teamName: "Zero Heroes", rank: 1, points: 140 },
      { teamId: "t2", teamCode: "M-M", teamName: "Mayhem Mavericks", rank: 2, points: 120 },
      { teamId: "t4", teamCode: "S-C", teamName: "Stronghold Crusaders", rank: 17, points: 60 },
    ],
    playerPerformances: [],
  };

  it("liefert das Top-3 der letzten abgeschlossenen Saison, nach Rang sortiert", () => {
    const podium = buildPreviousSeasonPodium(gameStateMit([snapshot]));
    expect(podium?.seasonId).toBe("season-1");
    expect(podium?.entries.map((entry) => entry.teamCode)).toEqual(["Z-H", "M-M", "L-R"]);
    expect(podium?.entries[0]?.points).toBe(140);
  });

  it("ohne abgeschlossene Vorsaison: null (keine Erfindung)", () => {
    expect(buildPreviousSeasonPodium(gameStateMit([]))).toBeNull();
  });

  it("die laufende Saison zählt nie als Vorsaison", () => {
    expect(buildPreviousSeasonPodium(gameStateMit([{ ...snapshot, seasonId: "season-2" }]))).toBeNull();
  });
});

/* ------------------------------------------------------------------ */
/* 5 · Kürzel-Tooltips + GameTerm-Substring-Fehler                     */
/* ------------------------------------------------------------------ */

describe("Kürzel werden aufgelöst, der Fuzzy-Match arbeitet auf ganzen Wörtern", () => {
  it("speed-schach (SCH) bekommt NICHT mehr den Achsen-Tooltip", () => {
    expect(getGameTermTooltip("speed-schach")).toBeNull();
  });

  it("Zins-Range trifft NICHT mehr die Rang-Erklärung (derselbe Substring-Fehler)", () => {
    expect(getGameTermTooltip("Zins-Range")).toBeNull();
  });

  it("echte Treffer bleiben erhalten (exakt und wortweise)", () => {
    expect(getGameTermTooltip("POW")).toContain("Hauptachsen");
    expect(getGameTermTooltip("PP POW")).toContain("Hauptachsen");
    expect(getGameTermTooltip("Total PPs")).toContain("Punktebeitrag");
    expect(getGameTermTooltip("Marktwert")).toContain("MW");
  });
});
