import { describe, expect, it, vi } from "vitest";

import { ticketsSaisonbetrag, ticketsSaisonTeile } from "@/lib/arena/arena-guv";
import { stempleArenaBeimAnlegen } from "@/lib/arena/arena-regel";
import { setzeDauerkarten } from "@/lib/arena/arena-stand";
import type { GameState } from "@/lib/data/olyDataTypes";
import { setzePraemienPlan } from "@/lib/finance/vorstand-praemien";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { bucheSpieltagFinanzen } from "@/lib/finance/finanzen-je-spieltag-buchung";
import { buildFinanzSeiteModell } from "@/lib/finance/finanzseite-modell";
import { buildFinancesViewModel } from "@/lib/foundation/finances/finances-view-model";
import { buildGameFlowState } from "@/lib/foundation/game-flow-controller";
import {
  offenerSaisonstartSchritt,
  SAISONSTART_WAHLEN,
  saisonstartEmpfehlung,
  saisonstartSchrittStand,
  saisonstartStand,
  saisonstartStandText,
} from "@/lib/foundation/saisonstart-wahlen";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { setTeamCaptain } from "@/lib/morale/team-captain-service";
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

/** Transfers abgeschlossen: dann steht der Kader, und die Mannschafts-Wahlen sind dran. */
const kaderSteht = (gs: GameState, teamId: string): GameState => ({
  ...gs,
  seasonState: {
    ...gs.seasonState,
    // „Transfers abgeschlossen“ heisst: der Formkarten-Bestand der Saison ist da.
    formCards: [{ seasonId: gs.season.id, teamId }],
  } as never,
});

describe("Sammelschritte im Saisonstart", () => {
  it("„Verein“ ist offen, steht hinter dem Sponsor und vor den Transfers, und führt „Weiter“", () => {
    const { gs, teamId } = spiel();
    expect(saisonstartStand(gs, teamId, "dauerkarten")).toBe("offen");
    const flow = buildGameFlowState({ gameState: gs, activeTeamId: teamId });
    const ids = flow.steps.map((s) => s.stepId);
    expect(ids.indexOf("saisonstart_verein")).toBeGreaterThan(ids.indexOf("choose_sponsor"));
    expect(ids.indexOf("saisonstart_verein")).toBeLessThan(ids.indexOf("finalize_transfers"));
    const schritt = flow.steps.find((s) => s.stepId === "saisonstart_verein")!;
    expect(schritt).toMatchObject({ status: "ready", nichtQuittierbar: true, targetPanel: "saisonstart-verein" });
  });

  it("„Mannschaft“ kommt erst mit fertigem Kader und bietet Kapitän, Training und Prämien", () => {
    const { gs, teamId } = spiel();
    expect(saisonstartSchrittStand(gs, teamId, "mannschaft")).toBe("entfaellt");
    const fertig = kaderSteht(gs, teamId);
    expect(saisonstartSchrittStand(fertig, teamId, "mannschaft")).toBe("offen");
    for (const art of ["kapitaen", "training", "praemien"] as const) {
      expect(saisonstartStand(fertig, teamId, art), art).toBe("offen");
      expect(saisonstartEmpfehlung(fertig, teamId, art)?.kurz, art).toBeTruthy();
      expect(saisonstartStandText(fertig, teamId, art), art).toContain(art === "training" ? "noch nicht bestätigt" : "noch offen");
    }
  });

  it("ist nach den Wahlen erledigt; ein verlorener Kapitän ist wieder offen", () => {
    const { gs, teamId } = spiel();
    let stand = setzeDauerkarten(kaderSteht(gs, teamId), teamId, "viel");
    const seasonId = stand.season.id;
    const kapitaen = saisonstartEmpfehlung(stand, teamId, "kapitaen")!;
    if (kapitaen.art !== "kapitaen") throw new Error("falsche Art");
    stand = setTeamCaptain(stand, teamId, kapitaen.kapitaenId);
    stand = {
      ...stand,
      seasonState: {
        ...stand.seasonState,
        trainingIntensityConfirmations: { [teamId]: { teamId, seasonId, confirmedAt: "x", sourcePlanId: "t" } },
      },
    };
    const praemien = setzePraemienPlan(stand, teamId, { siegStufe: 0, treueStufe: 0 });
    expect(praemien.ok).toBe(true);
    stand = praemien.gameState;
    for (const art of ["dauerkarten", "kapitaen", "training", "praemien"] as const) {
      expect(saisonstartStand(stand, teamId, art), art).toBe("erledigt");
    }
    const ohne = { ...stand, rosters: stand.rosters.filter((r) => r.playerId !== kapitaen.kapitaenId) };
    expect(saisonstartStand(ohne, teamId, "kapitaen")).toBe("offen");
  });

  it("KI und delegierte Teams sehen nichts, der Startdraft wird abgewartet, nach Spieltag 1 ist es vorbei", () => {
    const { gs, teamId } = spiel();
    const fertig = kaderSteht(gs, teamId);
    for (const art of [...SAISONSTART_WAHLEN.verein, ...SAISONSTART_WAHLEN.mannschaft]) {
      expect(saisonstartStand(fertig, gs.teams[1]!.teamId, art), art).toBe("entfaellt");
      expect(saisonstartStand(delegiere(fertig, teamId), teamId, art), art).toBe("entfaellt");
    }
    expect(offenerSaisonstartSchritt(delegiere(fertig, teamId), teamId)).toBeNull();
    const imDraft = { ...fertig, seasonState: { ...fertig.seasonState, ligaDraft: { saisonId: gs.season.id, status: "laeuft" } as never } };
    expect(offenerSaisonstartSchritt(imDraft, teamId)).toBeNull();
    const gespielt = bucheSpieltagFinanzen(fertig, gs.season.matchdayIds![0]!);
    expect(offenerSaisonstartSchritt(gespielt, teamId)).toBeNull();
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
