import { describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { chooseSponsorOfferForAiTeams, ensureSeasonSponsorOffers, getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-service";
import { applySponsorSettlement, previewSponsorSettlement } from "@/lib/sponsor/sponsor-settlement-service";
import { ligageldAktiv, ligageldPreisgeldFuer } from "@/lib/sponsors/ligageld-spielstand";
import { sichereSponsorTopf, stempleVorlaeufig } from "@/lib/sponsors/sponsor-topf-stichtag";

vi.setConfig({ testTimeout: 240_000 });

/** Neues Battle-Spiel mit Ligageld und Sterne-Vertraegen fuer alle 32 Teams; 16 in Liga 1, 16 in Liga 2. */
function ligageldSpiel(): GameState {
  const gs = structuredClone(createSingleplayerGameState());
  gs.scenarioMeta = { ...(gs.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  gs.seasonState.leagueByTeamId = Object.fromEntries(gs.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
  // Das Preisgeld am Saisonende ist der Rueckweg `OLY_LIGAGELD=neu` (Standard ist seit 21.12. die Mehrjahreswertung `wertung`, dort gibt es kein Preisgeld am Ende).
  const gemerkt = process.env.OLY_LIGAGELD;
  process.env.OLY_LIGAGELD = "neu";
  let g = stempleLigageldNeuesSpiel(stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(gs))));
  if (gemerkt === undefined) delete process.env.OLY_LIGAGELD;
  else process.env.OLY_LIGAGELD = gemerkt;
  g = stempleVorlaeufig(ensureSeasonSponsorOffers(g));
  const alleKi = Object.fromEntries(g.teams.map((t) => [t.teamId, { controlMode: "ai" }])) as never;
  return stempleVorlaeufig(chooseSponsorOfferForAiTeams(g, alleKi));
}

describe("Ligageld: Preisgeld steht jedem Klub der Liga zu, auch ohne Sponsorvertrag", () => {
  const gs = ligageldSpiel();
  const ohneVertrag = gs.teams[0]!.teamId;
  // Der Stichtag fuellt fehlende Vertraege auf; deshalb erst einfrieren, dann den Vertrag entfernen (so bleibt das Team in der Abrechnung vertragslos).
  const g = (() => {
    const c = structuredClone(sichereSponsorTopf(gs, "2026-12-07T00:00:00.000Z"));
    delete c.seasonState.sponsorContractsByTeamId![ohneVertrag];
    return c;
  })();

  it("Ausgangslage: Ligageld gilt, das Team hat vorher einen Vertrag, danach keinen", () => {
    expect(ligageldAktiv(gs)).toBe(true);
    expect(getTeamSponsorContract(gs, ohneVertrag)).toBeTruthy();
    expect(getTeamSponsorContract(g, ohneVertrag)).toBeFalsy();
  });

  it("die Vorschau enthaelt fuer das vertragslose Team eine Ligageld-Zeile in Hoehe des Preisgeldes, aber keine Vertragszeilen", () => {
    const preview = previewSponsorSettlement(g, "season_end");
    const zeilen = preview.rows.filter((r) => r.teamId === ohneVertrag);
    expect(zeilen.map((r) => r.kind)).toEqual(["ligageld"]);
    expect(zeilen[0]!.cashDelta).toBeGreaterThan(0);
    expect(zeilen[0]!.cashDelta).toBeCloseTo(ligageldPreisgeldFuer(g, ohneVertrag, null), 1);
    expect(preview.canApply).toBe(true);
  });

  it("jeder Klub bekommt dieselbe Zeile wie ein Klub mit Vertrag, und der Vertrag aendert das Preisgeld nicht", () => {
    const mit = previewSponsorSettlement(gs, "season_end").rows.filter((r) => r.kind === "ligageld");
    const ohne = previewSponsorSettlement(g, "season_end").rows.filter((r) => r.kind === "ligageld");
    expect(mit.length).toBe(gs.teams.length);
    expect(ohne.length).toBe(gs.teams.length);
    expect(ohne.find((r) => r.teamId === ohneVertrag)!.cashDelta).toBe(mit.find((r) => r.teamId === ohneVertrag)!.cashDelta);
  });

  it("die Abrechnung bucht das Preisgeld des vertragslosen Teams in die Kasse und legt ein Log an; Vertraege bleiben unberuehrt", () => {
    const preis = ligageldPreisgeldFuer(g, ohneVertrag, null);
    // Die Kasse bewegen auch Medaillen und Awards; geprueft wird deshalb das Log der Sponsor-Abrechnung (dieselbe Zahl, die in die Kasse geht).
    const mit = applySponsorSettlement({ gameState: g, saveId: "test", execute: true });
    expect(mit.applied).toBe(true);
    const logs = (mit.gameState.seasonState.sponsorPayoutLogs ?? []).filter((l) => l.teamId === ohneVertrag);
    // Neben dem Preisgeld koennen Medaillen und Awards als eigene Logs stehen; das Ligageld-Log ist genau eines und hat die Hoehe des Preisgeldes.
    const lg = logs.filter((l) => l.componentId.startsWith("ligageld:"));
    expect(lg.map((l) => l.componentId)).toEqual([`ligageld:${g.season.id}:preisgeld`]);
    expect(lg[0]!.cashDelta).toBeCloseTo(preis, 1);
    expect(logs.some((l) => l.componentId.includes(":topf:"))).toBe(false);
    expect(getTeamSponsorContract(mit.gameState, ohneVertrag)).toBeFalsy();
  });

  it("ohne Stempel `neu` gibt es keine Ligageld-Zeile (alt bleibt bit-identisch)", () => {
    const alt = structuredClone(g);
    delete (alt.seasonState as { ligageld?: unknown }).ligageld;
    const preview = previewSponsorSettlement(alt, "season_end");
    expect(preview.rows.some((r) => r.kind === "ligageld")).toBe(false);
  });
});
