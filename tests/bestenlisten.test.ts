import { archivNachNeuladen } from "@/lib/foundation/tabs/use-season-archive-load";
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import {
  addierePlaetze,
  awardPunkte,
  spielerMedaillenPunkte,
  teamMedaillenPunkte,
  unbekanntePlaetze,
  zaehleSpielerPlatz,
  zaehleTeamPlatz,
  leerePlaetze,
  leereTeamPlaetze,
} from "@/lib/foundation/medaillen-punkte";
import { baueSpielerBestenliste } from "@/lib/foundation/bestenlisten/spieler-modell";
import { baueTeamBestenliste, summiereTeam } from "@/lib/foundation/bestenlisten/team-modell";
import { mitRang, type BlRekordZeile } from "@/lib/foundation/bestenlisten/rekorde-modell";

describe("Medaillenpunkte Spieler", () => {
  it("zählt jeden Einsatz einmal, in seiner besten Stufe", () => {
    const p = leerePlaetze();
    for (const platz of [1, 2, 3, 4, 10, 11, 25, 26, 50, 51]) zaehleSpielerPlatz(p, platz);
    expect(p).toEqual({ gold: 1, silber: 1, bronze: 1, top10: 5, top25: 7, top50: 9 });
    // 5 + 3 + 1 + 2×0,5 + 2×0,2 + 2×0,1
    expect(spielerMedaillenPunkte(p)).toBe(10.6);
  });

  it("gibt ohne feine Zähler nur die Medaillen und hält unbekannt von null getrennt", () => {
    const alt = { ...unbekanntePlaetze(), gold: 3 };
    expect(spielerMedaillenPunkte(alt)).toBe(15);
    expect(addierePlaetze(unbekanntePlaetze(), unbekanntePlaetze()).silber).toBeNull();
    expect(addierePlaetze(alt, { ...leerePlaetze(), silber: 2 }).silber).toBe(2);
  });
});

describe("Medaillenpunkte Teams und Awards", () => {
  it("nutzt die engeren Stufen Top 5, 10 und 20", () => {
    const p = leereTeamPlaetze();
    for (const platz of [1, 2, 3, 5, 6, 10, 11, 20, 21]) zaehleTeamPlatz(p, platz);
    expect(p).toEqual({ gold: 1, silber: 1, bronze: 1, top5: 4, top10: 6, top20: 8 });
    expect(teamMedaillenPunkte(p)).toBe(10.1);
  });

  it("vergibt Award-Punkte nur an den Sieger, beim All-Star-Team an alle drei", () => {
    expect(awardPunkte("mvp", 1)).toBe(10);
    expect(awardPunkte("pow", 1)).toBe(5);
    expect(awardPunkte("mip", 1)).toBe(5);
    expect(awardPunkte("allstar", 1)).toBe(3);
    expect(awardPunkte("allstar", 2)).toBe(3);
    expect(awardPunkte("allstar", 3)).toBe(3);
    expect(awardPunkte("mvp", 2)).toBe(0);
    expect(awardPunkte("mvp", 2)).toBe(0);
    expect(awardPunkte("rookie", 1)).toBe(0);
  });
});

/* -------------------------------------------------------------------------------------- Liga-Trennung */

const team = (teamId: string) => ({ teamId, name: teamId, shortCode: teamId, logoPath: null, humanControlled: false });
const stand = (teamId: string, liga: 1 | 2, rang: number, punkte: number) => ({ teamId, rank: rang, points: punkte, leagueTier: liga === 1 ? "liga1" : "liga2", isGold: rang === 1 && liga === 1 });
const zeile = (playerId: string, teamId: string, pp: number, laufbahn: Record<string, number>) => ({
  playerId,
  playerName: playerId,
  teamId,
  appearances: laufbahn.starts,
  totalContribution: pp,
  disciplineBreakdown: [{ disciplineId: "d1", disciplineName: "D1", appearances: laufbahn.starts, totalContribution: pp, laufbahn }],
});

function spielstand(): GameState {
  const zaehler = (siege: number, rest = 0) => ({ starts: 2, siege, silber: rest, bronze: 0, top10: siege + rest, top25: siege + rest, top50: siege + rest });
  const snapshot = (nr: number, ligaA: 1 | 2, ligaB: 1 | 2) => ({
    seasonId: `season-${nr}`,
    seasonName: `S${nr}`,
    archivedAt: "",
    finalStandings: [stand("A", ligaA, ligaA === 1 ? 1 : 1, 10 * nr), stand("B", ligaB, ligaA === ligaB ? 2 : 1, 5 * nr)],
    playerPerformances: [zeile("p1", "A", 7, zaehler(1)), zeile("p2", "B", 3, zaehler(0, 1))],
  });
  return {
    season: { id: "season-3", matchdayIds: ["m1"] },
    teams: [team("A"), team("B")],
    players: [],
    rosters: [],
    disciplines: [{ id: "d1", name: "D1", category: "power", playerCount: 5 }],
    transferHistory: [],
    playerLifecycle: [],
    seasonState: {
      // S1: A in Liga 1, B in Liga 2. S2: beide in Liga 1. Heute: A abgestiegen.
      seasonSnapshots: [snapshot(1, 1, 2), snapshot(2, 1, 1)],
      leagueByTeamId: { A: "liga2", B: "liga1" },
      standings: {},
      matchdayResults: [],
      disciplineResults: [],
    },
  } as unknown as GameState;
}

describe("ewige Teamtabelle je Liga", () => {
  it("zählt je Liga nur die Saisons in dieser Liga, PP und Medaillen über beide", () => {
    const modell = baueTeamBestenliste(spielstand());
    const b = modell.teams.find((t) => t.teamId === "B")!;
    const liga1 = summiereTeam(b, 1, 0);
    const liga2 = summiereTeam(b, 2, 0);
    expect([liga1.saisons, liga1.punkte]).toEqual([1, 10]);
    expect([liga2.saisons, liga2.punkte]).toEqual([1, 5]);
    expect(liga1.pp).toBe(liga2.pp);
    expect(liga1.plaetze).toEqual(liga2.plaetze);
    expect(liga2.aufstiege).toBe(1);
    const a = modell.teams.find((t) => t.teamId === "A")!;
    expect(summiereTeam(a, 1, 0).abstiege).toBe(1);
    expect(summiereTeam(a, 2, 0).saisons).toBe(0);
  });
});

describe("Spielerwertung über Saisons", () => {
  it("summiert Einsätze, PP und Plätze je Saison", () => {
    const modell = baueSpielerBestenliste(spielstand());
    const p1 = modell.spieler.find((s) => s.playerId === "p1")!;
    expect([p1.e, p1.pp, p1.plaetze.gold, p1.saisons.length]).toEqual([4, 14, 2, 2]);
    expect(p1.punkte).toBe(10);
  });

  it("führt ein früheres Leben als eigenen Eintrag", () => {
    const gs = spielstand();
    (gs as unknown as { playerLifecycle: unknown[] }).playerLifecycle = [{ playerId: "p1", leben: 2, fruehere: [{ leben: 1, saison: 1, alterEnde: 39, teamId: "A", staerke: 50 }] }];
    const eintraege = baueSpielerBestenliste(gs).spieler.filter((s) => s.playerId === "p1");
    expect(eintraege.map((s) => [s.leben, s.saisons.map((x) => x.nr), s.status])).toEqual([
      [1, [1], "beendet"],
      [2, [2], "vereinslos"],
    ]);
  });
});

describe("Saisonarchiv nach erneutem Laden", () => {
  const snapshots = [{ seasonId: "season-1" }] as never[];
  const gemerkt = { key: "a", snapshots };
  it("setzt das geholte Archiv wieder ein, wenn der Spielstand kompakt neu geladen wurde", () => {
    expect(archivNachNeuladen({ key: "a", gemerkt, seasonSnapshots: [] })).toBe(snapshots);
  });
  it("lässt einen gefüllten Stand und fremde Spielstände in Ruhe", () => {
    expect(archivNachNeuladen({ key: "a", gemerkt, seasonSnapshots: snapshots })).toBeNull();
    expect(archivNachNeuladen({ key: "b", gemerkt, seasonSnapshots: [] })).toBeNull();
    expect(archivNachNeuladen({ key: "a", gemerkt: null, seasonSnapshots: [] })).toBeNull();
  });
});

describe("Rekorde: Gleichstände", () => {
  const zeile = (name: string, wert: number, anzeige: string): BlRekordZeile => ({ key: name, playerId: null, teamId: null, name, zusatz: "", wert, anzeige });

  it("gibt gleichen Werten denselben Rang und zählt danach weiter", () => {
    const liste = mitRang([zeile("a", 5, "5,0 PP"), zeile("b", 4.8, "4,8 PP"), zeile("c", 4.8, "4,8 PP"), zeile("d", 4, "4,0 PP")]);
    expect(liste.map((x) => x.rang)).toEqual([1, 2, 2, 4]);
    expect(liste.map((x) => x.anzeige)).toEqual(["5,0 PP", "4,8 PP", "4,8 PP", "4,0 PP"]);
  });

  it("zeigt eine Nachkommastelle mehr, wenn verschiedene Werte gleich aussehen", () => {
    const liste = mitRang([zeile("a", 4.83, "4,8 PP"), zeile("b", 4.81, "4,8 PP"), zeile("c", 4.78, "4,8 PP")]);
    expect(liste.map((x) => x.rang)).toEqual([1, 2, 3]);
    expect(liste.map((x) => x.anzeige)).toEqual(["4,83 PP", "4,81 PP", "4,78 PP"]);
  });
});
