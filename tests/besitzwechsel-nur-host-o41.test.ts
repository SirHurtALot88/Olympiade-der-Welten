/**
 * O41 (13.12.): `/api/team-settings/ownership` war ausserhalb eines Raums fuer jede angemeldete Sitzung offen.
 * Jetzt: im Raum der Raum-Host (siehe `raum-host-stellt-mensch-ki-um.test.ts`), ohne Raum der Standard-Besitzer
 * (Einzelspieler ohne Login) oder der Ersteller des Spielstands (`saves.created_by`); Mitspieler bekommen 403.
 * Echter Guard, echte Route, echte SQLite; nur die Sitzungs-Identitaet wird gesetzt.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_ACTIVE_OWNER_ID, FRANKY_OWNER_ID, RAMONA_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { getDatabase, resetDatabaseForTests } from "@/lib/persistence/sqlite";

const resolveAuthoritativeWriteOwnerId = vi.fn(async (): Promise<string> => DEFAULT_ACTIVE_OWNER_ID);
vi.mock("@/lib/auth/session", () => ({ resolveAuthoritativeWriteOwnerId }));

const ZEIT = 120_000;

async function stelleUm(saveId: string, chrisTeamIds: string[]) {
  const { POST } = await import("@/app/api/team-settings/ownership/route");
  const antwort = await POST(
    new Request("http://localhost/api/team-settings/ownership", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ saveId, chrisTeamIds, frankyTeamIds: [] }),
    }),
  );
  return { status: antwort.status, body: (await antwort.json()) as { success: boolean; error?: string } };
}

describe("Besitzwechsel ohne Raum: nur Host/Ersteller (O41)", () => {
  let saveId: string;
  let teamId: string;
  beforeAll(() => {
    resetDatabaseForTests();
    const angelegt = createPersistenceService().createFreshSeasonOneSave({ name: "O41-Besitzwechsel" });
    saveId = angelegt.saveId;
    teamId = angelegt.gameState.teams[0]!.teamId;
    getDatabase().prepare(`UPDATE saves SET created_by = ? WHERE save_id = ?`).run(RAMONA_OWNER_ID, saveId);
  }, ZEIT);
  beforeEach(() => {
    resolveAuthoritativeWriteOwnerId.mockImplementation(async () => DEFAULT_ACTIVE_OWNER_ID);
  });

  it("Einzelspieler ohne Login (Standard-Besitzer) darf", async () => {
    const { status, body } = await stelleUm(saveId, [teamId]);
    expect(status).toBe(200);
    expect(body.success).toBe(true);
  }, ZEIT);

  it("der Ersteller des Spielstands darf", async () => {
    resolveAuthoritativeWriteOwnerId.mockImplementation(async () => RAMONA_OWNER_ID);
    const { status } = await stelleUm(saveId, [teamId]);
    expect(status).toBe(200);
  }, ZEIT);

  it("ein Mitspieler (nicht Ersteller) bekommt 403 mit verstaendlicher Meldung", async () => {
    resolveAuthoritativeWriteOwnerId.mockImplementation(async () => FRANKY_OWNER_ID);
    const { status, body } = await stelleUm(saveId, [teamId]);
    expect(status).toBe(403);
    expect(body.error).toBe("ownership_save_host_only");
    const { formatRoomWriteErrorCode } = await import("@/lib/room/parse-room-write-context");
    expect(formatRoomWriteErrorCode(body.error)).toMatch(/Host dieses Spielstands/);
  }, ZEIT);
});
