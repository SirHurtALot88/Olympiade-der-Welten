/**
 * AUF WEN WARTET DIE ARENA? (Chris 25.12.) Nur Menschen halten den Spieltag auf, KI-Aufstellungen sind Ladezeit im Vorraum.
 */
import { describe, expect, it } from "vitest";

import { ermittleOffeneMenschen, namenListe } from "@/lib/foundation/discipline-stage/offene-menschen";
import type { MatchdayTeamLineupReadiness } from "@/lib/foundation/matchday-arena-readiness";
import { DEFAULT_ACTIVE_OWNER_ID, FRANKY_OWNER_ID } from "@/lib/foundation/team-control-settings";

const offen = (teamId: string): MatchdayTeamLineupReadiness => ({
  teamId,
  teamName: `Team ${teamId}`,
  teamCode: teamId,
  isReady: false,
  blocker: "missing_lineup",
});

function stand(settings: Record<string, { controlMode: "manual" | "ai"; ownerId?: string; delegation?: unknown }>) {
  return {
    teams: Object.keys(settings).map((teamId) => ({ teamId, shortCode: teamId, name: `Team ${teamId}` })),
    seasonState: { teamControlSettings: settings },
  } as never;
}

const LIGA = stand({
  ICH: { controlMode: "manual", ownerId: DEFAULT_ACTIVE_OWNER_ID },
  ZWEITES: { controlMode: "manual", ownerId: DEFAULT_ACTIVE_OWNER_ID },
  FRA: { controlMode: "manual", ownerId: FRANKY_OWNER_ID },
  FRA2: { controlMode: "manual", ownerId: FRANKY_OWNER_ID },
  KI: { controlMode: "ai" },
});

describe("ermittleOffeneMenschen", () => {
  it("KI-Klubs halten nie auf", () => {
    expect(ermittleOffeneMenschen(LIGA, [offen("KI")], "ICH")).toEqual({ eigeneTeams: [], mitspieler: [] });
  });

  it("nennt den Mitspieler beim Namen, je einmal, ohne Liga-Zählung", () => {
    const ergebnis = ermittleOffeneMenschen(LIGA, [offen("FRA"), offen("FRA2"), offen("KI")], "ICH");
    expect(ergebnis).toEqual({ eigeneTeams: [], mitspieler: ["Franky"] });
  });

  it("aus Frankys Sicht ist Frankys Team das eigene", () => {
    const ergebnis = ermittleOffeneMenschen(LIGA, [offen("ICH"), offen("FRA2")], "FRA");
    expect(ergebnis.eigeneTeams.map((team) => team.teamId)).toEqual(["FRA2"]);
    expect(ergebnis.mitspieler).toHaveLength(1);
    expect(ergebnis.mitspieler[0]).not.toBe("Franky");
  });

  it("wartet nie auf einen Mitspieler, dessen Einsatzliste die KI stellt; das eigene Team bleibt offen", () => {
    const delegiert = { stufe: "voll_ki" };
    const liga = stand({
      ICH: { controlMode: "manual", ownerId: DEFAULT_ACTIVE_OWNER_ID, delegation: delegiert },
      FRA: { controlMode: "manual", ownerId: FRANKY_OWNER_ID, delegation: delegiert },
    });
    const ergebnis = ermittleOffeneMenschen(liga, [offen("ICH"), offen("FRA")], "ICH");
    expect(ergebnis.eigeneTeams.map((team) => team.teamId)).toEqual(["ICH"]);
    expect(ergebnis.mitspieler).toEqual([]);
  });

  it("eine festgelegte Abgabe wartet auf nichts mehr, auch wenn die Formkarten im Browser noch als offen gelten", () => {
    const liga = stand({ ICH: { controlMode: "manual", ownerId: DEFAULT_ACTIVE_OWNER_ID } }) as unknown as {
      season: { id: string };
      matchdayState: { matchdayId: string };
      seasonState: { lineupDrafts: unknown[] };
    };
    liga.season = { id: "s1" };
    liga.matchdayState = { matchdayId: "m1" };
    liga.seasonState.lineupDrafts = [{ teamId: "ICH", seasonId: "s1", matchdayId: "m1", status: "locked" }];
    expect(ermittleOffeneMenschen(liga as never, [offen("ICH")], "ICH")).toEqual({ eigeneTeams: [], mitspieler: [] });
    liga.seasonState.lineupDrafts = [{ teamId: "ICH", seasonId: "s1", matchdayId: "m1", status: "submitted" }];
    expect(ermittleOffeneMenschen(liga as never, [offen("ICH")], "ICH").eigeneTeams).toHaveLength(1);
  });

  it("namenListe", () => {
    expect(namenListe(["Franky"])).toBe("Franky");
    expect(namenListe(["Franky", "Ramona"])).toBe("Franky und Ramona");
    expect(namenListe(["A", "B", "C"])).toBe("A, B und C");
  });
});
