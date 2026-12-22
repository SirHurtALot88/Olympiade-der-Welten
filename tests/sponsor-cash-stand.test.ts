import { afterEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { resolveSeasonGuvPartsByTeam } from "@/lib/finance/season-guv-resolver";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorOhneRangNeuesSpiel } from "@/lib/resolve/sponsor-ohne-rang";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { chooseSponsorOfferForAiTeams, ensureSeasonSponsorOffers } from "@/lib/sponsor/sponsor-offer-service";
import { sponsorBasisJahr } from "@/lib/sponsor/sponsor-settlement-service";
import { sponsorCashStand } from "@/lib/sponsors/sponsor-cash-stand";
import { istSponsorPlatzhalterZiel } from "@/lib/sponsors/sponsor-platzhalter-ziel";
import { sichereSponsorTopf, stempleVorlaeufig } from "@/lib/sponsors/sponsor-topf-stichtag";

vi.setConfig({ testTimeout: 240_000 });

afterEach(() => {
  delete process.env.OLY_LIGAGELD;
});

/** Neues Battle-Spiel unter "sterne" mit Ligageld; `ohneRang` stempelt zusaetzlich die neue Regel. */
function spiel(ohneRang: boolean): GameState {
  const basis = structuredClone(createSingleplayerGameState());
  basis.scenarioMeta = { ...(basis.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  basis.seasonState.leagueByTeamId = Object.fromEntries(basis.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
  let gs = stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(basis)));
  gs = stempleLigageldNeuesSpiel(gs);
  if (ohneRang) gs = stempleSponsorOhneRangNeuesSpiel(gs);
  gs = stempleVorlaeufig(ensureSeasonSponsorOffers(gs));
  const alleKi = Object.fromEntries(gs.teams.map((t) => [t.teamId, { controlMode: "ai" }])) as never;
  return sichereSponsorTopf(stempleVorlaeufig(chooseSponsorOfferForAiTeams(gs, alleKi)), "2026-12-07T00:00:00.000Z");
}

/** Bucht `tage` Spieltage wie die echte Buchung: je Spieltag 1/N des Jahresbetrags (Sponsor plus TV-Gelder). */
function mitSpieltagen(gs: GameState, teamId: string, tage: number): GameState {
  const n = 20;
  const je = sponsorBasisJahr(gs, teamId) / n;
  const zeilen = Array.from({ length: tage }, (_, i) => ({
    id: `t:${i + 1}`, seasonId: gs.season.id, matchdayId: `matchday-${i + 1}`, matchdayIndex: i + 1, matchdayCount: n, teamId,
    gehalt: 0, sponsorBasis: Math.round(je * 10) / 10, gebaeudeEinnahme: 0, gebaeudeUnterhalt: 0, rangAbschlag: 0, rang: null,
    marketing: 0, tickets: 0, dauerkarten: 0, cashDelta: 0, createdAt: "2026-12-07T00:00:00.000Z",
  }));
  return { ...gs, seasonState: { ...gs.seasonState, spieltagFinanzen: zeilen as never } };
}

const summe = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 10) / 10;

describe.each([
  ["ohne Rang-Praemien", true],
  ["mit Rang-Praemien (alter Vertrag)", false],
])("Sponsor-Stand %s", (_name, ohneRang) => {
  const gs = spiel(ohneRang);
  const teile = resolveSeasonGuvPartsByTeam(gs);

  it("die Zeilen ergeben `erwartet`, und `erwartet` ist der GuV-Posten Sponsor: das TV-Geld steckt nicht darin", () => {
    for (const t of gs.teams) {
      const stand = sponsorCashStand(gs, t.teamId);
      const p = teile.get(t.teamId)!;
      expect(stand.tv, t.teamId).toBeTruthy();
      expect(summe(stand.posten.map((x) => x.betrag))).toBeCloseTo(stand.erwartet, 1);
      expect(stand.erwartet).toBeCloseTo(Number(p.sponsorCash ?? 0) - Number(p.tvGeldCash ?? 0), 1);
      expect(stand.tv!.gesamt).toBeCloseTo(Number(p.tvGeldCash ?? 0), 1);
      expect(stand.ohneRang).toBe(ohneRang);
      expect(stand.festName).toBe(ohneRang ? "Sockel" : "Garantie");
      expect(stand.posten[0]!.label).toBe(stand.festName);
    }
  });

  it("nach drei Spieltagen: gebucht Sponsor plus gebucht TV ist genau das Gebuchte, offen ist der Rest", () => {
    const teamId = gs.teams[0]!.teamId;
    const g = mitSpieltagen(gs, teamId, 3);
    const stand = sponsorCashStand(g, teamId);
    const aufKonto = summe(g.seasonState.spieltagFinanzen!.map((b) => b.sponsorBasis));
    expect(stand.gebucht + stand.tv!.aufKonto).toBeCloseTo(aufKonto, 1);
    expect(stand.gebucht).toBeCloseTo((stand.garantie * 3) / 20, 0);
    expect(summe(stand.buchungen.map((b) => b.sponsor))).toBeCloseTo(stand.gebucht, 1);
    expect(summe(stand.buchungen.map((b) => b.tv))).toBeCloseTo(stand.tv!.aufKonto, 1);
    expect(stand.gebucht + stand.offen).toBeCloseTo(stand.erwartet, 1);
    expect(stand.tv!.aufKonto + stand.tv!.offen).toBeCloseTo(stand.tv!.gesamt, 1);
  });
});

describe("Platzhalter-Ziel 'Endrang Top 1'", () => {
  const gs = spiel(true);
  const teamId = gs.teams[0]!.teamId;
  const ziel = { objectiveId: "sponsor-rank-target", teamId, source: "sponsor_v2_contract+status_refresh" };

  it("erkennt nur das Rang-Ziel eines Sterne-Vertrags ohne Rang-Geld", () => {
    expect(istSponsorPlatzhalterZiel(gs, ziel)).toBe(true);
    expect(istSponsorPlatzhalterZiel(gs, { ...ziel, objectiveId: "sponsor-sterne-ziel" })).toBe(false);
    expect(istSponsorPlatzhalterZiel(gs, { ...ziel, source: "team_expectation_rank_model" })).toBe(false);
    expect(istSponsorPlatzhalterZiel(gs, { ...ziel, teamId: "gibt-es-nicht" })).toBe(false);
  });
});
