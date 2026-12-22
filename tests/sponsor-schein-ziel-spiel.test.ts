import { afterEach, describe, expect, it, vi } from "vitest";

import { buildTeamObjectiveOverview, buildTeamSeasonObjectiveSettlement, refreshTeamObjectiveState } from "@/lib/board/team-season-objectives-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { transferQuelleText } from "@/lib/finance/kontoauszug-texte";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorOhneRangNeuesSpiel } from "@/lib/resolve/sponsor-ohne-rang";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { stempleSponsorScheinZielNeuesSpiel } from "@/lib/resolve/sponsor-schein-ziel";
import { chooseSponsorOfferForAiTeams, ensureSeasonSponsorOffers, getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-service";
import { topfPlanungSponsor, topfPlanungTvAnteil } from "@/lib/sponsors/sponsor-topf-planung";
import { stempleVorlaeufig } from "@/lib/sponsors/sponsor-topf-stichtag";

vi.setConfig({ testTimeout: 240_000 });

afterEach(() => {
  delete process.env.OLY_SPONSOR_SCHEIN_ZIEL;
});

/** Neues Battle-Spiel mit unterschriebenen Sterne-Vertraegen fuer alle KI-Teams. */
function spiel(mitStempel: boolean): GameState {
  const basis = structuredClone(createSingleplayerGameState());
  basis.scenarioMeta = { ...(basis.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  basis.seasonState.leagueByTeamId = Object.fromEntries(basis.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
  let gs = stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(basis)));
  gs = stempleSponsorOhneRangNeuesSpiel(stempleLigageldNeuesSpiel(gs));
  if (mitStempel) gs = stempleSponsorScheinZielNeuesSpiel(gs);
  gs = stempleVorlaeufig(ensureSeasonSponsorOffers(gs));
  const alleKi = Object.fromEntries(gs.teams.map((t) => [t.teamId, { controlMode: "ai" }])) as never;
  return stempleVorlaeufig(chooseSponsorOfferForAiTeams(gs, alleKi));
}

const scheinZiele = (ziele: Array<{ objectiveId: string }>) => ziele.filter((z) => z.objectiveId === "sponsor-rank-target");

describe("Schein-Ziel 'Endrang Top 1' beim Sponsor", () => {
  const alt = spiel(false);
  const neu = spiel(true);

  it("alt: der Vorstand fuehrt das Ziel bei jedem Team und wertet es", () => {
    const uebersicht = buildTeamObjectiveOverview(alt);
    expect(scheinZiele(uebersicht.objectives)).toHaveLength(alt.teams.length);
    const gewertet = buildTeamSeasonObjectiveSettlement(alt).rows.filter((r) => r.objectiveId === "sponsor-rank-target");
    expect(gewertet.some((r) => r.boardConfidenceDelta !== 0)).toBe(true);
  });

  it("neu: kein Ziel, keine Wertung, der Vertrag selbst bleibt gleich", () => {
    const uebersicht = buildTeamObjectiveOverview(neu);
    expect(scheinZiele(uebersicht.objectives)).toEqual([]);
    expect(scheinZiele(buildTeamSeasonObjectiveSettlement(neu).rows)).toEqual([]);
    for (const t of neu.teams) {
      expect(getTeamSponsorContract(neu, t.teamId)!.components).toEqual(getTeamSponsorContract(alt, t.teamId)!.components);
      // Die uebrigen Sponsor-Ziele bleiben.
      expect(uebersicht.objectives.some((z) => z.teamId === t.teamId && z.objectiveId === "sponsor-base-cash"), t.teamId).toBe(true);
    }
  });

  it("neu: Vertrauen je Team unterscheidet sich genau um die Wertung des Schein-Ziels", () => {
    const vorher = buildTeamSeasonObjectiveSettlement(alt).byTeamId;
    const nachher = buildTeamSeasonObjectiveSettlement(neu).byTeamId;
    const anteil = new Map(buildTeamSeasonObjectiveSettlement(alt).rows.filter((r) => r.objectiveId === "sponsor-rank-target").map((r) => [r.teamId, r.boardConfidenceDelta]));
    for (const t of neu.teams) {
      expect(vorher[t.teamId]!.boardConfidenceDelta - nachher[t.teamId]!.boardConfidenceDelta, t.teamId).toBeCloseTo(anteil.get(t.teamId) ?? 0, 5);
    }
  });

  it("neu: auch ein schon gespeichertes Schein-Ziel wird nicht weitergefuehrt", () => {
    const gespeichert = buildTeamObjectiveOverview(alt).objectives;
    const mitAltbestand: GameState = { ...neu, seasonState: { ...neu.seasonState, teamSeasonObjectives: gespeichert } };
    expect(scheinZiele(refreshTeamObjectiveState(mitAltbestand).seasonState.teamSeasonObjectives ?? [])).toEqual([]);
  });

  it("Rueckweg OLY_SPONSOR_SCHEIN_ZIEL=alt: ein neues Spiel wertet das Ziel wie bisher", () => {
    process.env.OLY_SPONSOR_SCHEIN_ZIEL = "alt";
    const gs = spiel(true);
    expect(scheinZiele(buildTeamObjectiveOverview(gs).objectives)).toHaveLength(gs.teams.length);
  });
});

describe("Anzeige-Texte (22.12.)", () => {
  it("interne Quellen im Kontoauszug stehen in Deutsch, auch mit Zusatz", () => {
    const text = (source: string) => transferQuelleText({ source, transferType: "buy" });
    expect(text("admin_preseason_minimum_roster_refill_buy")).toBe("Kader aufgefüllt vor Saisonstart");
    expect(text("admin_contract_minimum_roster_refill_buy")).toBe("Kader aufgefüllt nach Vertragsende");
    expect(text("admin_preseason_minimum_roster_refill_buy_funding_sell")).toBe("Verkauf, um den Kader aufzufüllen");
    expect(text("angebot_vorgang")).toBe("Transfer nach Angebot");
  });

  it("Budget-Herleitung: TV-Gelder und Sponsor sind getrennt und ergeben zusammen den Planwert", () => {
    const gs = spiel(true);
    for (const t of gs.teams) {
      const h = berechneVorstandBudgetStand(gs, t.teamId).herleitung;
      expect(h.tvErwartung, t.teamId).toBeGreaterThan(0);
      expect(h.sponsorErwartung - h.tvErwartung!).toBeGreaterThanOrEqual(0);
      expect(h.sponsorErwartung - h.tvErwartung!).toBeCloseTo(topfPlanungSponsor(gs, t.teamId)! - topfPlanungTvAnteil(gs, t.teamId), 1);
    }
  });
});
