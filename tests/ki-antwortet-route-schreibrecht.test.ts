/**
 * `POST /api/transfermarkt/ki-antwortet` („Die KI soll das machen“ in der Marktwoche) läuft durch `authorizeServerRoomWrite`: nur der Manager des
 * Teams, nur in der Marktwoche eines Spiels mit `kiFensterPlan`.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";

import type { AngebotVorgangRecord, GameState } from "@/lib/data/olyDataTypes";
import { DEFAULT_ACTIVE_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { stempleAngebotVorgang } from "@/lib/resolve/angebot-vorgang";
import { stempleKiFensterPlanNeuesSpiel } from "@/lib/resolve/ki-fenster-plan";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { erstelleCoopRaum, schreibKontext, type CoopRaum } from "@/tests/_helpers/coop-room-harness";

const resolveAuthoritativeWriteOwnerId = vi.fn(async (): Promise<string> => DEFAULT_ACTIVE_OWNER_ID);
vi.mock("@/lib/auth/session", () => ({ resolveAuthoritativeWriteOwnerId }));

const ZEIT = 120_000;

async function sende(koerper: Record<string, unknown>) {
  const { POST } = await import("@/app/api/transfermarkt/ki-antwortet/route");
  return POST(new Request("http://localhost/api/transfermarkt/ki-antwortet", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(koerper) }));
}

describe("POST /api/transfermarkt/ki-antwortet", () => {
  let raum: CoopRaum;
  const lese = () => createPersistenceService().getSaveById(raum.saveId)!.gameState;
  const schreibe = (gs: GameState) => createPersistenceService().saveSingleplayerState(raum.saveId, gs);

  beforeAll(() => {
    resetDatabaseForTests();
    const persistence = createPersistenceService();
    raum = erstelleCoopRaum(persistence.createFreshSeasonOneSave({ name: "KI-antwortet-Schreibrecht" }).saveId);
    const roh = persistence.getSaveById(raum.saveId)!.gameState;
    // Die Testfabrik legt ohne die neuen Regeln an: Stempel wie bei einem neuen Spiel setzen.
    const leer = { ...roh, seasonState: { ...roh.seasonState, saisonKalender: null, kiFensterPlan: null } };
    let gs = stempleKiFensterPlanNeuesSpiel(stempleSaisonKalenderNeuesSpiel(stempleAngebotVorgang(leer)));
    const spieler = gs.players.filter((p) => !gs.rosters.some((r) => r.playerId === p.id));
    const rosters = [...gs.rosters];
    spieler.slice(0, 2).forEach((p, i) => {
      const teamId = i === 0 ? raum.chrisTeam : raum.frankysTeam;
      rosters.push({ id: `ki-antwortet-${teamId}`, teamId, playerId: p.id, contractLength: 3, salary: 6, upkeep: 6, purchasePrice: 10, currentValue: 10, joinedSeasonId: gs.season.id });
    });
    const kiTeam = gs.teams.find((t) => t.teamId !== raum.chrisTeam && t.teamId !== raum.frankysTeam)!.teamId;
    const angebote = [raum.chrisTeam, raum.frankysTeam].map((teamId, i) => ({
      id: `ka-${i}`, seasonId: gs.season.id, anbieterart: "ki", kaeuferTeamId: kiTeam, verkaeuferTeamId: teamId, playerId: spieler[i]!.id, activePlayerId: `ki-antwortet-${teamId}`, betrag: 1, status: "offen", reserviert: 1, gestelltAm: gs.matchdayState.matchdayId,
    })) as unknown as AngebotVorgangRecord[];
    // Beide Teams führt ein Mensch: sonst antwortete der Klub-Durchgang für sie.
    const teamControlSettings = { ...gs.seasonState.teamControlSettings };
    for (const teamId of [raum.chrisTeam, raum.frankysTeam]) teamControlSettings[teamId] = { ...teamControlSettings[teamId]!, controlMode: "manual" };
    gs = { ...gs, rosters, seasonState: { ...gs.seasonState, teamControlSettings, angebote, kalender: { seasonId: gs.season.id, erledigtBis: 1 } } };
    persistence.saveSingleplayerState(raum.saveId, gs);
    expect(kalenderFuer(lese())?.aktuell).toMatchObject({ art: "preseason", imBlock: 2 });
  }, ZEIT);

  it("ein anderer Mensch darf für Chris' Team nicht antworten lassen", async () => {
    const antwort = await sende({ saveId: raum.saveId, teamId: raum.chrisTeam, ...schreibKontext(raum, raum.franky) });
    expect(antwort.status).toBe(403);
    expect(lese().seasonState.angebote!.find((a) => a.id === "ka-0")!.status).toBe("offen");
  }, ZEIT);

  it("Franky lässt nur die Angebote an sein Team beantworten", async () => {
    const antwort = await sende({ saveId: raum.saveId, teamId: raum.frankysTeam, ...schreibKontext(raum, raum.franky) });
    expect(antwort.status).toBe(200);
    const stand = lese().seasonState.angebote!;
    expect(stand.find((a) => a.id === "ka-1")!.status).not.toBe("offen");
    expect(stand.find((a) => a.id === "ka-0")!.status).toBe("offen");
  }, ZEIT);

  it("außerhalb der Marktwoche passiert nichts", async () => {
    const gs = lese();
    schreibe({ ...gs, seasonState: { ...gs.seasonState, kalender: { seasonId: gs.season.id, erledigtBis: 0 } } });
    const antwort = await sende({ saveId: raum.saveId, teamId: raum.frankysTeam, ...schreibKontext(raum, raum.franky) });
    expect(antwort.status).toBe(409);
    expect(await antwort.json()).toMatchObject({ reason: "keine_marktwoche" });
  }, ZEIT);
});
