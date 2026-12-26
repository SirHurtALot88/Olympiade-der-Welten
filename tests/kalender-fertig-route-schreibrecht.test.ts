/**
 * `POST /api/kalender/fertig` (P3): echter Raum, zwei Sitze, echter Guard. Nur für eigene Teams, weiter erst wenn beide fertig sind,
 * Wiederverbinden behält die Meldung.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";

import { DEFAULT_ACTIVE_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { markDisconnected, rejoinRoom } from "@/lib/room/room-store";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { erstelleCoopRaum, schreibKontext, type CoopRaum, type CoopSitzung } from "@/tests/_helpers/coop-room-harness";

const resolveAuthoritativeWriteOwnerId = vi.fn(async (): Promise<string> => DEFAULT_ACTIVE_OWNER_ID);
vi.mock("@/lib/auth/session", () => ({ resolveAuthoritativeWriteOwnerId }));

const ZEIT = 120_000;

describe("POST /api/kalender/fertig", () => {
  let raum: CoopRaum;
  const stand = () => createPersistenceService().getSaveById(raum.saveId)!.gameState;

  async function sende(teamId: string, sitzung: CoopSitzung | null, wocheNr = 1) {
    const { POST } = await import("@/app/api/kalender/fertig/route");
    const antwort = await POST(
      new Request("http://localhost/api/kalender/fertig", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ saveId: raum.saveId, teamId, wocheNr, ...(sitzung ? schreibKontext(raum, sitzung) : {}) }),
      }),
    );
    return { status: antwort.status, body: await antwort.json() };
  }

  beforeAll(() => {
    resetDatabaseForTests();
    const persistence = createPersistenceService();
    const angelegt = persistence.createFreshSeasonOneSave({ name: "Kalender-Halt" });
    raum = erstelleCoopRaum(angelegt.saveId);
    const gs = persistence.getSaveById(raum.saveId)!.gameState;
    // Draft als erledigt: je ein Kaderplatz reicht, damit die Woche enden darf.
    const rosters = gs.rosters.length > 0 ? gs.rosters : [{ id: "r1", teamId: raum.chrisTeam, playerId: gs.players[0]!.id, contractLength: 3, salary: 6, upkeep: 6, purchasePrice: 10, currentValue: 10, joinedSeasonId: gs.season.id }];
    const teamControlSettings = { ...gs.seasonState.teamControlSettings };
    for (const [teams, ownerId] of [[raum.chris.eigeneTeams, DEFAULT_ACTIVE_OWNER_ID], [raum.franky.eigeneTeams, "franky_remote_placeholder"]] as const) {
      for (const teamId of teams) {
        teamControlSettings[teamId] = { ...teamControlSettings[teamId]!, teamId, controlMode: "manual", ownerId, delegation: null };
      }
    }
    persistence.saveSingleplayerState(raum.saveId, stempleSaisonKalenderNeuesSpiel({ ...gs, rosters, seasonState: { ...gs.seasonState, teamControlSettings, saisonKalender: null } }));
  }, ZEIT);

  it("fremdes Team und Aufruf ohne Sitz werden abgelehnt, der Spielstand bleibt", async () => {
    expect((await sende(raum.chrisTeam, raum.franky)).status).toBe(403);
    expect((await sende(raum.chrisTeam, null)).status).toBe(401);
    expect(stand().seasonState.kalender ?? null).toBeNull();
  }, ZEIT);

  it("Chris meldet, Franky verbindet neu und meldet, dann geht es weiter", async () => {
    const erster = await sende(raum.chrisTeam, raum.chris);
    expect(erster.body).toMatchObject({ ok: true, weiter: false, wartetAuf: ["Franky"] });

    markDisconnected("socket-franky");
    expect(rejoinRoom(raum.roomCode, raum.franky.seatToken, "socket-franky-neu").ok).toBe(true);

    const zweiter = await sende(raum.frankysTeam, raum.franky);
    expect(zweiter.body).toMatchObject({ ok: true, weiter: true, wocheNr: 1 });
    expect(kalenderFuer(stand())!.aktuell.nr).toBe(2);

    const alt = await sende(raum.frankysTeam, raum.franky, 1);
    expect(alt).toMatchObject({ status: 409, body: { reason: "woche_vorbei" } });
  }, ZEIT);
});
