import { describe, expect, it } from "vitest";
import { staffelBilanzText, staffelLeiterSpanne } from "@/lib/standings/punkte-format";
import { onlineRoomTeamIds, ONLINE_ROOM_TEAM_IDS } from "@/lib/room/online-room-model";

describe("Staffel-Texte folgen der Teamzahl (Liga-Format 40, 18.12.)", () => {
  it("Leiter-Spanne und Bilanz-Satz fuer 16 und 20 Teams, ohne Leiter null", () => {
    expect(staffelLeiterSpanne(16)).toBe("4,5 bis 0,5");
    expect(staffelLeiterSpanne(20)).toBe("5 bis 0");
    expect(staffelLeiterSpanne(18)).toBeNull();
    expect(staffelBilanzText(16)).toBe("Platz 1 bis 4 als 3P, 5 bis 8 als 2P, 9 bis 12 als U, 13 bis 16 als N.");
    expect(staffelBilanzText(20)).toBe("Platz 1 bis 8 als 3P, 9 bis 12 als 2P, 13 bis 16 als U, 17 bis 20 als N.");
    expect(staffelBilanzText(18)).toBeNull();
  });

  it("Raum-Teams: ohne Schalter 32, mit Liga-Format 40 die acht neuen am Ende", () => {
    const vorher = process.env.OLY_LIGA_FORMAT;
    try {
      delete process.env.OLY_LIGA_FORMAT;
      expect(onlineRoomTeamIds()).toEqual(ONLINE_ROOM_TEAM_IDS);
      process.env.OLY_LIGA_FORMAT = "40";
      const ids = onlineRoomTeamIds();
      expect(ids).toHaveLength(40);
      expect(ids.slice(0, 32)).toEqual([...ONLINE_ROOM_TEAM_IDS]);
      for (const neu of ["L-D", "C-K", "C-D", "L-B", "H-T", "P-I", "W-D", "S-E"]) expect(ids).toContain(neu);
    } finally {
      if (vorher === undefined) delete process.env.OLY_LIGA_FORMAT; else process.env.OLY_LIGA_FORMAT = vorher;
    }
  });
});
