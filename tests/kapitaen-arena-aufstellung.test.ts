import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { FORMKARTEN_ECHT_DISCIPLINE_IDS } from "@/lib/battle/formkarten-echt-disziplinen";
import { KAPITAEN_ARENA_FAKTOR, buildArenaAufstellung, kapitaenZuschlag } from "@/lib/foundation/battle-arena/arena-aufstellung-adapter";

/**
 * KAPITAEN IN DER ARENA (Chris 28.11.: „conan hatte captain, der captain wurde nicht eingerechnet“). Der Motor kannte den Captain nicht;
 * jetzt reist er als Zuschlag (+50 % der Disziplin-Eignung, wie `captainMultiplier` 1,5 der Legacy-Wertung) im Formkanal des
 * Aufstellungseintrags — in JEDER Disziplin mit gespielter Karte, also in allen zwanzig.
 */
function spielstand(disciplineId: string, captainId: string | null) {
  const spieler = ["a", "b"].map((id) => ({ id, name: `Name ${id}`, className: undefined, disciplineRatings: { [disciplineId]: id === "a" ? 86 : 32 } }));
  return {
    players: spieler,
    rosters: spieler.map((s) => ({ id: `roster-${s.id}`, teamId: "t1", playerId: s.id })),
    disciplines: [{ id: disciplineId, name: disciplineId, category: "mental" }],
    seasonState: {
      formCards: [],
      formCardPlans: [],
      lineupDrafts: [
        {
          lineupId: "l1",
          saveId: "s1",
          seasonId: "season-1",
          matchdayId: "md-1",
          teamId: "t1",
          status: "draft",
          entries: spieler.map((s, i) => ({
            disciplineId,
            disciplineSide: "d1",
            slotIndex: i,
            playerId: s.id,
            activePlayerId: `roster-${s.id}`,
            isCaptain: s.id === captainId,
          })),
        },
      ],
    },
  } as unknown as GameState;
}

describe("Kapitaen in der Arena-Aufstellung", () => {
  it("Zuschlag = 50 % der Eignung, ohne Eignung 0", () => {
    expect(KAPITAEN_ARENA_FAKTOR).toBe(0.5);
    expect(kapitaenZuschlag(86)).toBe(43);
    expect(kapitaenZuschlag(null)).toBe(0);
    expect(kapitaenZuschlag(-3)).toBe(0);
  });

  it.each(["speed-schach", "time-trial", "basketball"])("%s: nur der Captain bekommt den Zuschlag, der andere bleibt bei Form 0", (disciplineId) => {
    expect(FORMKARTEN_ECHT_DISCIPLINE_IDS.has(disciplineId)).toBe(true);
    const a = buildArenaAufstellung(spielstand(disciplineId, "a"), "t1", "md-1");
    expect(a["Name a"]!.form).toBe(43);
    expect(a["Name b"]!.form).toBe(0);
  });

  it("ohne Captain bleibt alles beim Alten", () => {
    const a = buildArenaAufstellung(spielstand("speed-schach", null), "t1", "md-1");
    expect(a["Name a"]!.form).toBe(0);
    expect(a["Name b"]!.form).toBe(0);
  });
});
