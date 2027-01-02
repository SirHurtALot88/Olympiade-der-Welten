import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamGeneralManagerProfile } from "@/lib/foundation/team-general-managers";
import { erkenneNamen } from "@/lib/namen/erkennen";
import { managerZiele } from "@/lib/namen/manager";
import { verlinkeText } from "@/lib/zeitung/verlinken";

import gmNamen from "@/data/gm-namen.json";

// Zwei echte Manager-Kennungen aus dem Katalog.
const ids = Object.keys((gmNamen as { namen: Record<string, string> }).namen);

function spielstand(alt: string, neu: string) {
  return {
    players: [],
    rosters: [],
    teams: [{ teamId: "t1", name: "Mayhem Mavericks", shortCode: "MM" }],
    seasonState: {
      teamGeneralManagers: { t1: { teamId: "t1", gmId: neu } },
      managerWechsel: [{ seasonId: "s", matchdayId: "m", spieltag: 7, teamId: "t1", alterGmId: alt, neuerGmId: neu, grund: "board_objective_missed" }],
    },
  } as unknown as GameState;
}

describe("Manager sind anklickbar wie Spieler und Klubs", () => {
  const finde = () => ids.filter((id) => getTeamGeneralManagerProfile(id)).slice(0, 2) as [string, string];

  it("erkennt den Amtierenden und den Entlassenen, mit Grund auf der Karte", () => {
    const [alt, neu] = finde();
    const gs = spielstand(alt, neu);
    const altName = getTeamGeneralManagerProfile(alt)!.name;
    const neuName = getTeamGeneralManagerProfile(neu)!.name;
    const stuecke = erkenneNamen(`${altName} muss gehen, ${neuName} kommt.`, gs).filter((s) => typeof s !== "string");
    expect(stuecke.map((s) => [s.art, s.name, s.klubId])).toEqual([
      ["manager", altName, "t1"],
      ["manager", neuName, "t1"],
    ]);
    expect(stuecke[0]!.info!.verein).toBe("zuletzt Mayhem Mavericks, entlassen: Saisonziel verfehlt");
    expect(stuecke[1]!.info!.verein).toBe("Manager: Mayhem Mavericks");
  });

  it("verlinkt auch in der Zeitung, samt Genitiv-s", () => {
    const [alt, neu] = finde();
    const gs = spielstand(alt, neu);
    const name = getTeamGeneralManagerProfile(neu)!.name;
    const text = verlinkeText([`${name}s Kurs gefällt nicht allen.`], managerZiele(gs));
    expect(text[0]).toMatchObject({ art: "manager", name: `${name}s`, klubId: "t1" });
  });
});
