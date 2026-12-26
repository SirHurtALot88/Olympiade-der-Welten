/**
 * ANSPRACHE (26.12., M7a): der Schreibweg `POST /api/ansprache` laeuft durch `authorizeServerRoomWrite`; nur der Manager des Teams
 * darf sprechen, eine zweite Ansprache am selben Spieltag wird abgelehnt, jedes Team hat seine eigene.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";

import { DEFAULT_ACTIVE_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";
import { erstelleCoopRaum, schreibKontext, type CoopRaum } from "@/tests/_helpers/coop-room-harness";

const resolveAuthoritativeWriteOwnerId = vi.fn(async (): Promise<string> => DEFAULT_ACTIVE_OWNER_ID);
vi.mock("@/lib/auth/session", () => ({ resolveAuthoritativeWriteOwnerId }));

const ZEIT = 120_000;

async function sende(koerper: Record<string, unknown>) {
  const { POST } = await import("@/app/api/ansprache/route");
  return POST(new Request("http://localhost/api/ansprache", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(koerper) }));
}

describe("POST /api/ansprache", () => {
  let raum: CoopRaum;
  const erster: Record<string, string> = {};
  const gelesen = () => createPersistenceService().getSaveById(raum.saveId)!.gameState;

  beforeAll(() => {
    resetDatabaseForTests();
    const persistence = createPersistenceService();
    const angelegt = persistence.createFreshSeasonOneSave({ name: "Ansprache-Schreibrecht" });
    raum = erstelleCoopRaum(angelegt.saveId);
    const gs = persistence.getSaveById(raum.saveId)!.gameState;
    const frei = gs.players.filter((p) => !gs.rosters.some((r) => r.playerId === p.id));
    const rosters = [...gs.rosters];
    let z = 0;
    for (const teamId of [raum.chrisTeam, raum.frankysTeam]) {
      const playerId = frei[z++]!.id;
      erster[teamId] = playerId;
      rosters.push({ id: `ansprache-${teamId}`, teamId, playerId, contractLength: 3, salary: 6, upkeep: 6, purchasePrice: 10, currentValue: 10, joinedSeasonId: gs.season.id });
    }
    persistence.saveSingleplayerState(raum.saveId, stempleMenschenRegelNeuesSpiel({ ...gs, rosters, seasonState: { ...gs.seasonState, menschenRegel: null } }, ["gespraech"]));
  }, ZEIT);

  it("ein anderer Mensch darf auf Chris' Team nicht sprechen (403)", async () => {
    const antwort = await sende({ saveId: raum.saveId, teamId: raum.chrisTeam, playerId: erster[raum.chrisTeam], ton: "loben", ...schreibKontext(raum, raum.franky) });
    expect(antwort.status).toBe(403);
    expect(gelesen().seasonState.ansprachen?.some((e) => e.teamId === raum.chrisTeam) ?? false).toBe(false);
  }, ZEIT);

  it("Franky spricht auf seinem Team, genau einmal je Spieltag", async () => {
    const koerper = { saveId: raum.saveId, teamId: raum.frankysTeam, playerId: erster[raum.frankysTeam], ton: "loben", ...schreibKontext(raum, raum.franky) };
    expect((await sende(koerper)).status).toBe(200);
    const zweite = await sende({ ...koerper, ton: "klartext" });
    expect(zweite.status).toBe(409);
    expect(await zweite.json()).toMatchObject({ reason: "schon_gesprochen" });
    expect(gelesen().seasonState.ansprachen!.filter((e) => e.teamId === raum.frankysTeam)).toHaveLength(1);
  }, ZEIT);

  it("ein Versprechen ohne Ton läuft durch dieselbe Rechteprüfung", async () => {
    const koerper = { saveId: raum.saveId, teamId: raum.frankysTeam, playerId: erster[raum.frankysTeam], versprechen: "vertrag" };
    expect((await sende({ ...koerper, ...schreibKontext(raum, raum.chris) })).status).toBe(403);
    // Franky darf, aber dieses Spiel hat den Teil „versprechen“ nicht: abgelehnt, nichts gebucht.
    const antwort = await sende({ ...koerper, ...schreibKontext(raum, raum.franky) });
    expect(antwort.status).toBe(409);
    expect(await antwort.json()).toMatchObject({ reason: "versprechen_nicht_moeglich" });
  }, ZEIT);

  it("ein veralteter Spieltag wird abgelehnt", async () => {
    const antwort = await sende({ saveId: raum.saveId, teamId: raum.frankysTeam, playerId: erster[raum.frankysTeam], ton: "loben", matchdayId: "matchday-99", ...schreibKontext(raum, raum.franky) });
    expect(antwort.status).toBe(409);
    expect(await antwort.json()).toMatchObject({ reason: "stale_matchday" });
  }, ZEIT);
});

/** M8: die Vorschau beim Oeffnen des Verlaengerungstisches haelt kein Versprechen, erst das vorgelegte Angebot. */
describe("POST /api/contracts/renewal und das zugesagte Vertragsgespraech", () => {
  let raum: CoopRaum;
  let playerId = "";
  const zusage = () => createPersistenceService().getSaveById(raum.saveId)!.gameState.seasonState.ereignisBuch!.eintraege.find((e) => e.id === "v")!.zusage!;

  beforeAll(() => {
    resetDatabaseForTests();
    const persistence = createPersistenceService();
    const angelegt = persistence.createFreshSeasonOneSave({ name: "Gespraech-Vermerk" });
    raum = erstelleCoopRaum(angelegt.saveId);
    const gs = persistence.getSaveById(raum.saveId)!.gameState;
    playerId = gs.players.find((p) => !gs.rosters.some((r) => r.playerId === p.id))!.id;
    const rosters = [...gs.rosters, { id: "gespraech", teamId: raum.frankysTeam, playerId, contractLength: 1, salary: 6, upkeep: 6, purchasePrice: 10, currentValue: 10, joinedSeasonId: gs.season.id }];
    const offen = { art: "vertrag" as const, spielerId: playerId, einsaetze: 0, spieltage: 3, abSpieltag: 1, bisSpieltag: 3, gehalten: 0, gebrochen: -8, status: "offen" as const, stand: 0 };
    const eintrag = { id: "v", katalogNr: "V1", teamId: raum.frankysTeam, seasonId: gs.seasonState.seasonId, zusage: offen };
    persistence.saveSingleplayerState(raum.saveId, { ...gs, gamePhase: "season_active", rosters, seasonState: { ...gs.seasonState, ereignisBuch: { version: 1, eintraege: [eintrag as never] } } });
  }, ZEIT);

  it("Vorschau allein zaehlt nicht, das vorgelegte Angebot schon", async () => {
    const { POST } = await import("@/app/api/contracts/renewal/route");
    const frage = (mehr: Record<string, unknown>) =>
      POST(
        new Request("http://localhost/api/contracts/renewal", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ saveId: raum.saveId, teamId: raum.frankysTeam, playerId, action: "renew", dryRun: true, ...mehr, ...schreibKontext(raum, raum.franky) }),
        }),
      );
    expect((await frage({})).status).toBe(200);
    expect(zusage().gespraech).toBeUndefined();
    expect((await frage({ angebotVorgelegt: true })).status).toBe(200);
    expect(zusage().gespraech).toBe(true);
  }, ZEIT);
});
