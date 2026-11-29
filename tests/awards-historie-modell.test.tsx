/**
 * AWARDS UND HISTORIE (29.11.): die Ansichts-Modelle (Achievements, Medaillenspiegel je Liga, Medaillen je Disziplin, Team- und
 * Spieler-Historie) und die gerenderten Ansichten. Quelle sind die archivierten Vergaben; Liga 1 und Liga 2 bleiben getrennt.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import TeamMedaillen from "@/components/foundation/awards/TeamMedaillen";
import { TabAchievements } from "@/app/foundation/spielerprofil/TabAchievements";
import {
  baueAchievements,
  baueDisziplinSpiegel,
  baueMedaillenSpiegel,
  baueSpielerHistorie,
  baueTeamHistorieJeLiga,
  baueTeamMedaillen,
  gewichtetePunkte,
} from "@/lib/awards/awards-historie";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { AllTimeTableRow } from "@/lib/foundation/all-time-table";

type Medaille = { disziplinId: string; liga: 1 | 2; teamId: string; platz: 1 | 2 | 3 };

function snapshot(nr: number, ligen: Record<string, "liga1" | "liga2">, medaillen: Medaille[], awards: Array<{ awardId: string; playerId: string; stufe: 1 | 2 | 3; teamId: string }> = []) {
  return {
    seasonId: `season-${nr}`,
    seasonName: `Saison ${nr}`,
    archivedAt: "2026-01-01",
    finalStandings: Object.entries(ligen).map(([teamId, tier], i) => ({ teamId, teamCode: teamId, teamName: `Team ${teamId}`, rank: i + 1, points: 100 - i * 10, leagueTier: tier })),
    playerPerformances: [
      { playerId: "p1", playerName: "Pia", teamId: "A", teamName: "Team A", appearances: 20, totalPoints: 60 + nr, ovr: 60 + nr, marketValue: 10 },
      { playerId: "p2", playerName: "Paul", teamId: "B", teamName: "Team B", appearances: 10, totalPoints: 20, ovr: 55, marketValue: 5 },
    ],
    awardsVergabe: { seasonId: `season-${nr}`, spieler: awards.map((a) => ({ ...a, wert: 1, text: "t" })), tage: { p1: { tag: nr, team: nr + 1 } }, wirkung: {}, gebuchtAm: "x" },
    medaillenVergabe: { seasonId: `season-${nr}`, medaillen: medaillen.map((m) => ({ ...m, geteilt: false, geld: 0, wert: 1 })), farbMeister: [], geldJeTeam: {}, moral: {}, gebuchtAm: "x" },
  };
}

function spielstand(): GameState {
  return {
    season: { id: "season-4", name: "Saison 4", matchdayIds: [] },
    seasonState: {
      seasonId: "season-4",
      seasonSnapshots: [
        snapshot(1, { A: "liga1", B: "liga1", C: "liga2" }, [{ disziplinId: "d1", liga: 1, teamId: "A", platz: 1 }, { disziplinId: "d1", liga: 2, teamId: "C", platz: 1 }], [{ awardId: "mvp", playerId: "p1", stufe: 1, teamId: "A" }]),
        snapshot(2, { A: "liga1", B: "liga1", C: "liga2" }, [{ disziplinId: "d1", liga: 1, teamId: "A", platz: 1 }, { disziplinId: "d1", liga: 2, teamId: "C", platz: 1 }], [{ awardId: "mvp", playerId: "p1", stufe: 2, teamId: "A" }, { awardId: "mip", playerId: "p2", stufe: 1, teamId: "B" }]),
        // C steigt auf, A steigt ab: Gold in Liga 1 fuer C, Gold in Liga 2 fuer A. Die Serie von A in Liga 1 ist damit zu Ende.
        snapshot(3, { C: "liga1", B: "liga1", A: "liga2" }, [{ disziplinId: "d1", liga: 1, teamId: "C", platz: 1 }, { disziplinId: "d1", liga: 2, teamId: "A", platz: 1 }]),
      ],
    },
    teams: [{ teamId: "A", name: "Team A", shortCode: "A" }, { teamId: "B", name: "Team B", shortCode: "B" }, { teamId: "C", name: "Team C", shortCode: "C" }],
    rosters: [{ playerId: "p1", teamId: "A", salary: 1 }],
    players: [{ id: "p1", ovr: 66, rating: 66 }],
    disciplines: [{ id: "d1", name: "Kraft", category: "power", displayOrder: 1 }],
    transferHistory: [],
  } as unknown as GameState;
}

describe("Medaillenspiegel je Liga", () => {
  const gs = spielstand();

  it("in den Spiegel einer Liga zaehlen nur Medaillen aus Saisons, die das Team in dieser Liga gespielt hat", () => {
    const l1 = baueMedaillenSpiegel(gs, 1);
    const l2 = baueMedaillenSpiegel(gs, 2);
    expect(l1.find((z) => z.teamId === "A")!.summe).toEqual({ gold: 2, silber: 0, bronze: 0 });
    expect(l1.find((z) => z.teamId === "C")!.summe).toEqual({ gold: 1, silber: 0, bronze: 0 });
    expect(l2.find((z) => z.teamId === "A")!.summe).toEqual({ gold: 1, silber: 0, bronze: 0 });
    expect(l2.find((z) => z.teamId === "C")!.summe).toEqual({ gold: 2, silber: 0, bronze: 0 });
    // A in Liga 1 hat 2 Gold, in Liga 2 eines: die Liga-2-Medaille steht nicht im Liga-1-Spiegel.
    expect(l1[0]!.teamId).toBe("A");
  });

  it("Spieler-Awards zaehlen fuer das Team der Vergabe", () => {
    expect(baueMedaillenSpiegel(gs, 1).find((z) => z.teamId === "A")!.spielerAwards).toBe(2);
    expect(baueMedaillenSpiegel(gs, 1).find((z) => z.teamId === "B")!.spielerAwards).toBe(1);
  });

  it("Teamprofil: 20 feste Zeilen je Disziplin, ein Streifenfeld je Saison", () => {
    const t = baueTeamMedaillen(gs, "A");
    expect(t.zeilen).toHaveLength(1);
    expect(t.zeilen[0]!.streifen).toHaveLength(3);
    expect(t.summe.l1.gold).toBe(2);
    expect(t.summe.l2.gold).toBe(1);
    expect(t.meisterschalen).toEqual({ l1: 2, l2: 0 });
  });
});

describe("Medaillen je Disziplin", () => {
  it("Liga 1 und Liga 2 getrennt, gewichtete Punkte 10/6/2 und 5/3/1, Gold-Serie nur innerhalb einer Liga", () => {
    const sp = baueDisziplinSpiegel(spielstand(), "d1")!;
    const a = sp.zeilen.find((z) => z.teamId === "A")!;
    expect(a.l1.gold).toBe(2);
    expect(a.l2.gold).toBe(1);
    expect(a.punkte).toBe(2 * 10 + 1 * 5);
    expect(a.serie).toBe(2);
    const c = sp.zeilen.find((z) => z.teamId === "C")!;
    // C: Gold in Liga 2 (S1, S2), danach Aufstieg und Gold in Liga 1: die Serie reisst am Liga-Wechsel.
    expect(c.serie).toBe(2);
    expect(c.l1.gold).toBe(1);
    expect(sp.rekord.gold1!.teamId).toBe("A");
    expect(sp.rekord.gold2!.teamId).toBe("C");
    expect(sp.siegerliste).toHaveLength(3);
  });

  it("die Gewichtung ist reine Anzeige: Gold in Liga 2 liegt knapp unter Silber in Liga 1", () => {
    expect(gewichtetePunkte({ gold: 0, silber: 0, bronze: 0 }, { gold: 1, silber: 0, bronze: 0 })).toBe(5);
    expect(gewichtetePunkte({ gold: 0, silber: 1, bronze: 0 }, { gold: 0, silber: 0, bronze: 0 })).toBe(6);
  });
});

describe("Team-Historie je Liga und Spieler-Historie", () => {
  it("ein Auf- und Absteiger steht in beiden Tabellen, jeweils mit seinen Saisons dort; Sortierung nach Ø Punkte", () => {
    const row = (teamId: string, tiers: string[], punkte: number[]): AllTimeTableRow =>
      ({
        teamId,
        teamCode: teamId,
        teamName: teamId,
        seasons: tiers.map((t, i) => ({ seasonId: `season-${i + 1}`, seasonLabel: `S${i + 1}`, isLive: false, rank: i + 1, leagueTier: t, points: punkte[i]!, marketValue: 100 + i, cash: 10 })),
        mwNow: 102,
        cashNow: 10,
      }) as unknown as AllTimeTableRow;
    const rows = [row("A", ["liga1", "liga1", "liga2"], [90, 70, 50]), row("B", ["liga1", "liga1", "liga1"], [60, 60, 60])];
    const l1 = baueTeamHistorieJeLiga(rows, 1);
    expect(l1.map((z) => z.teamId)).toEqual(["A", "B"]);
    const a1 = l1.find((z) => z.teamId === "A")!;
    expect(a1.saisons).toHaveLength(2);
    expect(a1.schnitt).toBe(80);
    expect(a1.platz1).toBe(1);
    expect(a1.platz2).toBe(1);
    expect(a1.andereLiga).toEqual(["S3"]);
    const a2 = baueTeamHistorieJeLiga(rows, 2).find((z) => z.teamId === "A")!;
    expect(a2.schnitt).toBe(50);
    expect(a2.vermoegen).toBe(112);
    expect(baueTeamHistorieJeLiga(rows, 2).some((z) => z.teamId === "B")).toBe(false);
  });

  it("Spieler-Historie ohne Liga-Trennung: Ø PP je abgeschlossener Saison, Tagesbester, Awards", () => {
    const z = baueSpielerHistorie(spielstand());
    const pia = z.find((s) => s.playerId === "p1")!;
    expect(pia.saisons).toHaveLength(3);
    expect(pia.ppGesamt).toBe(61 + 62 + 63);
    expect(pia.schnitt).toBe(62);
    expect(pia.tagesbester).toBe(1 + 2 + 3);
    expect(pia.awards).toEqual({ gold: 1, silber: 1, bronze: 0 });
    expect(z[0]!.playerId).toBe("p1");
  });
});

describe("Achievements und Ansichten", () => {
  it("Achievements: Stufen, Zaehler, Laufbahn, Mit dem Team", () => {
    const a = baueAchievements(spielstand(), "p1");
    expect(a.hatVergabe).toBe(true);
    expect(a.gesamt).toEqual({ gold: 1, silber: 1, bronze: 0 });
    expect(a.gruppen[0]!.awardId).toBe("mvp");
    expect(a.gruppen[0]!.besteStufe).toBe(1);
    expect(a.tagesbester).toBe(6);
    expect(a.laufbahn.map((z) => z.saison)).toEqual(["S3", "S2", "S1"]);
    expect(a.mitDemTeam.gold).toBeGreaterThanOrEqual(0);
  });

  it("ohne Vergabe: leerer Zustand statt „nichts gewonnen“", () => {
    const gs = spielstand();
    gs.seasonState.seasonSnapshots = [];
    const a = baueAchievements(gs, "p1");
    expect(a.hatVergabe).toBe(false);
    const html = renderToStaticMarkup(<TabAchievements data={{ achievements: a } as unknown as PlayerDetailDrawerData} />);
    expect(html).toContain("Noch keine Vergabe");
    expect(html).toContain("MVP der Saison");
  });

  it("Achievements rendert Embleme mit Stufe und Zaehler", () => {
    const html = renderToStaticMarkup(<TabAchievements data={{ achievements: baueAchievements(spielstand(), "p1") } as unknown as PlayerDetailDrawerData} />);
    expect(html).toContain("/sprites/awards/mvp-gold.png");
    expect(html).toContain('data-testid="achievement-mvp"');
    // eine grosse Karte je Award und Stufe, mit Zaehler bei mehrfachem Gewinn; Leiste und PP je Saison nach Farbe stehen da
    expect(baueAchievements(spielstand(), "p1").karten.map((k) => `${k.awardId}:${k.stufe}:${k.n}`)).toEqual(["mvp:1:1", "mvp:2:1"]);
    expect(html).toContain('data-testid="achievements-leiste"');
    expect(html).toContain('data-testid="achievements-pp-farbe"');
    expect(html).not.toContain("Noch keine Vergabe");
  });

  it("Medaillen im Teamprofil rendern: Zaehlstreifen, Spiegel, leerer Zustand ohne Saison", () => {
    const html = renderToStaticMarkup(<TeamMedaillen gameState={spielstand()} teamId="A" />);
    expect(html).toContain('data-testid="medaillen-zaehlstreifen"');
    expect(html).toContain('data-testid="spiegel-zeile-A"');
    const leer = spielstand();
    leer.seasonState.seasonSnapshots = [];
    expect(renderToStaticMarkup(<TeamMedaillen gameState={leer} teamId="A" />)).toContain("Noch keine Medaille vergeben");
  });
});
