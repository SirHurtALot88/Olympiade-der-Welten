import { describe, expect, it } from "vitest";

import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { baueFinanzVergleich } from "@/lib/finance/finanz-vergleich";
import { nebelKasseSaisonKonflikt, nebelKasseFuerBrowser, nebelKasseFuerSnapshots, nebelKasseFuerZeilen, uebernehmeServerKassen } from "@/lib/finance/nebel-kasse-filter";
import { FRANKY_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { RAMONA_OWNER_ID } from "@/lib/foundation/team-delegation";
import { kasseSpanne, kasseStufenwert } from "@/lib/foundation/team-seiten-ansichten";

const WAHR: Record<string, number> = { CHR: 123.4, FRA: 88.8, RAM: 51.2, K1: 140.1, K2: 140.9 };

function team(teamId: string, cash: number): Team {
  return { teamId, shortCode: teamId, name: teamId, budget: 100, cash, identityId: teamId, humanControlled: false, rosterLimit: 12 };
}
function zustand(nebelAus = false): GameState {
  const ctrl = (teamId: string, ownerId: string) => ({ teamId, controlMode: "manual", ownerId, ownerSlot: ownerId });
  const snapRow = (teamId: string, c: number) => ({ teamId, cashEnd: c, cashTotal: c + 1, cashFc: c + 2 });
  const ids = Object.keys(WAHR);
  const logs = (seasonId: string) => ids.map((teamId) => ({ seasonId, teamId, cashDelta: WAHR[teamId]! / 10 }));
  return {
    season: { id: "season-2" },
    teams: ids.map((id) => team(id, WAHR[id]!)),
    seasonState: {
      teamControlSettings: { CHR: ctrl("CHR", "user_local"), FRA: ctrl("FRA", FRANKY_OWNER_ID), RAM: ctrl("RAM", RAMONA_OWNER_ID) },
      spieltagFinanzen: [...logs("season-1"), ...logs("season-2")],
      sponsorPayoutLogs: logs("season-2"),
      marketingStand: Object.fromEntries(ids.map((id) => [id, { seasonId: "season-2", kaderHash: "h", berechnetAmSpieltag: 1, ansKasse: WAHR[id]! / 7, moralOhne: {}, leistungPerz: {}, moralZuschlag: {} }])),
      standings: Object.fromEntries(ids.map((id) => [id, { rank: 1, points: 1, cashFc: WAHR[id], cashTotal: WAHR[id]! + 3, guv: 4.4, guvPosten: [{ x: 1 }] }])),
      seasonSnapshots: [
        { seasonId: "season-1", finalStandings: ids.map((id) => snapRow(id, WAHR[id]!)), teamSnapshots: ids.map((id) => snapRow(id, WAHR[id]!)) },
        { seasonId: "season-2", finalStandings: ids.map((id) => snapRow(id, WAHR[id]! + 0.5)), teamSnapshots: ids.map((id) => snapRow(id, WAHR[id]! + 0.5)) },
      ],
    },
    transferHistory: [{ netCashImpact: -12.3 }],
    scenarioMeta: nebelAus ? { scoutingNebelAus: true } : {},
    rosters: [],
    players: [],
  } as unknown as GameState;
}
const text = (v: unknown) => JSON.stringify(v);
const VERBOTEN = ["88.8", "51.2", "140.1", "140.9", "14.01", "14.09", "8.88", "5.12", "89.3", "51.7", "141.4", "91.8"];

describe("Nebel-Kasse Schritt 2 und 3", () => {
  it("Manager A bekommt keine exakte Kasse von B (alle Felder); eigene Kasse exakt", () => {
    const aus = nebelKasseFuerBrowser(zustand(), "user_local");
    expect(aus.teams.find((t) => t.teamId === "CHR")!.cash).toBe(123.4);
    expect(aus.teams.find((t) => t.teamId === "FRA")!.cash).toBe(kasseStufenwert(88.8, "FRA", "season-2"));
    const fremd = { teams: aus.teams.filter((t) => t.teamId !== "CHR"), s: { ...aus.seasonState, teamControlSettings: undefined, seasonSnapshots: aus.seasonState.seasonSnapshots!.filter((s) => s.seasonId === "season-2") } };
    const t = text({ ...fremd, s: { ...fremd.s, spieltagFinanzen: aus.seasonState.spieltagFinanzen!.filter((z) => z.teamId !== "CHR" && z.seasonId === "season-2") } });
    for (const w of VERBOTEN) expect(t).not.toContain(w);
    // eigene Zeilen bleiben vollstaendig
    expect(aus.seasonState.spieltagFinanzen!.filter((z) => z.teamId === "CHR")).toHaveLength(2);
    expect(aus.seasonState.sponsorPayoutLogs!.map((z) => z.teamId)).toEqual(["CHR"]);
  });

  it("gibt nur die Ränge des eigenen Teams mit, gerechnet auf den exakten Kassen", () => {
    const z = zustand();
    const kader = Object.keys(WAHR).map((teamId) => ({ id: `r-${teamId}`, teamId, playerId: `p-${teamId}`, salary: 10 }));
    const aus = nebelKasseFuerBrowser(
      { ...z, disciplines: [], rosters: kader, seasonState: { ...z.seasonState, seasonSnapshots: [], standings: {} } } as unknown as GameState,
      "user_local",
    );
    // K1 (140,1) und K2 (140,9) haben mehr Kasse als CHR; bei gleichem Gehalt ist auch CHRs Gehaltsquote die drittbeste.
    expect(aus.nebelKasse!.raenge).toEqual({ CHR: { gehaltsquote: 3, cashPuffer: 3, kasse: 3 } });
    const marke = text(aus.nebelKasse);
    for (const w of VERBOTEN) expect(marke).not.toContain(w);
  });

  it("abgeschlossene Saison und Transfersummen bleiben exakt", () => {
    const aus = nebelKasseFuerBrowser(zustand(), "user_local");
    expect(aus.seasonState.seasonSnapshots![0]!.finalStandings.find((r) => r.teamId === "FRA")!.cashEnd).toBe(88.8);
    expect(aus.seasonState.spieltagFinanzen!.filter((z) => z.seasonId === "season-1")).toHaveLength(5);
    expect(aus.transferHistory![0]!.netCashImpact).toBe(-12.3);
    expect(aus.teams.find((t) => t.teamId === "K1")!.budget).toBe(100);
  });

  it("Nebel aus: alles exakt, unveraendert", () => {
    const z = zustand(true);
    expect(nebelKasseFuerBrowser(z, "user_local")).toBe(z);
  });

  it("drei Menschen sehen je getrennt nur die eigene Kasse exakt", () => {
    for (const [owner, id] of [["user_local", "CHR"], [FRANKY_OWNER_ID, "FRA"], [RAMONA_OWNER_ID, "RAM"]] as const) {
      const aus = nebelKasseFuerBrowser(zustand(), owner);
      for (const t of aus.teams) {
        if (t.teamId === id) expect(t.cash).toBe(WAHR[id]);
        else expect(t.cash).toBe(kasseStufenwert(WAHR[t.teamId]!, t.teamId, "season-2"));
      }
    }
  });

  it("Slice macht aus der Stufenzahl dieselbe Spanne wie aus dem wahren Wert", () => {
    const aus = nebelKasseFuerBrowser(zustand(), "user_local");
    const v = baueFinanzVergleich(aus, "user_local");
    for (const id of ["FRA", "RAM", "K1", "K2"]) expect(v.byTeamId.get(id)!.kasse!.spanne).toEqual(kasseSpanne(WAHR[id]!, id, "season-2"));
    expect(v.byTeamId.get("CHR")!.kasse!.wert).toBe(123.4);
    expect(baueFinanzVergleich(aus, "user_local", { vergangenheit: true }).byTeamId.get("K1")!.kasse!.exakt).toBe(true);
  });

  it("Round-Trip GET -> PUT laesst alle Serverkassen bitgleich", () => {
    for (const owner of ["user_local", FRANKY_OWNER_ID, RAMONA_OWNER_ID]) {
      const server = zustand();
      const client = JSON.parse(JSON.stringify(nebelKasseFuerBrowser(server, owner))) as GameState;
      const zurueck = uebernehmeServerKassen(client, server, owner);
      expect(zurueck).toEqual(server);
      expect(JSON.stringify(zurueck)).toBe(JSON.stringify(server));
    }
  });

  it("Client kann fremde Kassen nicht schreiben, eigene schon", () => {
    const server = zustand();
    const client = JSON.parse(JSON.stringify(server)) as GameState;
    client.teams.find((t) => t.teamId === "K1")!.cash = 999;
    client.teams.find((t) => t.teamId === "CHR")!.cash = 77;
    client.seasonState.seasonSnapshots![1]!.finalStandings.find((r) => r.teamId === "K1")!.cashEnd = 5;
    const zurueck = uebernehmeServerKassen(client, server, "user_local");
    expect(zurueck.teams.find((t) => t.teamId === "K1")!.cash).toBe(140.1);
    expect(zurueck.teams.find((t) => t.teamId === "CHR")!.cash).toBe(77);
    expect(zurueck.seasonState.seasonSnapshots![1]!.finalStandings.find((r) => r.teamId === "K1")!.cashEnd).toBe(140.6);
  });

  it("Feeds: der Ersteller des Spielstands sieht sein Team auf dem Standard-Platz exakt", () => {
    const z = zustand();
    const zeilen = [{ teamId: "K1", cash: 140.1 }, { teamId: "CHR", cash: 123.4 }];
    expect(nebelKasseFuerZeilen(zeilen, z, FRANKY_OWNER_ID, "season-2")[1]!.cash).not.toBe(123.4);
    expect(nebelKasseFuerZeilen(zeilen, z, FRANKY_OWNER_ID, "season-2", FRANKY_OWNER_ID)[1]).toBe(zeilen[1]);
  });

  it("Feeds: fremde Zeilen der laufenden Saison als Stufe, Vergangenheit exakt", () => {
    const z = zustand();
    const zeilen = [{ teamId: "K1", cash: 140.1, cashFc: 150.2, cashTotal: 160.3, guv: 4.4, guvPosten: [1] }, { teamId: "CHR", cash: 123.4 }];
    const neu = nebelKasseFuerZeilen(zeilen, z, "user_local", "season-2");
    expect(neu[0]!.cash).toBe(kasseStufenwert(140.1, "K1", "season-2"));
    expect(neu[0]!.guvPosten).toBeNull();
    expect(neu[1]).toBe(zeilen[1]);
    expect(nebelKasseFuerZeilen(zeilen, z, "user_local", "season-1")).toBe(zeilen);
    expect(nebelKasseFuerZeilen(zeilen, zustand(true), "user_local", "season-2")).toBe(zeilen);
    const snaps = nebelKasseFuerSnapshots(z.seasonState.seasonSnapshots!, z, "user_local");
    expect(snaps[0]).toBe(z.seasonState.seasonSnapshots![0]);
    expect(text(snaps[1])).not.toContain("141.4");
  });

  it("Vorstandsziele und -vertrauen fremder Teams gehoeren dem Server (PUT stellt sie wieder her)", () => {
    const server = zustand();
    server.seasonState.teamSeasonObjectives = [
      { seasonId: "season-2", teamId: "CHR", objectiveId: "a", status: "at_risk" },
      { seasonId: "season-2", teamId: "K1", objectiveId: "b", status: "at_risk" },
      { seasonId: "season-1", teamId: "K1", objectiveId: "c", status: "failed" },
    ] as never;
    server.seasonState.boardConfidence = { CHR: { v: 1 }, K1: { v: 2, pressureMomentum: 3 } } as never;
    const client = JSON.parse(JSON.stringify(nebelKasseFuerBrowser(server, "user_local"))) as GameState;
    client.seasonState.teamSeasonObjectives![1]!.status = "completed";
    client.seasonState.teamSeasonObjectives![0]!.status = "completed";
    (client.seasonState.boardConfidence as never as Record<string, { v: number }>).K1!.v = 99;
    const zurueck = uebernehmeServerKassen(client, server, "user_local");
    expect(zurueck.seasonState.teamSeasonObjectives![1]).toEqual(server.seasonState.teamSeasonObjectives![1]);
    expect(zurueck.seasonState.teamSeasonObjectives![0]!.status).toBe("completed");
    expect(zurueck.seasonState.boardConfidence).toEqual(server.seasonState.boardConfidence);
  });

  it("Marker schuetzt auch nach Besitzwechsel auf dem Server; andere Saison ist ein Konflikt", () => {
    const server = zustand();
    const client = JSON.parse(JSON.stringify(nebelKasseFuerBrowser(server, "user_local"))) as GameState;
    // Server gibt K1 inzwischen an Chris: der Client hat aber nur die Stufenzahl.
    (server.seasonState.teamControlSettings as Record<string, unknown>).K1 = { teamId: "K1", controlMode: "manual", ownerId: "user_local", ownerSlot: "user_local" };
    const zurueck = uebernehmeServerKassen(client, server, "user_local");
    expect(zurueck.teams.find((t) => t.teamId === "K1")!.cash).toBe(140.1);
    expect(nebelKasseSaisonKonflikt(client, server)).toBe(false);
    expect(nebelKasseSaisonKonflikt({ nebelKasse: { seasonId: "season-1", teamIds: ["K1"] } }, server)).toBe(true);
  });

  it("Anzeige: Team im Marker ist nie exakt, auch wenn die Sitzung ein anderes Besitzer-Bild hat", () => {
    const aus = nebelKasseFuerBrowser(zustand(), "user_local");
    const v = baueFinanzVergleich(aus, FRANKY_OWNER_ID);
    expect(v.byTeamId.get("FRA")!.kasse!.exakt).toBe(false);
  });
});

import { nebelKasseFuerAntwort } from "@/lib/finance/nebel-kasse-filter";
import { ergaenzeVorstandsStaende } from "@/lib/board/vorstand-staende-ergaenzen";

describe("Nebel-Kasse: KI-Antworten und Vorstandsstaende neuer Spiele", () => {
  it("Antwort der KI-Routen: Kasse fremder Teams als Stufe, eigene exakt", () => {
    const antwort = { teams: [{ teamId: "CHR", cashBefore: 123.4, cashAfter: 120.1 }, { teamId: "K1", cashBefore: 140.1, cashAfter: 130.9, candidates: [{ cashAfter: 131.5, cost: 9.2 }] }] };
    const neu = nebelKasseFuerAntwort(antwort, zustand(), "user_local");
    expect(neu.teams[0]).toBe(antwort.teams[0]);
    expect(neu.teams[1]!.cashBefore).toBe(kasseStufenwert(140.1, "K1", "season-2"));
    expect(neu.teams[1]!.candidates[0]!.cashAfter).toBe(kasseStufenwert(131.5, "K1", "season-2"));
    expect(neu.teams[1]!.candidates[0]!.cost).toBe(9.2);
    expect(nebelKasseFuerAntwort(antwort, zustand(true), "user_local")).toBe(antwort);
  });

  it("Ohne Ziele und Vertrauen: ergaenzeVorstandsStaende ruehrt vorhandene nicht an, ergaenzt nur fehlende", () => {
    const z = zustand();
    // alles vorhanden: gleiche Referenz
    z.seasonState.teamSeasonObjectives = z.teams.map((t) => ({ seasonId: "season-2", teamId: t.teamId, objectiveId: "x" })) as never;
    z.seasonState.boardConfidence = Object.fromEntries(z.teams.map((t) => [t.teamId, 50])) as never;
    expect(ergaenzeVorstandsStaende(z)).toBe(z);
  });
});
