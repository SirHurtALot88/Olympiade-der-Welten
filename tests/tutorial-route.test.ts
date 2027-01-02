import { beforeEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";

/**
 * POST /api/team-settings/tutorial (13.12.): Tutorial-Stand je Manager. Schreibweg nur hinter `authorizeServerRoomWrite`; abgelehnte Aufrufer
 * schreiben nichts, ein zweiter Aufruf aendert nichts (idempotent), die Notbremse `OLY_TUTORIAL=aus` sperrt das Schreiben.
 */
const gespeichert: GameState[] = [];
let spielstand: GameState;
const autorisiere = vi.fn();

vi.mock("@/lib/persistence/persistence-service", () => ({
  createPersistenceService: () => ({
    getSaveById: (id: string) => (id === "save-1" ? { saveId: "save-1", gameState: spielstand } : null),
    saveSingleplayerState: (_id: string, gs: GameState) => {
      gespeichert.push(gs);
      spielstand = { ...gs, saveVersion: (gs.saveVersion ?? 0) + 1 };
      return { saveId: "save-1", gameState: spielstand };
    },
  }),
}));
vi.mock("@/lib/auth/session", () => ({ resolveAuthoritativeWriteOwnerId: async () => "user_local" }));
vi.mock("@/lib/room/server-authoritative-write-guard", () => ({ authorizeServerRoomWrite: (...args: unknown[]) => autorisiere(...args) }));
vi.mock("@/lib/room/room-gameplay-write-notifier", () => ({ notifyRoomGameplayWrite: () => undefined }));

import { GET, POST } from "@/app/api/team-settings/tutorial/route";
import { mitAbschaltung, tutorialStandFuer } from "@/lib/tutorial/tutorial-stand";

function anfrage(body: Record<string, unknown>) {
  return new Request("http://localhost/api/team-settings/tutorial", { method: "POST", body: JSON.stringify(body) });
}

beforeEach(() => {
  gespeichert.length = 0;
  autorisiere.mockReset();
  autorisiere.mockReturnValue({ allowed: true });
  delete process.env.OLY_TUTORIAL;
  spielstand = {
    saveVersion: 5,
    season: { id: "season-1" },
    seasonState: {
      teamControlSettings: {
        "t-chris": { teamId: "t-chris", controlMode: "manual", ownerId: "user_local" },
        "t-franky": { teamId: "t-franky", controlMode: "manual", ownerId: "franky_local" },
      },
    },
    teams: [{ teamId: "t-chris" }, { teamId: "t-franky" }, { teamId: "t-ki" }],
  } as unknown as GameState;
});

describe("/api/team-settings/tutorial", () => {
  it("schreibt unter den Besitzer des Teams und fragt vorher die Schreibberechtigung", async () => {
    const res = await POST(anfrage({ saveId: "save-1", teamId: "t-franky", aktion: "start" }));
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json).toMatchObject({ success: true, ownerId: "franky_local", tutorialStand: { ersteSaison: "laeuft" } });
    expect(autorisiere).toHaveBeenCalledWith(expect.objectContaining({ action: "tutorial_stand", teamId: "t-franky", saveId: "save-1", dryRun: false }));
    expect(gespeichert[0]!.seasonState.tutorialStand?.["franky_local"]?.ersteSaison).toBe("laeuft");
    expect(gespeichert[0]!.seasonState.tutorialStand?.["user_local"]).toBeUndefined();
  });

  it("zweimal senden aendert nichts mehr, der andere Manager bleibt unberuehrt", async () => {
    await POST(anfrage({ saveId: "save-1", teamId: "t-franky", aktion: "tour_gesehen", tourId: "markt" }));
    const zweiter = await POST(anfrage({ saveId: "save-1", teamId: "t-franky", aktion: "tour_gesehen", tourId: "markt" }));
    expect((await zweiter.json()).unveraendert).toBe(true);
    expect(gespeichert).toHaveLength(1);
    await POST(anfrage({ saveId: "save-1", teamId: "t-chris", aktion: "nie" }));
    expect(gespeichert[1]!.seasonState.tutorialStand?.["franky_local"]?.gesehen).toEqual(["markt"]);
    expect(gespeichert[1]!.seasonState.tutorialStand?.["user_local"]?.ersteSaison).toBe("nie");
  });

  it("ein abgelehnter Aufrufer schreibt nichts", async () => {
    autorisiere.mockReturnValue({ allowed: false, status: 403, reason: "team_not_owned" });
    const res = await POST(anfrage({ saveId: "save-1", teamId: "t-chris", aktion: "start" }));
    expect(res.status).toBe(403);
    expect(gespeichert).toHaveLength(0);
  });

  it("fehlende oder ungueltige Angaben, unbekannter Spielstand/Team und KI-Team werden abgewiesen", async () => {
    expect((await POST(anfrage({ saveId: "save-1", teamId: "t-chris" }))).status).toBe(400);
    expect((await POST(anfrage({ saveId: "save-1", teamId: "t-chris", aktion: "kapitel_fertig", kapitelId: "../../x" }))).status).toBe(400);
    expect((await POST(anfrage({ saveId: "nope", teamId: "t-chris", aktion: "start" }))).status).toBe(404);
    expect((await POST(anfrage({ saveId: "save-1", teamId: "t-gibtsnicht", aktion: "start" }))).status).toBe(404);
    expect((await POST(anfrage({ saveId: "save-1", teamId: "t-ki", aktion: "start" }))).status).toBe(409);
    expect(gespeichert).toHaveLength(0);
  });

  it("Notbremse OLY_TUTORIAL=aus: GET meldet aus, POST schreibt nichts", async () => {
    process.env.OLY_TUTORIAL = "aus";
    expect(await (await GET(new Request("http://localhost/api/team-settings/tutorial"))).json()).toEqual({ aktiv: false, abgeschaltet: false });
    const res = await POST(anfrage({ saveId: "save-1", teamId: "t-chris", aktion: "start" }));
    expect(res.status).toBe(409);
    expect(gespeichert).toHaveLength(0);
    delete process.env.OLY_TUTORIAL;
    expect(await (await GET(new Request("http://localhost/api/team-settings/tutorial"))).json()).toEqual({ aktiv: true, abgeschaltet: false });
  });

  it("„Tour beenden“ gilt fuer den Manager in jedem Spielstand, bis er sie wieder einschaltet", async () => {
    const abfrage = async (besitzer: string) => (await (await GET(new Request(`http://localhost/api/team-settings/tutorial?besitzer=${besitzer}`))).json()).abgeschaltet;
    await POST(anfrage({ saveId: "save-1", teamId: "t-chris", aktion: "start" }));
    expect(await abfrage("user_local")).toBe(false);
    await POST(anfrage({ saveId: "save-1", teamId: "t-chris", aktion: "nie" }));
    expect(await abfrage("user_local")).toBe(true);
    expect(await abfrage("franky_local")).toBe(false);
    // Neues Spiel (ohne tutorialStand): die Merkung des Servers bleibt.
    delete spielstand.seasonState.tutorialStand;
    expect(mitAbschaltung(tutorialStandFuer(spielstand, "user_local"), await abfrage("user_local"))).toMatchObject({ ersteSaison: "nie", seitenTouren: false });
    await POST(anfrage({ saveId: "save-1", teamId: "t-chris", aktion: "tour_gesehen", tourId: "markt" }));
    expect(await abfrage("user_local")).toBe(true);
    await POST(anfrage({ saveId: "save-1", teamId: "t-chris", aktion: "start" }));
    expect(await abfrage("user_local")).toBe(false);
  });
});
