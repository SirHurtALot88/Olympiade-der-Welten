import { beforeEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";

/**
 * POST/GET /api/team-settings/tutorial (07.12.): Fortschritt je Manager. Schreibweg nur hinter `authorizeServerRoomWrite`; der Besitzer kommt aus
 * dem Spielstand, nie aus dem Request; abgelehnte Aufrufer schreiben nichts; `OLY_TUTORIAL=aus` ist die Notbremse.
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

function anfrage(body: Record<string, unknown>) {
  return new Request("http://localhost/api/team-settings/tutorial", { method: "POST", body: JSON.stringify(body) });
}
const stand = { ersteSaison: "laeuft", ersteSaisonSchritt: "taktgeber", erledigt: ["taktgeber"], gesehen: [], seitenTouren: true };

beforeEach(() => {
  delete process.env.OLY_TUTORIAL;
  gespeichert.length = 0;
  autorisiere.mockReset();
  autorisiere.mockReturnValue({ allowed: true });
  spielstand = {
    saveVersion: 5,
    season: { id: "season-1" },
    seasonState: {
      seasonId: "season-1",
      teamControlSettings: {
        "t-chris": { teamId: "t-chris", controlMode: "manual", ownerId: "user_local" },
        "t-franky": { teamId: "t-franky", controlMode: "manual", ownerId: "franky_local" },
        "t-ki": { teamId: "t-ki", controlMode: "ai", ownerId: null },
      },
    },
    teams: [{ teamId: "t-ki" }, { teamId: "t-chris" }, { teamId: "t-franky" }],
  } as unknown as GameState;
});

describe("POST /api/team-settings/tutorial", () => {
  it("schreibt unter den Besitzer des Teams (nicht teams[0]) und fragt vorher die Schreibberechtigung", async () => {
    const res = await POST(anfrage({ saveId: "save-1", teamId: "t-franky", stand }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true, ownerId: "franky_local" });
    expect(autorisiere).toHaveBeenCalledWith(expect.objectContaining({ action: "tutorial_update", teamId: "t-franky", saveId: "save-1", dryRun: false }));
    expect(gespeichert[0]!.seasonState.tutorialStand).toEqual({ franky_local: stand });
  });

  it("zweimal senden aendert nichts mehr; der Eintrag des anderen Managers bleibt unberuehrt", async () => {
    await POST(anfrage({ saveId: "save-1", teamId: "t-franky", stand }));
    const zweiter = await POST(anfrage({ saveId: "save-1", teamId: "t-franky", stand }));
    expect((await zweiter.json()).unveraendert).toBe(true);
    expect(gespeichert).toHaveLength(1);
    await POST(anfrage({ saveId: "save-1", teamId: "t-chris", stand: { ...stand, ersteSaison: "nie", seitenTouren: false } }));
    expect(gespeichert[1]!.seasonState.tutorialStand).toMatchObject({ franky_local: { ersteSaison: "laeuft" }, user_local: { ersteSaison: "nie" } });
  });

  it("normalisiert die Eingabe: Muell im Stand wird nicht gespeichert", async () => {
    await POST(anfrage({ saveId: "save-1", teamId: "t-chris", stand: { ersteSaison: "irgendwas", erledigt: [1, "ok"], gesehen: null } }));
    expect(gespeichert[0]!.seasonState.tutorialStand!.user_local).toEqual({ ersteSaison: "offen", ersteSaisonSchritt: null, erledigt: ["ok"], gesehen: [], seitenTouren: true });
  });

  it("ein abgelehnter Aufrufer schreibt nichts", async () => {
    autorisiere.mockReturnValue({ allowed: false, status: 403, reason: "team_not_owned" });
    const res = await POST(anfrage({ saveId: "save-1", teamId: "t-chris", stand }));
    expect(res.status).toBe(403);
    expect(gespeichert).toHaveLength(0);
  });

  it("fehlende Angaben, unbekannter Spielstand oder Team und ein KI-Team ohne Besitzer werden abgewiesen", async () => {
    expect((await POST(anfrage({ saveId: "save-1", teamId: "t-chris" }))).status).toBe(400);
    expect((await POST(anfrage({ saveId: "nope", teamId: "t-chris", stand }))).status).toBe(404);
    expect((await POST(anfrage({ saveId: "save-1", teamId: "t-unbekannt", stand }))).status).toBe(404);
    expect((await POST(anfrage({ saveId: "save-1", teamId: "t-ki", stand }))).status).toBe(409);
    expect(gespeichert).toHaveLength(0);
  });

  it("Notbremse OLY_TUTORIAL=aus: der Schreibweg antwortet 409 und GET meldet aus", async () => {
    expect(await (await GET()).json()).toEqual({ success: true, aktiv: true });
    process.env.OLY_TUTORIAL = "aus";
    expect(await (await GET()).json()).toEqual({ success: true, aktiv: false });
    const res = await POST(anfrage({ saveId: "save-1", teamId: "t-chris", stand }));
    expect(res.status).toBe(409);
    expect(autorisiere).not.toHaveBeenCalled();
    expect(gespeichert).toHaveLength(0);
  });
});
