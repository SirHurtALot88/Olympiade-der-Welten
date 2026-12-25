import { describe, expect, it, vi } from "vitest";

import { ticketsSaisonbetrag, ticketsSaisonTeile } from "@/lib/arena/arena-guv";
import { stempleArenaBeimAnlegen } from "@/lib/arena/arena-regel";
import { setzeDauerkarten } from "@/lib/arena/arena-stand";
import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { bucheSpieltagFinanzen } from "@/lib/finance/finanzen-je-spieltag-buchung";
import { buildFinanzSeiteModell } from "@/lib/finance/finanzseite-modell";
import { buildFinancesViewModel } from "@/lib/foundation/finances/finances-view-model";
import { buildGameFlowState } from "@/lib/foundation/game-flow-controller";
import { offeneSaisonstartWahl, saisonstartEmpfehlung, saisonstartStand } from "@/lib/foundation/saisonstart-wahlen";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";

vi.setConfig({ testTimeout: 240_000 });

/** Neues Spiel mit Arena vor Spieltag 1: ein selbst geführtes Team, der Rest KI. */
function spiel(): { gs: GameState; teamId: string } {
  const roh = structuredClone(createSingleplayerGameState());
  roh.scenarioMeta = { ...(roh.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  const teamId = roh.teams[0]!.teamId;
  roh.teams = roh.teams.map((t) => ({ ...t, cash: 40, humanControlled: t.teamId === teamId }));
  roh.seasonState.teamControlSettings = Object.fromEntries(
    roh.teams.map((t) => [t.teamId, { controlMode: t.teamId === teamId ? "manual" : "ai" }]),
  ) as never;
  roh.gamePhase = "season_active";
  return { gs: stempleArenaBeimAnlegen(stempleSponsorRegelBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(roh))), teamId };
}

const delegiere = (gs: GameState, teamId: string): GameState => ({
  ...gs,
  seasonState: {
    ...gs.seasonState,
    teamControlSettings: { ...gs.seasonState.teamControlSettings, [teamId]: { controlMode: "ai" } as never },
  },
});

describe("Dauerkarten als Schritt im Saisonstart", () => {
  it("ist offen, steht hinter dem Sponsor und vor den Transfers, und führt „Weiter“", () => {
    const { gs, teamId } = spiel();
    expect(saisonstartStand(gs, teamId, "dauerkarten")).toBe("offen");
    const flow = buildGameFlowState({ gameState: gs, activeTeamId: teamId });
    const ids = flow.steps.map((s) => s.stepId);
    expect(ids.indexOf("saisonstart_dauerkarten")).toBeGreaterThan(ids.indexOf("choose_sponsor"));
    expect(ids.indexOf("saisonstart_dauerkarten")).toBeLessThan(ids.indexOf("finalize_transfers"));
    const schritt = flow.steps.find((s) => s.stepId === "saisonstart_dauerkarten")!;
    expect(schritt).toMatchObject({ status: "ready", nichtQuittierbar: true, targetView: "finances" });
  });

  it("ist nach der Wahl erledigt; KI und delegierte Teams sehen ihn nicht", () => {
    const { gs, teamId } = spiel();
    const empfehlung = saisonstartEmpfehlung(gs, teamId, "dauerkarten")!;
    expect(empfehlung.art).toBe("dauerkarten");
    expect(empfehlung.grund).toContain("Auslastung");
    const danach = setzeDauerkarten(gs, teamId, "viel");
    expect(saisonstartStand(danach, teamId, "dauerkarten")).toBe("erledigt");
    expect(offeneSaisonstartWahl(danach, teamId)).toBeNull();
    expect(saisonstartStand(gs, gs.teams[1]!.teamId, "dauerkarten")).toBe("entfaellt");
    expect(saisonstartStand(delegiere(gs, teamId), teamId, "dauerkarten")).toBe("entfaellt");
  });

  it("wartet auf den Startdraft und kommt nach Spieltag 1 nicht mehr", () => {
    const { gs, teamId } = spiel();
    const imDraft = {
      ...gs,
      seasonState: { ...gs.seasonState, ligaDraft: { saisonId: gs.season.id, status: "laeuft" } as never },
    };
    expect(saisonstartStand(imDraft, teamId, "dauerkarten")).toBe("entfaellt");
    const gespielt = bucheSpieltagFinanzen(gs, gs.season.matchdayIds![0]!);
    expect(saisonstartStand(gespielt, teamId, "dauerkarten")).toBe("entfaellt");
  });
});

describe("Tickets getrennt nach Spielen und Dauerkarten", () => {
  it("beide Teile ergeben die eine Zahl, und sofort bezahlte Dauerkarten zählen in der Prognose nicht doppelt", () => {
    const { gs, teamId } = spiel();
    const gewaehlt = setzeDauerkarten(gs, teamId, "viel");
    const teile = ticketsSaisonTeile(gewaehlt, teamId);
    expect(teile.dauerkarten).toBeGreaterThan(0);
    expect(teile.spiele + teile.dauerkarten).toBeCloseTo(ticketsSaisonbetrag(gewaehlt, teamId), 2);

    const modell = buildFinanzSeiteModell(gewaehlt, teamId, buildFinancesViewModel(gewaehlt, teamId))!;
    const posten = modell.finanzen!.guvPosten!.find((p) => p.key === "tickets")!;
    expect(posten.teile!.map((t) => t.label)).toEqual(["Spiele", "Dauerkarten"]);
    // Kasse (mit Dauerkarten) + offene GuV ohne das schon erhaltene Geld.
    expect(modell.prognoseEnde).toBeCloseTo(modell.kasse + modell.finanzen!.guv - teile.dauerkarten, 0);
  });
});
