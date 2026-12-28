import { describe, expect, it } from "vitest";

import {
  createRoomArenaState,
  darfRaumDisziplinFolgen,
  namenDieDenAbschlussAufhalten,
  setRoomArenaParticipantWeiterBereit,
} from "@/lib/room/arena-sync-state";
import type { OlyRoomState, RoomArenaState, RoomParticipant } from "@/types/game";

function teilnehmer(id: string, offline = false): RoomParticipant {
  return { participantId: id, displayName: id, connectionStatus: offline ? "offline" : "online" } as unknown as RoomParticipant;
}

function raum(arenaSyncState: RoomArenaState, offline: string[] = []): Pick<OlyRoomState, "roomParticipants" | "arenaSyncState"> {
  return { roomParticipants: ["chris", "franky", "ramona"].map((id) => teilnehmer(id, offline.includes(id))), arenaSyncState };
}

const laufend: RoomArenaState = {
  ...createRoomArenaState({ saveId: "s", matchdayId: "matchday-1", requiredParticipantIds: ["chris", "franky", "ramona"] }),
  status: "revealing",
  activeDisciplinePhase: "d2",
};

describe("Spieltag abschliessen zu zweit und zu dritt", () => {
  it("wartet auf alle anwesenden anderen, nicht auf den Aufrufer selbst", () => {
    expect(namenDieDenAbschlussAufhalten(raum(laufend), "matchday-1", "chris")).toEqual(["franky", "ramona"]);
    const einer = setRoomArenaParticipantWeiterBereit({ arenaState: laufend, participantId: "franky", bereit: true });
    expect(namenDieDenAbschlussAufhalten(raum(einer), "matchday-1", "chris")).toEqual(["ramona"]);
    const beide = setRoomArenaParticipantWeiterBereit({ arenaState: einer, participantId: "ramona", bereit: true });
    expect(namenDieDenAbschlussAufhalten(raum(beide), "matchday-1", "chris")).toEqual([]);
  });

  it("Getrennte halten nie auf", () => {
    expect(namenDieDenAbschlussAufhalten(raum(laufend, ["franky", "ramona"]), "matchday-1", "chris")).toEqual([]);
  });

  it("ohne Arena fuer diesen Spieltag wartet niemand", () => {
    expect(namenDieDenAbschlussAufhalten(raum(laufend), "matchday-2", "chris")).toEqual([]);
    expect(namenDieDenAbschlussAufhalten(raum({ ...laufend, status: "idle" }), "matchday-1", "chris")).toEqual([]);
  });

  it("ein Bereit aus Disziplin 1 zaehlt nicht fuer den Abschluss nach Disziplin 2", () => {
    const d1 = setRoomArenaParticipantWeiterBereit({ arenaState: { ...laufend, activeDisciplinePhase: "d1" }, participantId: "franky", bereit: true });
    expect(namenDieDenAbschlussAufhalten(raum({ ...d1, activeDisciplinePhase: "d2" }), "matchday-1", "chris")).toContain("franky");
  });
});

describe("Gast wird nicht aus seinem Spiel gezogen", () => {
  it("folgt nicht, solange sein Spiel laeuft; danach und als Host schon", () => {
    expect(darfRaumDisziplinFolgen({ istHost: false, schautDisziplinId: "staffel", eigeneDisziplinId: "staffel" })).toBe(false);
    expect(darfRaumDisziplinFolgen({ istHost: false, schautDisziplinId: null, eigeneDisziplinId: "staffel" })).toBe(true);
    expect(darfRaumDisziplinFolgen({ istHost: true, schautDisziplinId: "staffel", eigeneDisziplinId: "staffel" })).toBe(true);
  });
});
