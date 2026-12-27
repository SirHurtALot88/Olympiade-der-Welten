/**
 * ZU ZWEIT OHNE FALLEN (Stabilitaetstest 23.12., Punkte 2 und 3).
 *
 *  - Wer sich mit dem Zugang anmeldet, dem ein Platz gehoert, bekommt ihn auf jedem Geraet zurueck; ein fremder oder fehlender
 *    Zugang wird abgewiesen.
 *  - Raum und Spielstand sagen dasselbe: ein Team, das der Raum der KI gibt, bleibt nicht als Team von Hand im Spielstand
 *    haengen, auch nicht ueber das beim Spielstart gewaehlte Team (`newGameFlow.selectedTeamId`).
 */
import { beforeEach, describe, expect, it } from "vitest";

import { protectManualPlayerTeams } from "@/lib/ai/ai-preseason-manual-team-guard";
import { applyGameModeOwnership } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { meineRaeume } from "@/lib/room/meine-raeume";
import { RAUM_VOLL_MELDUNG } from "@/lib/room/room-session-fehler";
import {
  createRoom,
  joinRoom,
  rejoinRoom,
  resetRuntimeRoomsForTests,
  setParticipantReadyState,
  startRoom,
} from "@/lib/room/room-store";

const CHRIS = { displayName: "Chris", ownerId: "user_local" };
const FRANKY = { displayName: "Franky", ownerId: "franky_remote_placeholder" };
const FREMD = { displayName: "Gast", ownerId: "jemand_anderes" };
const AUFBAU_ZEITGRENZE_MS = 120_000;

beforeEach(() => {
  resetRuntimeRoomsForTests();
});

function raumZuZweit() {
  const host = createRoom("s-host", {}, CHRIS);
  const gast = joinRoom(host.room.roomCode, "s-gast", {}, FRANKY);
  if (!gast.ok) throw new Error(gast.error);
  return { room: host.room, code: host.room.roomCode, hostSitz: host.seat, gastSitz: gast.seat };
}

describe("Zurueck in den Raum von einem neuen Geraet", () => {
  it("der Host und der Mitspieler bekommen mit ihrem Zugang ihren Platz zurueck", () => {
    const { code, hostSitz, gastSitz } = raumZuZweit();

    const hostNeu = joinRoom(code, "s-host-2", { displayName: "egal" }, CHRIS);
    expect(hostNeu.ok).toBe(true);
    if (!hostNeu.ok) return;
    expect(hostNeu.seat.role).toBe("A");
    expect(hostNeu.seat.participantId).toBe(hostSitz.participantId);
    expect(hostNeu.seat.seatToken).not.toBe(hostSitz.seatToken);
    // Der alte Browser ist damit draussen.
    expect(rejoinRoom(code, hostSitz.seatToken, "s-host-alt").ok).toBe(false);

    const gastNeu = joinRoom(code, "s-gast-2", {}, FRANKY);
    expect(gastNeu.ok && gastNeu.seat.role).toBe("B");
    expect(gastNeu.ok && gastNeu.seat.participantId).toBe(gastSitz.participantId);
    expect(gastNeu.ok && gastNeu.room.state.roomParticipants).toHaveLength(2);
  });

  it("ein fremder Zugang wird abgewiesen, wenn alle drei Plaetze vergeben sind", () => {
    const { code } = raumZuZweit();
    expect(joinRoom(code, "s-ramona", {}, { displayName: "Ramona", ownerId: "ramona_local" }).ok).toBe(true);
    const ergebnis = joinRoom(code, "s-3", {}, FREMD);
    expect(ergebnis).toEqual({ ok: false, error: RAUM_VOLL_MELDUNG });
  });

  it("ohne Anmeldung zaehlt der eingegebene Name nie als Nachweis", () => {
    const { code } = raumZuZweit();
    expect(joinRoom(code, "s-ramona", { displayName: "Ramona" }, null).ok).toBe(true);
    expect(joinRoom(code, "s-3", { displayName: "Chris" }, null)).toEqual({ ok: false, error: RAUM_VOLL_MELDUNG });
    expect(joinRoom(code, "s-4", { displayName: "Franky" })).toEqual({ ok: false, error: RAUM_VOLL_MELDUNG });
  });

  it("die Startseite findet den Raum auch ueber den Zugang, ohne gespeicherten Sitzplatz", () => {
    const { code } = raumZuZweit();
    expect(meineRaeume([], CHRIS.ownerId).map((raum) => [raum.roomCode, raum.istHost])).toEqual([[code, true]]);
    expect(meineRaeume([], FRANKY.ownerId).map((raum) => [raum.roomCode, raum.istHost])).toEqual([[code, false]]);
    expect(meineRaeume([], FREMD.ownerId)).toEqual([]);
    expect(meineRaeume([], null)).toEqual([]);
  });
});

describe("Zwei-Spieler-Modus behaelt die gewaehlten Klubs (24.12.)", () => {
  it(
    "1 + 1 ersetzt die im Spielstand gewaehlten Klubs nicht durch die festen Standardteams",
    () => {
      resetDatabaseForTests();
      const persistence = createPersistenceService();
      const angelegt = persistence.createFreshSeasonOneSave({ name: "Zwei eigene Klubs" });
      const [meins, seins] = angelegt.gameState.teams.map((team) => team.teamId).filter((id) => !["P-S", "M-S"].includes(id));
      const stand = applyGameModeOwnership(angelegt.gameState, { saveMode: "online_1v1", chrisTeamIds: [meins!], frankyTeamIds: [seins!] });
      persistence.saveSingleplayerState(angelegt.saveId, stand);

      const host = createRoom("s-1", { saveId: angelegt.saveId, preset: "chris_1_franky_1_rest_ai" }, CHRIS, { persistence });
      const gast = joinRoom(host.room.roomCode, "s-2", {}, FRANKY, { persistence });
      if (!gast.ok) throw new Error(gast.error);
      const vonHand = gast.room.state.teamOwnership.filter((e) => e.controllerType === "human").map((e) => [e.teamId, e.userId]);
      expect(vonHand.sort()).toEqual([[meins, CHRIS.ownerId], [seins, FRANKY.ownerId]].sort());

      setParticipantReadyState(host.room.roomCode, host.seat.seatToken, true);
      setParticipantReadyState(host.room.roomCode, gast.seat.seatToken, true);
      expect(startRoom(host.room.roomCode, host.seat.seatToken, { persistence }).ok).toBe(true);
      const nachStart = persistence.getSaveById(angelegt.saveId)!.gameState.seasonState.teamControlSettings!;
      expect([nachStart[meins!]?.controlMode, nachStart[seins!]?.controlMode]).toEqual(["manual", "manual"]);
      expect(["P-S", "M-S"].map((id) => nachStart[id]?.controlMode)).toEqual(["ai", "ai"]);
    },
    AUFBAU_ZEITGRENZE_MS,
  );
});

describe("Raum und Spielstand stimmen ueberein", () => {
  it(
    "Raum aus einem Solo-Stand mit anderem Team: das alte Team wird KI und bleibt es ueber den Saisonwechsel; ein Widerspruch heilt beim Wiederverbinden",
    () => {
      resetDatabaseForTests();
      const persistence = createPersistenceService();
      const angelegt = persistence.createFreshSeasonOneSave({ name: "Solo mit anderem Team" });
      // Solo-Team, das das Preset "1+1" (fest P-S und M-S) nicht vergibt.
      const solo = angelegt.gameState.teams.find((team) => !["P-S", "M-S"].includes(team.teamId))!.teamId;
      const soloStand = applyGameModeOwnership(angelegt.gameState, { saveMode: "solo_1", chrisTeamIds: [solo], frankyTeamIds: [] });
      persistence.saveSingleplayerState(angelegt.saveId, {
        ...soloStand,
        seasonState: {
          ...soloStand.seasonState,
          newGameFlow: { ...(soloStand.seasonState.newGameFlow ?? { active: true }), selectedTeamId: solo },
        },
      } as typeof soloStand);

      const host = createRoom("s-1", { saveId: angelegt.saveId, preset: "chris_1_franky_1_rest_ai" }, CHRIS, { persistence });
      const code = host.room.roomCode;
      const gast = joinRoom(code, "s-2", {}, FRANKY, { persistence });
      if (!gast.ok) throw new Error(gast.error);
      setParticipantReadyState(code, host.seat.seatToken, true);
      setParticipantReadyState(code, gast.seat.seatToken, true);
      expect(startRoom(code, host.seat.seatToken, { persistence }).ok).toBe(true);

      const nachStart = persistence.getSaveById(angelegt.saveId)!.gameState;
      expect(nachStart.seasonState.teamControlSettings?.[solo]?.controlMode).toBe("ai");
      expect(nachStart.seasonState.newGameFlow?.selectedTeamId).not.toBe(solo);
      // Der Schutz vor dem Saisonwechsel darf das abgegebene Team nicht wieder zum Menschenteam machen.
      const geschuetzt = protectManualPlayerTeams(nachStart);
      expect(geschuetzt.seasonState.teamControlSettings?.[solo]?.controlMode).toBe("ai");

      // Ein bestehender Raum mit dem Widerspruch (Team im Spielstand von Hand, im Raum KI) heilt beim Wiederverbinden.
      persistence.saveSingleplayerState(angelegt.saveId, {
        ...nachStart,
        seasonState: {
          ...nachStart.seasonState,
          teamControlSettings: {
            ...nachStart.seasonState.teamControlSettings,
            [solo]: { ...nachStart.seasonState.teamControlSettings![solo]!, controlMode: "manual", ownerId: "user_local" },
          },
        },
      });
      expect(rejoinRoom(code, host.seat.seatToken, "s-1b", { persistence }).ok).toBe(true);
      const geheilt = persistence.getSaveById(angelegt.saveId)!.gameState;
      expect(geheilt.seasonState.teamControlSettings?.[solo]?.controlMode).toBe("ai");
      expect(geheilt.seasonState.teamControlSettings?.["P-S"]?.controlMode).toBe("manual");
      expect(geheilt.seasonState.teamControlSettings?.["M-S"]?.controlMode).toBe("manual");
    },
    AUFBAU_ZEITGRENZE_MS,
  );
});
