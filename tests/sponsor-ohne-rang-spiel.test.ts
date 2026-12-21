import { afterEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorOhneRangNeuesSpiel } from "@/lib/resolve/sponsor-ohne-rang";
import { gueltigerSponsorStempel, stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { chooseSponsorOfferForAiTeams, ensureSeasonSponsorOffers, getTeamSponsorContract, getTeamSponsorOffers } from "@/lib/sponsor/sponsor-offer-service";
import { sponsorOhneRangGilt } from "@/lib/sponsors/sponsor-ohne-rang";
import { SPONSOR_OHNE_RANG, SPONSOR_STERNE, zielMaxFuer } from "@/lib/sponsors/sponsor-sterne-modell";
import { baueSterneUebersicht } from "@/lib/sponsors/sponsor-sterne-uebersicht";
import { sichereSponsorTopf, stempleVorlaeufig } from "@/lib/sponsors/sponsor-topf-stichtag";

vi.setConfig({ testTimeout: 240_000 });

afterEach(() => {
  delete process.env.OLY_SPONSOR_OHNE_RANG;
  delete process.env.OLY_LIGAGELD;
});

function battleSpiel(): GameState {
  const gs = structuredClone(createSingleplayerGameState());
  gs.scenarioMeta = { ...(gs.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  gs.seasonState.leagueByTeamId = Object.fromEntries(gs.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
  return gs;
}

const ALLE_KI = (gs: GameState) => Object.fromEntries(gs.teams.map((t) => [t.teamId, { controlMode: "ai" }])) as never;

/** Neues Battle-Spiel unter "sterne" mit Ligageld; `ohneRang` stempelt zusaetzlich die neue Regel. */
function spiel(ohneRang: boolean): GameState {
  let gs = stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(battleSpiel())));
  gs = stempleLigageldNeuesSpiel(gs);
  if (ohneRang) gs = stempleSponsorOhneRangNeuesSpiel(gs);
  gs = stempleVorlaeufig(ensureSeasonSponsorOffers(gs));
  return stempleVorlaeufig(chooseSponsorOfferForAiTeams(gs, ALLE_KI(gs)));
}

describe("Sponsor ohne Rang-Praemien im Spiel", () => {
  it("mit Stempel: nur Sockel-Vertraege, hoehere Sonderziele, keine Praemien-Anzeige", () => {
    const gs = spiel(true);
    expect(sponsorOhneRangGilt(gs)).toBe(true);
    const arten = new Set<string>();
    for (const t of gs.teams) {
      const c = getTeamSponsorContract(gs, t.teamId);
      expect(c, t.teamId).toBeTruthy();
      arten.add(c!.sponsorTopf!.vertragsart);
      const s = c!.sponsorTopf!.sterne;
      if (s) expect(s.zielMax).toBe(SPONSOR_OHNE_RANG.zielMax[s.sterne]);
    }
    expect([...arten]).toEqual(["fest"]);
    const u = baueSterneUebersicht(gs, gs.teams[0]!.teamId)!;
    expect(u.ohneRang).toBe(true);
    expect(u.praemien).toBeNull();
    expect(u.sterneTabelle.every((z) => z.leistung === "nein" && z.praemie === "nein" && z.fest === "ja")).toBe(true);
    expect(u.sterneTabelle.map((z) => z.ziel)).toEqual([1, 2, 3, 4, 5].map((st) => zielMaxFuer(st as 1, true)));
  });

  it("ohne Stempel (altes Spiel): alles wie bisher, Leistung und Praemie werden weiter angeboten", () => {
    const gs = spiel(false);
    expect(sponsorOhneRangGilt(gs)).toBe(false);
    const alle = gs.teams.flatMap((t) => getTeamSponsorOffers(gs, t.teamId).filter((o) => o.sponsorSterne).flatMap((o) => o.sponsorSterne!.arten));
    expect(new Set(alle).has("leistung") || new Set(alle).has("praemie")).toBe(true);
    const u = baueSterneUebersicht(gs, gs.teams[0]!.teamId)!;
    expect(u.ohneRang).toBe(false);
    expect(u.sterneTabelle.map((z) => z.ziel)).toEqual([1, 2, 3, 4, 5].map((st) => SPONSOR_STERNE.stufen[st as 1].zielMax));
  });

  it("Rueckweg OLY_SPONSOR_OHNE_RANG=alt: ein neues Spiel startet mit der alten Regel", () => {
    process.env.OLY_SPONSOR_OHNE_RANG = "alt";
    const gs = spiel(true);
    expect(sponsorOhneRangGilt(gs)).toBe(false);
  });

  it("ohne Ligageld gilt die Regel nicht (sonst zahlt niemand den Tabellenplatz)", () => {
    process.env.OLY_LIGAGELD = "alt";
    const gs = spiel(true);
    expect(sponsorOhneRangGilt(gs)).toBe(false);
  });

  it("der Topf bleibt gleich gross: Sockel + Treue + Ziel-Reserve + Farb-Toepfe = Topf; die Ziel-Reserve waechst, der Sockel schrumpft um genau das", () => {
    const messe = (ohneRang: boolean) => {
      const g = sichereSponsorTopf(spiel(ohneRang), "2026-12-07T00:00:00.000Z");
      const f = gueltigerSponsorStempel(g)!.eingefroren!;
      const teams = Object.values(f.teams);
      const sockel = teams.reduce((sum, t) => sum + t.grundbetrag * (t.sterne?.wagnis ?? 1), 0);
      expect(sockel + f.treueSumme + (f.zielReserve ?? 0) + 4 * (f.farbTopf[0] + f.farbTopf[1])).toBeCloseTo(f.topf, 0);
      return { topf: f.topf, sockel, reserve: f.zielReserve ?? 0, arten: new Set(teams.map((t) => t.vertragsart)) };
    };
    const alt = messe(false);
    const neu = messe(true);
    expect([...neu.arten]).toEqual(["fest"]);
    expect(Math.abs(neu.topf - alt.topf) / alt.topf).toBeLessThan(0.02);
    expect(neu.reserve).toBeGreaterThan(alt.reserve);
    expect(neu.sockel).toBeLessThan(alt.sockel);
    // Die Haelfte des Rang-Geldes (rund 5 % des Topfs) steckt jetzt in den Sonderzielen.
    const verschoben = neu.reserve - alt.reserve;
    expect(verschoben / alt.topf).toBeGreaterThan(0.01);
    expect(verschoben / alt.topf).toBeLessThan(0.08);
  });
});
