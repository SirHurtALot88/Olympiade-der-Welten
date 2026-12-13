import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { istMehrspielerSchutzAktiv, uebernehmeFremdeTeamsVomServer } from "@/lib/foundation/fremde-teams-schutz";

function team(teamId: string, name: string) {
  return { teamId, shortCode: teamId, name, budget: 100, cash: 80, identityId: teamId, humanControlled: true };
}

function zustand(opts: { name: (t: string) => string; spielerName: (id: string) => string; lineup: (t: string) => string }): GameState {
  const ids = ["T1", "T2", "T3"];
  return {
    teams: ids.map((t) => team(t, opts.name(t))),
    teamIdentities: ids.map((t) => ({ teamId: t, name: opts.name(t) })),
    players: ids.map((t) => ({ id: `p-${t}`, name: opts.spielerName(`p-${t}`), trainingMode: "mittel" })),
    rosters: ids.map((t) => ({ id: `r-${t}`, teamId: t, playerId: `p-${t}` })),
    contracts: [],
    transferListings: [],
    season: { id: "s1" },
    matchdayState: {},
    seasonState: {
      standings: {},
      teamControlSettings: {
        T1: { teamId: "T1", controlMode: "manual", ownerId: "user_local", ownerSlot: "user" },
        T2: { teamId: "T2", controlMode: "manual", ownerId: "franky_local", ownerSlot: "franky_local" },
        T3: { teamId: "T3", controlMode: "ai", ownerId: "ai", ownerSlot: "ai" },
      },
      lineupDrafts: ids.map((t) => ({ lineupId: `l-${t}`, teamId: t, note: opts.lineup(t) })),
      formCardPlans: ids.map((t) => ({ teamId: t, plan: opts.lineup(t) })),
      boardConfidence: Object.fromEntries(ids.map((t) => [t, { teamId: t, wert: opts.lineup(t) }])),
      inboxGelesen: { user_local: [opts.lineup("a")], franky_local: [opts.lineup("b")] },
    },
    merkliste: [
      { ownerId: "user_local", ziel: opts.lineup("m1") },
      { ownerId: "franky_local", ziel: opts.lineup("m2") },
    ],
  } as unknown as GameState;
}

const server = () => zustand({ name: (t) => `${t} Server`, spielerName: (id) => `${id} Server`, lineup: (t) => `${t}-server` });
const client = () => zustand({ name: (t) => `${t} Browser`, spielerName: (id) => `${id} Browser`, lineup: (t) => `${t}-browser` });

describe("uebernehmeFremdeTeamsVomServer", () => {
  it("uebernimmt das eigene Team aus dem Browser, alles Fremde vom Server", () => {
    const aus = uebernehmeFremdeTeamsVomServer(client(), server(), "user_local", true);
    expect(aus.teams.map((t) => t.name)).toEqual(["T1 Browser", "T2 Server", "T3 Server"]);
    expect(aus.players.map((p) => p.name)).toEqual(["p-T1 Browser", "p-T2 Server", "p-T3 Server"]);
    const lineups = aus.seasonState.lineupDrafts as unknown as Array<{ teamId: string; note: string }>;
    expect(lineups.map((l) => l.note)).toEqual(["T1-browser", "T2-server", "T3-server"]);
    const plaene = aus.seasonState.formCardPlans as unknown as Array<{ plan: string }>;
    expect(plaene.map((l) => l.plan)).toEqual(["T1-browser", "T2-server", "T3-server"]);
    const vorstand = aus.seasonState.boardConfidence as unknown as Record<string, { wert: string }>;
    expect(vorstand.T1.wert).toBe("T1-browser");
    expect(vorstand.T2.wert).toBe("T2-server");
    expect(vorstand.T3.wert).toBe("T3-server");
  });

  it("KI-Team kommt nie aus dem Browser, auch nicht fuer den Besitzer", () => {
    const aus = uebernehmeFremdeTeamsVomServer(client(), server(), "user_local", true);
    expect(aus.teams.find((t) => t.teamId === "T3")?.name).toBe("T3 Server");
  });

  it("Besitz-getrennte Records und Merkliste: nur der eigene Besitzer aus dem Browser", () => {
    const aus = uebernehmeFremdeTeamsVomServer(client(), server(), "user_local", true);
    expect(aus.seasonState.inboxGelesen).toEqual({ user_local: ["a-browser"], franky_local: ["b-server"] });
    expect((aus.merkliste as unknown as Array<{ ziel: string }>).map((m) => m.ziel)).toEqual(["m1-browser", "m2-server"]);
  });

  it("ein veralteter Blob kann fremde Spieler nicht auf den eigenen Kader ziehen", () => {
    const c = client();
    c.rosters = [...c.rosters, { id: "r-x", teamId: "T1", playerId: "p-T2" } as GameState["rosters"][number]];
    const aus = uebernehmeFremdeTeamsVomServer(c, server(), "user_local", true);
    expect(aus.rosters.filter((r) => r.playerId === "p-T2").map((r) => r.teamId)).toEqual(["T2"]);
  });

  it("fehlende fremde Zeilen im Browser kommen vom Server zurueck", () => {
    const c = client();
    c.teams = c.teams.filter((t) => t.teamId !== "T2");
    c.rosters = c.rosters.filter((r) => r.teamId !== "T2");
    const aus = uebernehmeFremdeTeamsVomServer(c, server(), "user_local", true);
    expect(aus.teams.map((t) => t.teamId).sort()).toEqual(["T1", "T2", "T3"]);
    expect(aus.rosters.some((r) => r.teamId === "T2")).toBe(true);
  });

  it("Offline bzw. ohne Sitzung bleibt der Blob unveraendert", () => {
    const c = client();
    expect(uebernehmeFremdeTeamsVomServer(c, server(), null, true)).toBe(c);
    expect(uebernehmeFremdeTeamsVomServer(c, server(), "", true)).toBe(c);
  });

  it("Einzelspieler mit nur einem menschlichen Besitzer bleibt unveraendert", () => {
    const s = server();
    s.seasonState.teamControlSettings!.T2 = { ...s.seasonState.teamControlSettings!.T2, controlMode: "ai", ownerId: "ai", ownerSlot: "ai" };
    expect(istMehrspielerSchutzAktiv(s, "user_local", false)).toBe(false);
    const c = client();
    expect(uebernehmeFremdeTeamsVomServer(c, s, "user_local", false)).toBe(c);
    expect(istMehrspielerSchutzAktiv(s, "user_local", true)).toBe(true);
  });

  it("zwei menschliche Besitzer schalten den Schutz auch ohne Online-Modus ein", () => {
    expect(istMehrspielerSchutzAktiv(server(), "user_local", false)).toBe(true);
  });

  it("unveraenderter Blob bleibt inhaltlich identisch (Rundreise)", () => {
    const s = server();
    const aus = uebernehmeFremdeTeamsVomServer(JSON.parse(JSON.stringify(s)) as GameState, s, "user_local", true);
    expect(JSON.parse(JSON.stringify(aus))).toEqual(JSON.parse(JSON.stringify(s)));
  });

  it("fehlende Felder im Blob oder Server werfen nie (O2-Robustheit)", () => {
    const c = client();
    delete (c as unknown as Record<string, unknown>).transferListings;
    delete (c.seasonState as unknown as Record<string, unknown>).lineupDrafts;
    delete (c.seasonState as unknown as Record<string, unknown>).boardConfidence;
    const s = server();
    delete (s as unknown as Record<string, unknown>).merkliste;
    expect(() => uebernehmeFremdeTeamsVomServer(c, s, "user_local", true)).not.toThrow();
  });
});

describe("Ersteller auf dem Standard-Platz (Nacharbeit 13.12.)", () => {
  it("Ersteller-Sitzung auf einem user_local-Team im Online-Modus = verwaltet (kommt aus dem Browser)", () => {
    // Franky hat den Spielstand angelegt (created_by), sein Team T1 liegt noch auf dem Standard-Platz user_local.
    const aus = uebernehmeFremdeTeamsVomServer(client(), server(), "franky_remote_placeholder", true, "franky_remote_placeholder");
    expect(aus.teams.find((t) => t.teamId === "T1")?.name).toBe("T1 Browser");
    // Teams anderer Menschen und KI bleiben vom Server.
    expect(aus.teams.find((t) => t.teamId === "T2")?.name).toBe("T2 Server");
    expect(aus.teams.find((t) => t.teamId === "T3")?.name).toBe("T3 Server");
  });

  it("Gegenprobe: ohne Ersteller-Kennung ist dasselbe Team fremd (Server-Stand)", () => {
    const aus = uebernehmeFremdeTeamsVomServer(client(), server(), "franky_remote_placeholder", true, null);
    expect(aus.teams.find((t) => t.teamId === "T1")?.name).toBe("T1 Server");
  });

  it("Ein anderer Ersteller schaltet das Team nicht frei", () => {
    const aus = uebernehmeFremdeTeamsVomServer(client(), server(), "franky_remote_placeholder", true, "ramona_local");
    expect(aus.teams.find((t) => t.teamId === "T1")?.name).toBe("T1 Server");
  });
});
