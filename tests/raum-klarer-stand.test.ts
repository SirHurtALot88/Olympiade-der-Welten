import { describe, expect, it } from "vitest";

import type { GameState, LineupDraft } from "@/lib/data/olyDataTypes";
import { sitzeAlsHeader, sitzeAusHeader } from "@/lib/room/raum-sitze";
import { spieltagStandFuerRaum, standTextFuer, standWarteText } from "@/lib/room/spieltag-stand";
import type { OlyRoomState, RoomParticipant } from "@/types/game";

function person(participantId: string, displayName: string, role: "host" | "player"): RoomParticipant {
  return { participantId, displayName, role, connectionStatus: "online", controlledTeamIds: [], readyState: "not_ready" } as unknown as RoomParticipant;
}

const raum = {
  roomParticipants: [person("p1", "Chris", "host"), person("p2", "Franky", "player")],
  teamOwnership: [
    { teamId: "A-A", controllerType: "human", participantId: "p1" },
    { teamId: "B-B", controllerType: "human", participantId: "p2" },
    { teamId: "C-C", controllerType: "ai", participantId: null },
  ],
} as unknown as Pick<OlyRoomState, "roomParticipants" | "teamOwnership">;

function stand(drafts: Array<{ teamId: string; status: LineupDraft["status"] }>, extra: Partial<GameState> = {}) {
  const gameState = {
    season: { id: "season-1", currentMatchday: 2 },
    matchdayState: { matchdayId: "matchday-2" },
    gamePhase: "season_active",
    teams: [{ teamId: "A-A" }, { teamId: "B-B" }, { teamId: "C-C" }],
    rosters: [{ teamId: "A-A" }],
    seasonState: {
      lineupDrafts: drafts.map((draft) => ({ ...draft, seasonId: "season-1", matchdayId: "matchday-2", entries: [{}] })),
      teamControlSettings: {
        "A-A": { teamId: "A-A", controlMode: "manual", ownerId: "user_local" },
        "B-B": { teamId: "B-B", controlMode: "manual", ownerId: "franky_local" },
      },
    },
    ...extra,
  } as unknown as GameState;
  return spieltagStandFuerRaum(gameState, raum);
}

describe("Stand des Spieltags im Raum", () => {
  it("nennt, wer abgegeben hat und auf wen gewartet wird", () => {
    const s = stand([{ teamId: "A-A", status: "locked" }, { teamId: "B-B", status: "submitted" }]);
    expect(s.art).toBe("aufstellen");
    expect(s.spieltag).toBe(2);
    expect(s.teilnehmer.map((entry) => `${entry.name}: ${standTextFuer(entry)}`)).toEqual([
      "Chris: abgegeben",
      "Franky: aufgestellt, noch nicht abgegeben",
    ]);
    expect(standWarteText(s)).toBe("Warten auf Franky");
  });

  it("meldet, wenn alle abgegeben haben", () => {
    const s = stand([{ teamId: "A-A", status: "locked" }, { teamId: "B-B", status: "resolved" }]);
    expect(s.art).toBe("alle_abgegeben");
    expect(standWarteText(s)).toBe("Alle haben abgegeben");
  });

  it("zeigt ohne anstehenden Spieltag nichts", () => {
    expect(stand([], { gamePhase: "season_completed" }).art).toBe("keiner");
  });

  it("gibt gespeicherte Sitzplaetze ueber die Kopfzeile weiter", () => {
    const sitze = [{ roomCode: "ABCD-1234", seatToken: "t:1" }];
    expect(sitzeAusHeader(sitzeAlsHeader(sitze))).toEqual(sitze);
    expect(sitzeAusHeader(null)).toEqual([]);
  });
});
