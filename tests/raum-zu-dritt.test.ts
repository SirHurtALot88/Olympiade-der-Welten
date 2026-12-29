/**
 * ZU DRITT IM RAUM (27.12.): Chris, Franky und Ramona spielen in einem Spiel.
 *
 *  - Drei Plaetze (A, B, C); wer Franky und wer Ramona ist, sagt der Zugang, ohne Login die Reihenfolge.
 *  - Der zweite Gast nimmt niemandem ein Team weg.
 *  - Zwei Personen und Raeume von vor dem 27.12. bleiben, wie sie waren.
 */
import { beforeEach, describe, expect, it } from "vitest";

import {
  FRANKY_OWNER_ID,
  RAMONA_OWNER_ID,
  applyGameModeOwnership,
} from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { entsperreSpielstand, sperreSpielstand } from "@/lib/persistence/schreibsperre";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { resolveRoomParticipantActiveOwnerId } from "@/lib/room/online-room-model";
import { RAUM_VOLL_MELDUNG } from "@/lib/room/room-session-fehler";
import {
  applyRoomTeamSelection,
  createRoom,
  getRoom,
  joinRoom,
  markDisconnected,
  rehydrateRuntimeRoomsFromPersistence,
  rejoinRoom,
  resetRuntimeRoomsForTests,
  setParticipantReadyState,
  startRoom,
} from "@/lib/room/room-store";
import { spieltagStandFuerRaum, standWarteText } from "@/lib/room/spieltag-stand";

const CHRIS = { displayName: "Chris", ownerId: "user_local" };
const FRANKY = { displayName: "Franky", ownerId: FRANKY_OWNER_ID };
const RAMONA = { displayName: "Ramona", ownerId: RAMONA_OWNER_ID };
const AUFBAU_ZEITGRENZE_MS = 180_000;

beforeEach(() => {
  resetRuntimeRoomsForTests();
});

type Raum = NonNullable<ReturnType<typeof getRoom>>;
type Sitzung = typeof CHRIS | null;

function teamsVon(room: Raum, participantId: string) {
  return room.state.teamOwnership
    .filter((eintrag) => eintrag.controllerType === "human" && eintrag.participantId === participantId)
    .map((eintrag) => eintrag.teamId)
    .sort();
}

function raumZuDritt(input: { host?: Sitzung; gast?: Sitzung; dritter?: Sitzung } = {}) {
  const host = createRoom("s-a", {}, input.host);
  const gast = joinRoom(host.room.roomCode, "s-b", {}, input.gast);
  if (!gast.ok) throw new Error(gast.error);
  const dritter = joinRoom(host.room.roomCode, "s-c", {}, input.dritter);
  if (!dritter.ok) throw new Error(dritter.error);
  return { room: host.room, code: host.room.roomCode, a: host.seat, b: gast.seat, c: dritter.seat };
}

describe("drei Plaetze", () => {
  it("ohne Anmeldung ist der erste Gast Franky und der zweite Ramona, ein vierter wird abgewiesen", () => {
    const { room, code, b, c } = raumZuDritt();
    expect([b.role, c.role]).toEqual(["B", "C"]);
    expect(room.state.roomParticipants.map((p) => [p.displayName, resolveRoomParticipantActiveOwnerId(p)])).toEqual([
      ["Chris", "user_local"],
      ["Franky", FRANKY_OWNER_ID],
      ["Ramona", RAMONA_OWNER_ID],
    ]);
    expect(Object.keys(room.state.players).filter((role) => room.state.players[role as "A"])).toEqual(["A", "B", "C"]);
    expect(joinRoom(code, "s-d", { displayName: "Vierte" })).toEqual({ ok: false, error: RAUM_VOLL_MELDUNG });
  });

  it("zweimal derselbe getippte Name bekommt den Namen des Platzes", () => {
    const host = createRoom("s-a", {});
    joinRoom(host.room.roomCode, "s-b", { displayName: "Franky" });
    const dritter = joinRoom(host.room.roomCode, "s-c", { displayName: "Franky" });
    expect(dritter.ok && dritter.room.state.roomParticipants.map((p) => p.displayName)).toEqual(["Chris", "Franky", "Ramona"]);
  });

  it("der Zugang entscheidet: kommt Ramona zuerst, ist sie trotzdem Ramona", () => {
    const { room } = raumZuDritt({ host: CHRIS, gast: RAMONA, dritter: FRANKY });
    expect(room.state.roomParticipants.map((p) => resolveRoomParticipantActiveOwnerId(p))).toEqual([
      "user_local",
      RAMONA_OWNER_ID,
      FRANKY_OWNER_ID,
    ]);
  });

  it("alle drei haben Teams, keines doppelt, und wer zuerst da war, behaelt seine", () => {
    const host = createRoom("s-a", { preset: "chris_2_franky_2_rest_ai" });
    const gast = joinRoom(host.room.roomCode, "s-b", {});
    if (!gast.ok) throw new Error(gast.error);
    const vorherChris = teamsVon(host.room, host.seat.participantId);
    const vorherFranky = teamsVon(host.room, gast.seat.participantId);
    const dritter = joinRoom(host.room.roomCode, "s-c", {});
    if (!dritter.ok) throw new Error(dritter.error);
    expect(teamsVon(host.room, host.seat.participantId)).toEqual(vorherChris);
    expect(teamsVon(host.room, gast.seat.participantId)).toEqual(vorherFranky);
    const ramona = teamsVon(host.room, dritter.seat.participantId);
    expect(ramona).toEqual(["B-B", "H-R"]);
    expect(new Set([...vorherChris, ...vorherFranky, ...ramona]).size).toBe(6);
  });

  it("der Host teilt Teams an alle drei zu, ein Team nie an zwei", () => {
    const { room, code, a, b, c } = raumZuDritt();
    const doppelt = applyRoomTeamSelection(code, a.seatToken, { chrisTeamIds: ["M-M"], frankyTeamIds: ["D-P"], ramonaTeamIds: ["D-P"] });
    expect(doppelt.ok).toBe(false);
    const ok = applyRoomTeamSelection(code, a.seatToken, { chrisTeamIds: ["M-M"], frankyTeamIds: ["D-P"], ramonaTeamIds: ["C-S"] });
    expect(ok.ok).toBe(true);
    expect([a, b, c].map((sitz) => teamsVon(room, sitz.participantId))).toEqual([["M-M"], ["D-P"], ["C-S"]]);
  });

  it("die dritte Person kommt nach Trennung und Server-Neustart auf ihren Platz zurueck", () => {
    const { code, c } = raumZuDritt({ host: CHRIS, gast: FRANKY, dritter: RAMONA });
    markDisconnected("s-c");
    expect(getRoom(code)!.state.roomParticipants[2]!.connectionStatus).toBe("offline");

    resetRuntimeRoomsForTests();
    rehydrateRuntimeRoomsFromPersistence();
    const zurueck = rejoinRoom(code, c.seatToken, "s-c-2");
    expect(zurueck.ok && zurueck.seat.role).toBe("C");
    expect(zurueck.ok && resolveRoomParticipantActiveOwnerId(zurueck.room.state.roomParticipants[2]!)).toBe(RAMONA_OWNER_ID);

    const neuesGeraet = joinRoom(code, "s-c-3", {}, RAMONA);
    expect(neuesGeraet.ok && neuesGeraet.seat.participantId).toBe(c.participantId);
  });
});

describe("mit Spielstand", () => {
  function standMitDreiKlubs(persistence: ReturnType<typeof createPersistenceService>) {
    const angelegt = persistence.createFreshSeasonOneSave({ name: "Drei eigene Klubs" });
    const [meins, seins, ihres] = angelegt.gameState.teams
      .map((team) => team.teamId)
      .filter((id) => !["P-S", "M-S", "B-B"].includes(id));
    const stand = applyGameModeOwnership(angelegt.gameState, {
      saveMode: "online_1v1",
      chrisTeamIds: [meins!],
      frankyTeamIds: [seins!],
      ramonaTeamIds: [ihres!],
    });
    persistence.saveSingleplayerState(angelegt.saveId, stand);
    return { saveId: angelegt.saveId, klubs: [meins!, seins!, ihres!] };
  }

  const besitzer = (persistence: ReturnType<typeof createPersistenceService>, saveId: string, klubs: string[]) =>
    klubs.map((id) => persistence.getSaveById(saveId)!.gameState.seasonState.teamControlSettings![id]?.ownerId);

  it(
    "jeder bekommt seine gewaehlten Klubs, und Start und Spielstand behalten alle drei",
    () => {
      resetDatabaseForTests();
      const persistence = createPersistenceService();
      const { saveId, klubs } = standMitDreiKlubs(persistence);

      const host = createRoom("s-a", { saveId, preset: "chris_1_franky_1_rest_ai" }, CHRIS, { persistence });
      const gast = joinRoom(host.room.roomCode, "s-b", {}, FRANKY, { persistence });
      const dritte = joinRoom(host.room.roomCode, "s-c", {}, RAMONA, { persistence });
      if (!gast.ok || !dritte.ok) throw new Error("Beitritt gescheitert");
      expect([host.seat, gast.seat, dritte.seat].map((sitz) => teamsVon(host.room, sitz.participantId))).toEqual(klubs.map((id) => [id]));

      for (const sitz of [host.seat, gast.seat, dritte.seat]) setParticipantReadyState(host.room.roomCode, sitz.seatToken, true);
      expect(startRoom(host.room.roomCode, host.seat.seatToken, { persistence }).ok).toBe(true);
      expect(besitzer(persistence, saveId, klubs)).toEqual(["user_local", FRANKY_OWNER_ID, RAMONA_OWNER_ID]);

      const stand = spieltagStandFuerRaum(persistence.getSaveById(saveId)!.gameState, host.room.state);
      // Ramona steht auf Halbautomatik: ihre Einsatzliste stellt die KI, auf sie wartet niemand.
      expect(standWarteText(stand)).toBe("Warten auf Chris und Franky");
      expect(stand.teilnehmer.map((t) => [t.name, t.teams])).toEqual([["Chris", 1], ["Franky", 1], ["Ramona", 0]]);
    },
    AUFBAU_ZEITGRENZE_MS,
  );

  it(
    "zu zweit gestartet bleiben Ramonas Klubs ihre; kommt sie spaeter, bekommt sie genau diese",
    () => {
      resetDatabaseForTests();
      const persistence = createPersistenceService();
      const { saveId, klubs } = standMitDreiKlubs(persistence);

      const host = createRoom("s-a", { saveId, preset: "chris_1_franky_1_rest_ai" }, CHRIS, { persistence });
      const gast = joinRoom(host.room.roomCode, "s-b", {}, FRANKY, { persistence });
      if (!gast.ok) throw new Error(gast.error);
      for (const sitz of [host.seat, gast.seat]) setParticipantReadyState(host.room.roomCode, sitz.seatToken, true);
      expect(startRoom(host.room.roomCode, host.seat.seatToken, { persistence }).ok).toBe(true);
      expect(besitzer(persistence, saveId, klubs)).toEqual(["user_local", FRANKY_OWNER_ID, RAMONA_OWNER_ID]);

      const dritte = joinRoom(host.room.roomCode, "s-c", {}, RAMONA, { persistence });
      if (!dritte.ok) throw new Error(dritte.error);
      expect([host.seat, gast.seat, dritte.seat].map((sitz) => teamsVon(host.room, sitz.participantId))).toEqual(klubs.map((id) => [id]));
    },
    AUFBAU_ZEITGRENZE_MS,
  );
});

describe("ein langer Lauf rechnet auf dem Spielstand des Raums", () => {
  it("Teams umteilen wird mit der Meldung des Laufs abgelehnt, die Zuordnung im Raum bleibt; danach geht es", () => {
    const { room, code, a, b } = raumZuDritt();
    const { saveId } = room.state.multiplayerRoom;
    const vorher = teamsVon(room, b.participantId);
    const auswahl = { chrisTeamIds: teamsVon(room, a.participantId), frankyTeamIds: vorher.slice(1), ramonaTeamIds: [] };
    sperreSpielstand(saveId, "Die Klubs verhandeln gerade.");
    try {
      expect(applyRoomTeamSelection(code, a.seatToken, auswahl)).toEqual({ ok: false, error: "Die Klubs verhandeln gerade." });
      expect(teamsVon(getRoom(code)!, b.participantId)).toEqual(vorher);
    } finally {
      entsperreSpielstand(saveId);
    }
    expect(applyRoomTeamSelection(code, a.seatToken, auswahl).ok).toBe(true);
    expect(teamsVon(getRoom(code)!, b.participantId)).toEqual(vorher.slice(1));
  });
});
