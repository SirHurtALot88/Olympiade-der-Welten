import { beforeEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";

/**
 * POST /api/season/feier-gesehen (Chris, 29.11.): die gesehen-Marke der Saisonende-Feier je Manager. Schreibweg nur hinter
 * `authorizeServerRoomWrite`; abgelehnte Aufrufer schreiben nichts, ein zweiter Aufruf aendert nichts (idempotent).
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

import { POST } from "@/app/api/season/feier-gesehen/route";

function anfrage(body: Record<string, unknown>) {
  return new Request("http://localhost/api/season/feier-gesehen", { method: "POST", body: JSON.stringify(body) });
}

beforeEach(() => {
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
      },
    },
    teams: [{ teamId: "t-chris" }, { teamId: "t-franky" }, { teamId: "t-ki" }],
  } as unknown as GameState;
});

describe("POST /api/season/feier-gesehen", () => {
  it("schreibt die Marke unter den Besitzer des Teams und fragt vorher die Schreibberechtigung", async () => {
    const res = await POST(anfrage({ saveId: "save-1", teamId: "t-franky", seasonId: "season-1" }));
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json).toMatchObject({ success: true, ownerId: "franky_local" });
    expect(autorisiere).toHaveBeenCalledWith(expect.objectContaining({ action: "feier_gesehen", teamId: "t-franky", saveId: "save-1", dryRun: false }));
    expect(gespeichert).toHaveLength(1);
    expect(gespeichert[0]!.seasonState.feierGesehen).toEqual({ franky_local: ["season-1"] });
  });

  it("zweimal senden aendert nichts mehr, und die andere Manager-Marke bleibt unberuehrt", async () => {
    await POST(anfrage({ saveId: "save-1", teamId: "t-franky", seasonId: "season-1" }));
    const zweiter = await POST(anfrage({ saveId: "save-1", teamId: "t-franky", seasonId: "season-1" }));
    expect((await zweiter.json()).unveraendert).toBe(true);
    expect(gespeichert).toHaveLength(1);
    await POST(anfrage({ saveId: "save-1", teamId: "t-chris", seasonId: "season-1" }));
    expect(gespeichert[1]!.seasonState.feierGesehen).toEqual({ franky_local: ["season-1"], user_local: ["season-1"] });
  });

  it("ein abgelehnter Aufrufer schreibt nichts", async () => {
    autorisiere.mockReturnValue({ allowed: false, status: 403, reason: "team_not_owned" });
    const res = await POST(anfrage({ saveId: "save-1", teamId: "t-chris", seasonId: "season-1" }));
    expect(res.status).toBe(403);
    expect(gespeichert).toHaveLength(0);
  });

  it("fehlende Angaben, unbekannter Spielstand oder Team und ein Team ohne Besitzer (KI) werden abgewiesen", async () => {
    expect((await POST(anfrage({ saveId: "save-1", teamId: "t-chris" }))).status).toBe(400);
    expect((await POST(anfrage({ saveId: "nope", teamId: "t-chris", seasonId: "season-1" }))).status).toBe(404);
    expect((await POST(anfrage({ saveId: "save-1", teamId: "gibt-es-nicht", seasonId: "season-1" }))).status).toBe(404);
    expect((await POST(anfrage({ saveId: "save-1", teamId: "t-ki", seasonId: "season-1" }))).status).toBe(409);
    expect(gespeichert).toHaveLength(0);
  });
});
