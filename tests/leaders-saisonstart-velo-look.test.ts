/**
 * Leaders-Saisonstart: „eine leere Rangliste behauptet nie eine Reihenfolge". `buildCategory` reiht 0-Werte über den
 * Namens-Tiebreaker — am Saisonstart war „Platz 1" damit nur der alphabetisch Erste. Die Erkennung sitzt EINMAL im Service
 * (`isLeagueLeaderCategoryPending`) und schützt Footprint und Saison-Bestwerte.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  buildLeagueLeaderBoards,
  isLeagueLeaderCategoryPending,
  type LeagueLeaderSourceRow,
} from "@/lib/foundation/league-leaders-service";
import {
  buildLeagueSeasonBests,
  buildOwnTeamLeaderboardFootprint,
} from "@/lib/foundation/league-season-bests";

const quelle = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");

const BESTS = quelle("lib/foundation/league-season-bests.ts");
const SERVICE = quelle("lib/foundation/league-leaders-service.ts");

function zeile(input: {
  playerId: string;
  name: string;
  teamId?: string;
  pps?: number | null;
  ovr?: number | null;
  mvs?: number | null;
}): LeagueLeaderSourceRow {
  return {
    playerId: input.playerId,
    name: input.name,
    teamId: input.teamId ?? "team-x",
    teamCode: (input.teamId ?? "team-x").toUpperCase(),
    teamName: input.teamId ?? "team-x",
    pps: input.pps ?? null,
    ppPow: null,
    ppSpe: null,
    ppMen: null,
    ppSoc: null,
    ovr: input.ovr ?? null,
    ovrRank: null,
    mvs: input.mvs ?? null,
  };
}

/** Saisonstart: PPs überall 0 (Alphabet wäre die einzige „Reihenfolge"), OVR echt. */
const saisonstartRows: LeagueLeaderSourceRow[] = [
  zeile({ playerId: "p-aaron", name: "Aaron Erster", teamId: "team-own", pps: 0, ovr: 71 }),
  zeile({ playerId: "p-berta", name: "Berta Zweite", teamId: "team-b", pps: 0, ovr: 90 }),
  zeile({ playerId: "p-cesar", name: "Cesar Dritter", teamId: "team-c", pps: 0, ovr: 84 }),
];

describe(`isLeagueLeaderCategoryPending — die Grenze zwischen „nichts gespielt" und „echte 0"`, () => {
  it("ausnahmslos 0-Werte sind ein Leerzustand (die Reihenfolge wäre nur das Alphabet)", () => {
    const boards = buildLeagueLeaderBoards({ seasonRows: saisonstartRows });
    const pps = boards.find((board) => board.id === "pps")!;
    expect(pps.entries[0]?.name).toBe("Aaron Erster"); // der Tiebreaker reiht alphabetisch …
    expect(isLeagueLeaderCategoryPending(pps)).toBe(true); // … und genau deshalb gilt das nicht als Wertung
  });

  it("gar keine Einträge (Quelle liefert null) sind ebenfalls ein Leerzustand", () => {
    const boards = buildLeagueLeaderBoards({ seasonRows: saisonstartRows });
    const mvs = boards.find((board) => board.id === "medaillen")!;
    expect(mvs.fullEntries).toHaveLength(0);
    expect(isLeagueLeaderCategoryPending(mvs)).toBe(true);
  });

  it("ein einziger Wert ≠ 0 macht die Wertung echt — auch ein negativer", () => {
    const boards = buildLeagueLeaderBoards({
      seasonRows: saisonstartRows,
      trainingRows: [
        { playerId: "p-aaron", name: "Aaron Erster", teamId: "team-own", teamCode: "OWN", teamName: "Own", trainingForecast: 0, ovrRank: null },
        { playerId: "p-berta", name: "Berta Zweite", teamId: "team-b", teamCode: "B", teamName: "B", trainingForecast: -0.6, ovrRank: null },
      ],
    });
    const training = boards.find((board) => board.id === "training")!;
    expect(isLeagueLeaderCategoryPending(training)).toBe(false);
    // Und: der Spieler mit 0,0 in einer echten Wertung hat einen echten Rang (hier Platz 1
    // vor dem negativen Wert) — ein Spieler mit 0 ist KEIN Leerzustand, nur die leere Liga.
    expect(training.entries[0]?.playerId).toBe("p-aaron");
  });

  it("eine gefüllte Kategorie (OVR) ist nie pending", () => {
    const boards = buildLeagueLeaderBoards({ seasonRows: saisonstartRows });
    const ovr = boards.find((board) => board.id === "ovr")!;
    expect(isLeagueLeaderCategoryPending(ovr)).toBe(false);
    expect(ovr.entries[0]?.name).toBe("Berta Zweite"); // nach Wert, nicht nach Alphabet
  });
});

describe("Footprint & Saison-Bestwerte vergeben keine Alphabet-Medaillen mehr", () => {
  const boards = buildLeagueLeaderBoards({ seasonRows: saisonstartRows });

  it("der eigene alphabetisch erste Spieler wird NICHT als Top-5/Liga-Anführer gezählt", () => {
    const footprint = buildOwnTeamLeaderboardFootprint({ categories: boards, selectedTeamId: "team-own" });
    // „Aaron Erster" steht in der 0-PPs-Liste auf „Rang 1" — davon darf nichts übrig bleiben:
    expect(footprint.leaderCount).toBe(0);
    expect(footprint.bestPlacement?.categoryId).toBe("ovr"); // nur die ECHTE Wertung zählt
    expect(footprint.bestPlacement?.rank).toBe(3);
    expect(footprint.top5SlotCount).toBe(1);
    expect(footprint.categoriesWithTop5).toBe(1);
  });

  it(`die Saison-Bestwerte überspringen pending-Kategorien statt „Bester PPs-Wert 0,0" zu krönen`, () => {
    const bests = buildLeagueSeasonBests({
      categories: boards,
      gameState: null,
      selectedTeamId: "team-own",
      seasonLabel: "Season 2",
    });
    const keys = bests.entries.map((entry) => entry.key);
    expect(keys).not.toContain("category:pps");
    expect(keys).not.toContain("category:mvs");
    expect(keys).toContain("category:ovr");
  });

  it("die Bestwerte nutzen wörtlich die Service-Erkennung (eine Quelle)", () => {
    expect(BESTS).toContain("isLeagueLeaderCategoryPending");
    expect(SERVICE).toContain("export function isLeagueLeaderCategoryPending");
    expect(BESTS).toContain("formatNlMoney(peakSquad.total)");
  });
});
