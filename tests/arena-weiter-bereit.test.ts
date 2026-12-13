import { describe, expect, it } from "vitest";
import {
  createRoomArenaState,
  getRoomArenaWeiterAnsicht,
  getRoomArenaWeiterBereitIds,
  normalizeRoomArenaState,
  setRoomArenaParticipantWeiterBereit,
  switchRoomArenaDisciplinePhase,
} from "@/lib/room/arena-sync-state";
import type { RoomParticipant } from "@/types/game";

function teilnehmer(id: string, offline = false): RoomParticipant {
  return {
    participantId: id,
    userId: id,
    displayName: id.toUpperCase(),
    connectionStatus: offline ? "offline" : "connected",
    role: "A",
    controlledTeamIds: [`team-${id}`],
    readyState: "not_ready",
    lastSeenAt: "2026-12-13T00:00:00.000Z",
  } as unknown as RoomParticipant;
}

function arena(required: string[], extra: Partial<ReturnType<typeof createRoomArenaState>> = {}) {
  return normalizeRoomArenaState({
    ...createRoomArenaState({ saveId: "s", matchdayId: "matchday-1", requiredParticipantIds: required }),
    status: "revealing",
    ...extra,
  });
}

describe("Bereitschaft am Spielende", () => {
  it("alte Raumstaende ohne Feld bleiben gueltig", () => {
    const alt = { ...arena(["a", "b"]) } as Record<string, unknown>;
    delete alt.weiterBereitParticipantIds;
    delete alt.weiterBereitFuer;
    const norm = normalizeRoomArenaState(alt as never);
    expect(norm.weiterBereitParticipantIds).toEqual([]);
    expect(norm.weiterBereitFuer).toBeNull();
    expect(getRoomArenaWeiterBereitIds(norm)).toEqual([]);
  });

  it("umschalten und alle-bereit ueber die Pflicht-Teilnehmer", () => {
    const teilnehmerListe = [teilnehmer("a"), teilnehmer("b")];
    let state = arena(["a", "b"]);
    state = setRoomArenaParticipantWeiterBereit({ arenaState: state, participantId: "a", bereit: true });
    let ansicht = getRoomArenaWeiterAnsicht({ roomParticipants: teilnehmerListe }, state, "a");
    expect(ansicht.alleBereit).toBe(false);
    expect(ansicht.selbstBereit).toBe(true);
    expect(ansicht.mitspieler?.map((m) => [m.id, m.bereit, m.selbst])).toEqual([
      ["a", true, true],
      ["b", false, false],
    ]);
    state = setRoomArenaParticipantWeiterBereit({ arenaState: state, participantId: "b", bereit: true });
    ansicht = getRoomArenaWeiterAnsicht({ roomParticipants: teilnehmerListe }, state, "b");
    expect(ansicht.alleBereit).toBe(true);
    state = setRoomArenaParticipantWeiterBereit({ arenaState: state, participantId: "b", bereit: false });
    expect(getRoomArenaWeiterBereitIds(state)).toEqual(["a"]);
  });

  it("Zuschauer (nicht in der Pflichtliste) aendert nichts", () => {
    const state = arena(["a", "b"]);
    const neu = setRoomArenaParticipantWeiterBereit({ arenaState: state, participantId: "z", bereit: true });
    expect(neu).toStrictEqual(state);
  });

  it("getrennter Teilnehmer blockiert nie", () => {
    const liste = [teilnehmer("a"), teilnehmer("b"), teilnehmer("c", true)];
    let state = arena(["a", "b", "c"]);
    state = setRoomArenaParticipantWeiterBereit({ arenaState: state, participantId: "a", bereit: true });
    state = setRoomArenaParticipantWeiterBereit({ arenaState: state, participantId: "b", bereit: true });
    const ansicht = getRoomArenaWeiterAnsicht({ roomParticipants: liste }, state, "a");
    expect(ansicht.alleBereit).toBe(true);
    expect(ansicht.mitspieler?.map((m) => m.id)).toEqual(["a", "b"]);
  });

  it("Solo und Raum mit nur einem anwesenden Menschen: kein Tor", () => {
    const solo = getRoomArenaWeiterAnsicht({ roomParticipants: [teilnehmer("a")] }, arena(["a"]), "a");
    expect(solo).toEqual({ mitspieler: null, selbstBereit: false, alleBereit: true });
    const allein = getRoomArenaWeiterAnsicht(
      { roomParticipants: [teilnehmer("a"), teilnehmer("b", true)] },
      arena(["a", "b"]),
      "a",
    );
    expect(allein.mitspieler).toBeNull();
    expect(allein.alleBereit).toBe(true);
  });

  it("neues Spiel setzt zurueck: Disziplinwechsel und andere Kennung", () => {
    let state = arena(["a", "b"]);
    state = setRoomArenaParticipantWeiterBereit({ arenaState: state, participantId: "a", bereit: true });
    expect(getRoomArenaWeiterBereitIds(state)).toEqual(["a"]);
    const gewechselt = switchRoomArenaDisciplinePhase({ arenaState: state, participantId: "a", phase: "d2" });
    expect(gewechselt.weiterBereitParticipantIds).toEqual([]);
    expect(getRoomArenaWeiterBereitIds(gewechselt)).toEqual([]);
    // Selbst ohne Reset zaehlen Haekchen eines anderen Spiels (andere Kennung) nicht mit.
    const vergessen = { ...state, activeDisciplinePhase: "d2" as const };
    expect(getRoomArenaWeiterBereitIds(vergessen)).toEqual([]);
    const nach = setRoomArenaParticipantWeiterBereit({ arenaState: vergessen, participantId: "b", bereit: true });
    expect(getRoomArenaWeiterBereitIds(nach)).toEqual(["b"]);
  });
});
