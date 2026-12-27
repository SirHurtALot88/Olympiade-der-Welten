/**
 * `POST /api/saisonende/wand` (P6): echter Raum, zwei Sitze, echter Guard. Jeder hängt nur an die eigene Wand,
 * und die Wand des anderen bleibt stehen.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";

import { DEFAULT_ACTIVE_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { erstelleCoopRaum, schreibKontext, type CoopRaum, type CoopSitzung } from "@/tests/_helpers/coop-room-harness";

const resolveAuthoritativeWriteOwnerId = vi.fn(async (): Promise<string> => DEFAULT_ACTIVE_OWNER_ID);
vi.mock("@/lib/auth/session", () => ({ resolveAuthoritativeWriteOwnerId }));

const ZEIT = 120_000;

describe("POST /api/saisonende/wand", () => {
  let raum: CoopRaum;
  const stand = () => createPersistenceService().getSaveById(raum.saveId)!.gameState;
  const spielerVon = (teamId: string) => stand().rosters.find((r) => r.teamId === teamId)!.playerId;

  async function sende(teamId: string, playerId: string, sitzung: CoopSitzung) {
    const { POST } = await import("@/app/api/saisonende/wand/route");
    const antwort = await POST(
      new Request("http://localhost/api/saisonende/wand", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ saveId: raum.saveId, teamId, playerId, disciplineId: "tdm", matchdayId: "matchday-1", ...schreibKontext(raum, sitzung) }),
      }),
    );
    return antwort.status;
  }

  beforeAll(() => {
    resetDatabaseForTests();
    const persistence = createPersistenceService();
    raum = erstelleCoopRaum(persistence.createFreshSeasonOneSave({ name: "Wand" }).saveId);
    const gs = persistence.getSaveById(raum.saveId)!.gameState;
    const rosters = [raum.chrisTeam, raum.frankysTeam].map((teamId, i) => ({ id: `r${i}`, teamId, playerId: gs.players[i]!.id, contractLength: 3, salary: 6, upkeep: 6, purchasePrice: 10, currentValue: 10, joinedSeasonId: gs.season.id }));
    persistence.saveSingleplayerState(raum.saveId, { ...gs, rosters });
  }, ZEIT);

  it("fremdes Team wird abgelehnt und nichts gespeichert", async () => {
    expect(await sende(raum.chrisTeam, spielerVon(raum.chrisTeam), raum.franky)).toBe(403);
    expect(stand().seasonState.saisonWand ?? null).toBeNull();
  }, ZEIT);

  it("beide hängen getrennt auf; fremde Spieler nimmt die Wand nicht", async () => {
    expect(await sende(raum.chrisTeam, spielerVon(raum.chrisTeam), raum.chris)).toBe(200);
    expect(await sende(raum.frankysTeam, spielerVon(raum.frankysTeam), raum.franky)).toBe(200);
    expect(await sende(raum.frankysTeam, spielerVon(raum.chrisTeam), raum.franky)).toBe(409);
    expect(Object.keys(stand().seasonState.saisonWand!.proTeam).sort()).toEqual([raum.chrisTeam, raum.frankysTeam].sort());
  }, ZEIT);
});
