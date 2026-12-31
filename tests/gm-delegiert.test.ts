import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { buildGmBerichtMeldungen, mitGmBericht } from "@/lib/foundation/gm-bericht";
import { delegierterBereichFuerMeldung } from "@/lib/foundation/inbox-postfach";

const stand = (matchdayId = "matchday-3", seasonId = "season-1", gmBerichte?: unknown) =>
  ({
    season: { id: seasonId, matchdayIds: ["matchday-1", "matchday-2", "matchday-3", "matchday-4"] },
    matchdayState: { matchdayId },
    seasonState: { gmBerichte },
  }) as unknown as GameState;

const bau = (gs: GameState) => buildGmBerichtMeldungen({ saveId: "s", gameState: gs, teamId: "D-P", createdAt: "2026-12-31" });

describe("GM-Bericht", () => {
  const mit = mitGmBericht(stand(), { teamId: "D-P", art: "reparatur", schluessel: "gebaeude", titel: "Repariert", text: "Fanshop." });

  it("steht als reine Information im Postfach des eigenen Klubs", () => {
    expect(bau(mit)).toMatchObject([{ teamId: "D-P", severity: "info", status: "open", title: "Repariert" }]);
    expect(buildGmBerichtMeldungen({ saveId: "s", gameState: mit, teamId: "V-W", createdAt: "x" })).toEqual([]);
  });

  it("wird nicht doppelt angelegt und verschwindet am naechsten Spieltag", () => {
    const nochmal = mitGmBericht(mit, { teamId: "D-P", art: "reparatur", schluessel: "gebaeude", titel: "Repariert", text: "Fanshop." });
    expect(nochmal).toBe(mit);
    expect(bau(stand("matchday-4", "season-1", mit.seasonState.gmBerichte))).toEqual([]);
  });

  it("bleibt nach dem Saisonende bis zum ersten Spieltag der neuen Saison", () => {
    expect(bau(stand("matchday-1", "season-2", mit.seasonState.gmBerichte))).toHaveLength(1);
    expect(bau(stand("matchday-2", "season-2", mit.seasonState.gmBerichte))).toEqual([]);
  });

  it("zaehlt Ausfaelle zur Einsatzliste", () => {
    expect(delegierterBereichFuerMeldung({ itemId: "ausfall_verletzung:x" } as never)).toBe("einsatzliste");
  });
});
