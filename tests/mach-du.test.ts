import { describe, expect, it, vi } from "vitest";

import { machDuDeckt, machDuSchritte } from "@/app/foundation/assistentin/mach-du-modell";
import { stempleArenaBeimAnlegen } from "@/lib/arena/arena-regel";
import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";

vi.setConfig({ testTimeout: 240_000 });

function spiel(controlMode: "manual" | "ai"): { gs: GameState; teamId: string } {
  const roh = structuredClone(createSingleplayerGameState());
  roh.scenarioMeta = { ...(roh.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  const teamId = roh.teams[0]!.teamId;
  roh.teams = roh.teams.map((t) => ({ ...t, cash: 40, humanControlled: t.teamId === teamId }));
  roh.seasonState.teamControlSettings = Object.fromEntries(
    roh.teams.map((t) => [t.teamId, { controlMode: t.teamId === teamId ? controlMode : "ai" }]),
  ) as never;
  roh.gamePhase = "season_active";
  return { gs: stempleArenaBeimAnlegen(stempleSponsorRegelBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(roh))), teamId };
}

describe("Mach du", () => {
  it("nimmt Saisonstart-Wahlen samt Kapitän und Training mit, auch ohne finalisierte Transfers", () => {
    const { gs, teamId } = spiel("manual");
    const arten = machDuSchritte(gs, teamId).flatMap((s) => (s.art === "wahl" ? [s.empfehlung.art] : []));
    expect(arten).toContain("kapitaen");
    expect(arten).toContain("training");
    expect(arten).toContain("dauerkarten");
  });

  it("tut nichts für KI-Klubs und nach Spieltag 1", () => {
    const ki = spiel("ai");
    expect(machDuSchritte(ki.gs, ki.teamId)).toEqual([]);
    const { gs, teamId } = spiel("manual");
    const spaeter = { ...gs, season: { ...gs.season, currentMatchday: 2 } };
    expect(machDuSchritte(spaeter, teamId)).toEqual([]);
  });

  it("ersetzt den KI-Knopf der Wochenseite nur, wenn es alles Offene selbst erledigt", () => {
    const { gs, teamId } = spiel("manual");
    expect(machDuDeckt(gs, teamId, ["wahl"])).toBe(true);
    expect(machDuDeckt(gs, teamId, [])).toBe(true);
    const ki = spiel("ai");
    expect(machDuDeckt(ki.gs, ki.teamId, ["wahl"])).toBe(false);
  });
});
