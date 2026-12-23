import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import teams from "@/data/source/teams.json";
import identities from "@/data/source/team-identities.json";
import type { Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { startZielText } from "@/lib/board/start-schritte";
import { gespraechCharakter } from "@/lib/finance/vorstand-gespraech";
import { ersterSatz, teamWahlAnzeige } from "@/lib/foundation/team-wahl-anzeige";
import { withNormalizedTeamGeneralManagers } from "@/lib/foundation/team-general-managers";
import { withNormalizedTeamIdentityOverrides } from "@/lib/foundation/team-identity-settings";
import { buildNewGameStateFromBaseline } from "@/lib/game/new-game-setup-service";

describe("Teamwahl-Anzeige (Ausrichtung und Schwerpunkt)", () => {
  it("nimmt den ersten Satz und kuerzt lange Saetze", () => {
    expect(ersterSatz("Bank der Olympiade: hart. Zweiter Satz.")).toBe("Bank der Olympiade: hart.");
    expect(ersterSatz("a".repeat(300), 20)).toHaveLength(20);
  });

  it("liefert fuer jeden der Klubs eine Ausrichtung mit Summe 20 und einen Schwerpunkt", () => {
    for (const t of teams as unknown as Team[]) {
      const a = teamWahlAnzeige(t, identities as unknown as TeamIdentity[]);
      expect(a.ausrichtung, t.teamId).toBeDefined();
      const o = a.ausrichtung!;
      expect(o.pow + o.spe + o.men + o.soc, t.teamId).toBe(20);
      expect(a.schwerpunkt, t.teamId).toBeTruthy();
    }
  });

  it("ohne Identitaet keine erfundene Ausrichtung", () => {
    expect(teamWahlAnzeige(teams[0] as unknown as Team, []).ausrichtung).toBeUndefined();
  });
});

describe("Klub-Steckbrief: die Erwartung vor der Wahl ist die des Schritts „Vorstand“", () => {
  // Ein alter Klub und zwei neue, wie beim Anlegen und danach beim Laden (General Manager in den Identitaeten).
  const saveId = "new-game-test-steckbrief";
  let bau: ReturnType<typeof buildNewGameStateFromBaseline>;
  let geladen: typeof bau.gameState;
  beforeAll(() => {
    // Wie auf dem Server: 40 Klubs (die neuen Klubs gibt es nur dann).
    vi.stubEnv("OLY_LIGA_FORMAT", "40");
    bau = buildNewGameStateFromBaseline({ presetId: "custom", gameMode: "battle", chrisTeamIds: ["M-M"], frankyTeamIds: [], saveId });
    geladen = withNormalizedTeamGeneralManagers(withNormalizedTeamIdentityOverrides(bau.gameState), { saveId });
  }, 60_000);
  afterAll(() => vi.unstubAllEnvs());

  it("Ausrichtung, Rangziel, Bereichsziel und Charakter jedes Klubs stimmen mit dem geladenen Stand ueberein", () => {
    for (const t of bau.preview.teams) {
      const identitaet = geladen.teamIdentities.find((i) => i.teamId === t.teamId)!;
      expect(t.ausrichtung, t.teamId).toEqual({ pow: identitaet.pow, spe: identitaet.spe, men: identitaet.men, soc: identitaet.soc });
      expect(t.vorstand?.ziel, t.teamId).toEqual(startZielText(geladen, t.teamId));
      expect(t.vorstand?.charakter, t.teamId).toBe(gespraechCharakter(geladen, t.teamId).charakter);
      expect(t.beschreibung, t.teamId).toBeTruthy();
    }
  }, 60_000);

  it("zeigt fuer alte und neue Klubs Ziele und Kern-Typen", () => {
    for (const id of ["M-M", "P-I", "W-D"]) {
      const t = bau.preview.teams.find((x) => x.teamId === id)!;
      expect(t.vorstand?.ziel?.rang, id).toMatch(/Platz|besten/);
      expect(t.vorstand?.ziel?.bereich, id).toMatch(/unter die besten/);
    }
    expect(bau.preview.teams.find((x) => x.teamId === "W-D")?.kern?.haupt).toEqual(["Hunter", "Alchemist"]);
  });

  it("eine geaenderte Liga-Verteilung aendert die Ziele wie beim Anlegen", () => {
    const liga = { ...bau.preview.ligaByTeamId! };
    const oben = Object.keys(liga).find((id) => liga[id] === "liga1" && id !== "M-M")!;
    const unten = Object.keys(liga).find((id) => liga[id] === "liga2")!;
    liga[oben] = "liga2";
    liga[unten] = "liga1";
    const neu = buildNewGameStateFromBaseline({ presetId: "custom", gameMode: "battle", chrisTeamIds: ["M-M"], frankyTeamIds: [], saveId, leagueByTeamId: liga });
    expect(neu.preview.teams.find((t) => t.teamId === oben)?.vorstand?.ziel).toEqual(startZielText(neu.gameState, oben));
    expect(neu.preview.ligaByTeamId?.[oben]).toBe("liga2");
  }, 60_000);
});
