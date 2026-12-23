import { describe, expect, it } from "vitest";

import { advanceRoomFlow, createRoom, joinRoom, runRoomAiAutoStep, setParticipantReadyState, startRoom } from "@/lib/room/room-store";
import { describeRoomFlowButton, ROOM_FLOW_STEPS } from "@/lib/room/room-flow-controller";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";

// Minimal in-memory persistence so startRoom's co-op save creation never touches sqlite here.
function fakePersistence(): PersistenceService {
  const saves = new Map<string, PersistedSaveGame>();
  return {
    getSaveById: (saveId: string) => saves.get(saveId) ?? null,
    createFreshSeasonOneSave: (input?: { saveId?: string; name?: string; status?: "active" | "archived" | "template" }) => {
      const save = { saveId: input?.saveId ?? `fake-${saves.size}`, name: input?.name ?? "Fake", status: input?.status ?? "active" } as unknown as PersistedSaveGame;
      saves.set(save.saveId, save);
      return save;
    },
    saveSingleplayerState: (saveId: string, gameState: unknown) => {
      const save = { saveId, name: "Fake", status: "archived", gameState } as unknown as PersistedSaveGame;
      saves.set(saveId, save);
      return save;
    },
  } as unknown as PersistenceService;
}

describe("room flow controller", () => {
  it("defines the multiplayer-ready room flow steps", () => {
    expect(ROOM_FLOW_STEPS.map((step) => step.stepId)).toEqual([
      "lobby_ready",
      "sell_players",
      "buy_players",
      "facilities",
      // XP-System abgeschafft: Flow-Step "xp_spend" entfernt — Facilities → Training direkt.
      "training",
      "finalize_transfers",
      "lineup",
      "formcards",
      "arena",
      "result",
      "standings",
      "season_review",
      // Paket A (docs/MULTIPLAYER_SAISONWECHSEL_PLAN.md): Ready-Gate + Wegweiser fuer den
      // Saisonwechsel, siehe Kommentar an der Step-Definition in room-flow-controller.ts.
      "season_transition",
    ]);
    expect(ROOM_FLOW_STEPS.find((step) => step.stepId === "result")?.targetView).toBe("matchdayArena");
    expect(ROOM_FLOW_STEPS.some((step) => step.targetView === "matchdayResult")).toBe(false);
  });

  it("blocks host advance until Chris, Franky and AI readiness are complete", () => {
    const created = createRoom("socket-room-flow-a", { displayName: "Chris", preset: "chris_4_rest_ai" });
    const joined = joinRoom(created.room.roomCode, "socket-room-flow-b", { displayName: "Franky" });
    expect(joined.ok).toBe(true);
    if (!joined.ok) return;

    const chris = joined.room.state.roomParticipants.find((participant) => participant.displayName === "Chris");
    const franky = joined.room.state.roomParticipants.find((participant) => participant.displayName === "Franky");
    expect(chris?.controlledTeamIds).toHaveLength(4);
    expect(franky?.controlledTeamIds).toHaveLength(4);
    expect(joined.room.state.teamOwnership.filter((entry) => entry.controllerType === "ai")).toHaveLength(24);
    if (!chris || !franky) return;

    /**
     * HIER STAND „Warten auf Chris" — und genau das war der behobene Deadlock.
     *
     * Chris ist Host UND hat vier eigene Teams. Frueher fiel er als Host durch den
     * Bereit-Zweig hindurch und bekam „Warten auf <sich selbst>" mit `canClick: false`,
     * waehrend Franky „Warten auf Host" sah — niemand hatte einen klickbaren Knopf. Auf der
     * Room-Seite fiel das nie auf (die hat einen zweiten, eigenen Bereit-Knopf); in der
     * Foundation-Shell stand der Flow still. Gefunden vom Koop-Audit (Faelle B6/B7),
     * ausfuehrlich begruendet in lib/room/room-flow-controller.ts.
     *
     * Die neue Zusage: massgeblich ist die Bereit-PFLICHT, nicht die Rolle. Wer eigene Teams
     * hat, meldet sich selbst bereit — auch der Host. Und der Knopf muss KLICKBAR sein, sonst
     * ist der Deadlock nur umbenannt.
     */
    const chrisKnopfVorher = describeRoomFlowButton({ state: joined.room.state, participantId: chris.participantId });
    expect(chrisKnopfVorher.label).toBe("Bereit melden: Raum bereit machen");
    expect(chrisKnopfVorher.canClick).toBe(true);
    expect(chrisKnopfVorher.action).toBe("set_ready");
    // Franky sieht ebenfalls seinen eigenen Bereit-Knopf, nicht „Warten auf Host".
    const frankyKnopfVorher = describeRoomFlowButton({ state: joined.room.state, participantId: franky.participantId });
    expect(frankyKnopfVorher.canClick).toBe(true);
    expect(frankyKnopfVorher.action).toBe("set_ready");
    expect(startRoom(joined.room.roomCode, created.seat.seatToken).ok).toBe(false);

    expect(setParticipantReadyState(joined.room.roomCode, created.seat.seatToken, true).ok).toBe(true);
    const chrisReadyState = created.room.state;
    expect(describeRoomFlowButton({ state: chrisReadyState, participantId: chris.participantId }).label).toBe("Warten auf Franky");
    expect(chrisReadyState.roomFlowState.canHostAdvance).toBe(false);

    expect(setParticipantReadyState(joined.room.roomCode, joined.seat.seatToken, true).ok).toBe(true);
    const started = startRoom(joined.room.roomCode, created.seat.seatToken, { persistence: fakePersistence() });
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    expect(started.room.state.roomFlowState.step).toBe("training");
    expect(started.room.state.roomFlowState.completedParticipantIds).toHaveLength(0);
    expect(started.room.state.roomFlowState.aiAutoCompletedTeamIds).toHaveLength(0);
    expect(started.room.state.roomFlowState.canHostAdvance).toBe(false);

    const trainingButton = describeRoomFlowButton({ state: started.room.state, participantId: chris.participantId });
    expect(trainingButton.label).toBe("KI-Teams vorbereiten");
    expect(trainingButton.canClick).toBe(true);

    const aiPrepared = runRoomAiAutoStep(started.room.roomCode, created.seat.seatToken);
    expect(aiPrepared.ok).toBe(true);
    if (!aiPrepared.ok) return;
    expect(aiPrepared.room.state.roomFlowState.aiAutoCompletedTeamIds).toHaveLength(24);
    expect(aiPrepared.room.state.teamOwnership.filter((entry) => entry.controllerType === "human")).toHaveLength(8);
    expect(aiPrepared.room.state.roomFlowState.canHostAdvance).toBe(false);

    expect(setParticipantReadyState(aiPrepared.room.roomCode, created.seat.seatToken, true).ok).toBe(true);
    expect(created.room.state.roomFlowState.canHostAdvance).toBe(false);
    expect(describeRoomFlowButton({ state: created.room.state, participantId: chris.participantId }).label).toBe("Warten auf Franky");

    expect(setParticipantReadyState(aiPrepared.room.roomCode, joined.seat.seatToken, true).ok).toBe(true);
    expect(created.room.state.roomFlowState.canHostAdvance).toBe(true);
    expect(describeRoomFlowButton({ state: created.room.state, participantId: chris.participantId }).label).toBe("Weiter: Training prüfen");

    const advanced = advanceRoomFlow(aiPrepared.room.roomCode, created.seat.seatToken);
    expect(advanced.ok).toBe(true);
    if (!advanced.ok) return;
    expect(advanced.room.state.roomFlowState.step).toBe("finalize_transfers");
    expect(advanced.room.state.roomFlowState.completedParticipantIds).toHaveLength(0);
    expect(advanced.room.state.roomFlowState.aiAutoCompletedTeamIds).toHaveLength(0);
    expect(advanced.room.state.roomFlowState.canHostAdvance).toBe(false);
  }, 120_000);
});
