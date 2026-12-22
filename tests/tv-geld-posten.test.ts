import { describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { buildSeasonGuv, type SeasonGuvParts } from "@/lib/finance/season-end-guv";
import { resolveSeasonGuvByTeam, resolveSeasonGuvPartsByTeam } from "@/lib/finance/season-guv-resolver";
import { buildFinancesViewModel } from "@/lib/foundation/finances/use-finances-view-model";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { chooseSponsorOfferForAiTeams, ensureSeasonSponsorOffers } from "@/lib/sponsor/sponsor-offer-service";
import { applySponsorSettlement, getSeasonSponsorCashByTeam } from "@/lib/sponsor/sponsor-settlement-service";
import { sichereSponsorTopf, stempleVorlaeufig } from "@/lib/sponsors/sponsor-topf-stichtag";
import { tvGeldDerSaison, tvGeldNotiz } from "@/lib/sponsors/tv-geld";

vi.setConfig({ testTimeout: 240_000 });

function basis(mitLigageld: boolean, ligageld: "neu" | "wertung" | "laufend" = "neu"): GameState {
  const gs = structuredClone(createSingleplayerGameState());
  gs.scenarioMeta = { ...(gs.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  gs.seasonState.leagueByTeamId = Object.fromEntries(gs.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
  let g = stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(gs)));
  if (mitLigageld) {
    // Das Preisgeld am Saisonende ist der Rueckweg `OLY_LIGAGELD=neu`; Standard ist seit 21.12. die Mehrjahreswertung (`wertung`).
    const gemerkt = process.env.OLY_LIGAGELD;
    process.env.OLY_LIGAGELD = ligageld;
    g = stempleLigageldNeuesSpiel(g);
    if (gemerkt === undefined) delete process.env.OLY_LIGAGELD;
    else process.env.OLY_LIGAGELD = gemerkt;
  }
  g = stempleVorlaeufig(ensureSeasonSponsorOffers(g));
  const alleKi = Object.fromEntries(g.teams.map((t) => [t.teamId, { controlMode: "ai" }])) as never;
  return stempleVorlaeufig(chooseSponsorOfferForAiTeams(g, alleKi));
}

/** Die GuV-Summe und die alte Sponsor-Zahl muessen mit und ohne eigenen TV-Posten gleich sein. */
function pruefeSumme(g: GameState): { mitTv: number } {
  const teile = resolveSeasonGuvPartsByTeam(g);
  const gesamt = getSeasonSponsorCashByTeam(g);
  let mitTv = 0;
  for (const [teamId, p] of teile) {
    const ohne: SeasonGuvParts = { ...p, tvGeldCash: null, tvGeldNotiz: null };
    const a = buildSeasonGuv(p);
    const b = buildSeasonGuv(ohne);
    expect(a.guv).toBeCloseTo(b.guv, 1);
    const tv = a.posten.find((x) => x.key === "tvgeld");
    const sp = a.posten.find((x) => x.key === "sponsor")!;
    if (p.tvGeldCash != null) {
      mitTv += 1;
      expect(tv).toBeTruthy();
      expect(tv!.amount + sp.amount).toBeCloseTo(gesamt.get(teamId) ?? 0, 1);
      // TV-Gelder stehen direkt vor dem Sponsor-Posten.
      expect(a.posten.findIndex((x) => x.key === "tvgeld")).toBe(a.posten.findIndex((x) => x.key === "sponsor") - 1);
    } else {
      expect(tv).toBeUndefined();
    }
  }
  return { mitTv };
}

describe("TV-Gelder mit Stempel wertung (Bundesliga pur): Sockel + Leistung, je Spieltag, nichts am Saisonende", () => {
  const w = basis(true, "wertung");

  it("Posten da, Summe unveraendert, Notiz nennt Sockel und Leistung nach der Fuenfjahreswertung", () => {
    const { mitTv } = pruefeSumme(w);
    expect(mitTv).toBe(w.teams.length);
    const tv = tvGeldDerSaison(w, w.teams[0]!.teamId)!;
    expect(tv.modus).toBe("wertung");
    expect(tv.sockel).toBeGreaterThan(0);
    expect(tv.preisgeld).toBeGreaterThan(0);
    expect(tv.gesamt).toBeCloseTo(tv.sockel + tv.preisgeld, 1);
    expect(tv.rang).toBeNull();
    const notiz = tvGeldNotiz(tv);
    expect(notiz).toContain("Leistung");
    expect(notiz).toContain("Ligamitte");
    expect(notiz).toContain("je Spieltag");
    expect(notiz).not.toContain("Preisgeld");
    expect(tvGeldNotiz({ ...tv, rang: 3 })).toContain("Rang 3,0 in der Fünfjahreswertung");
  });
});

describe("TV-Gelder mit Stempel laufend (Standard): Sockel + Leistung, laufende Saison zaehlt mit", () => {
  const l = basis(true, "laufend");

  it("Posten da, Summe unveraendert, Notiz nennt laufende Saison und vier Vorjahre; vor dem ersten Spieltag Ligamitte", () => {
    const { mitTv } = pruefeSumme(l);
    expect(mitTv).toBe(l.teams.length);
    const tv = tvGeldDerSaison(l, l.teams[0]!.teamId)!;
    expect(tv.modus).toBe("laufend");
    expect(tv.rang).toBeNull();
    const notiz = tvGeldNotiz(tv);
    expect(notiz).toContain("noch keine Wertung");
    expect(notiz).toContain("je Spieltag");
    expect(tvGeldNotiz({ ...tv, rang: 3 })).toContain("Rang 3,0 in der Wertung aus laufender Saison und vier Vorjahren");
  });
});

describe("TV-Gelder als eigener GuV-Posten (nur Anzeige, Summe gleich)", () => {
  const neu = basis(true);

  it("vor dem ersten Spieltag: Posten da, Hochrechnung auf Ligamitte oder Platz, Summe unveraendert", () => {
    const { mitTv } = pruefeSumme(neu);
    expect(mitTv).toBe(neu.teams.length);
    const tv = tvGeldDerSaison(neu, neu.teams[0]!.teamId)!;
    expect(tv.gebucht).toBe(false);
    expect(tv.sockel).toBeGreaterThan(0);
    expect(tv.preisgeld).toBeGreaterThan(0);
    expect(tv.gesamt).toBeCloseTo(tv.sockel + tv.preisgeld, 1);
    expect(tvGeldNotiz(tv)).toContain("Hochrechnung");
    expect(tvGeldNotiz(tv)).toContain("Sockel");
  });

  it("mitten in der Saison (Tabelle da): Preisgeld haengt am heutigen Platz, Summe unveraendert", () => {
    const g = structuredClone(neu);
    g.seasonState.standings = Object.fromEntries(g.teams.map((t, i) => [t.teamId, { ...(g.seasonState.standings?.[t.teamId] ?? {}), rank: (i % 16) + 1 }])) as never;
    pruefeSumme(g);
    const a = tvGeldDerSaison(g, g.teams[0]!.teamId)!;
    const b = tvGeldDerSaison(g, g.teams[15]!.teamId)!;
    expect(a.gebucht).toBe(false);
    // Platz 1 bekommt mehr Preisgeld als Platz 16, der Sockel ist gleich.
    expect(a.sockel).toBeCloseTo(b.sockel, 2);
    if (a.rang != null && b.rang != null) expect(a.preisgeld).toBeGreaterThan(b.preisgeld);
  });

  it("nach der Saisonabrechnung: Preisgeld kommt aus dem gebuchten Log, Summe unveraendert", () => {
    const vorher = tvGeldDerSaison(neu, neu.teams[0]!.teamId)!;
    const r = applySponsorSettlement({ gameState: sichereSponsorTopf(neu, "2026-12-07T00:00:00.000Z"), saveId: "test", execute: true });
    expect(r.applied).toBe(true);
    const { mitTv } = pruefeSumme(r.gameState);
    expect(mitTv).toBe(neu.teams.length);
    const nachher = tvGeldDerSaison(r.gameState, neu.teams[0]!.teamId)!;
    expect(nachher.gebucht).toBe(true);
    expect(tvGeldNotiz(nachher)).toContain("gebucht");
    expect(nachher.sockel).toBeCloseTo(vorher.sockel, 2);
    const log = (r.gameState.seasonState.sponsorPayoutLogs ?? []).find((l) => l.teamId === neu.teams[0]!.teamId && l.componentId === `ligageld:${neu.season.id}:preisgeld`);
    expect(nachher.preisgeld).toBeCloseTo(log!.cashDelta, 2);
  });

  it("Finanzen-Reiter und GuV-Resolver zeigen denselben TV-Posten und dieselbe GuV", () => {
    const teamId = neu.teams[0]!.teamId;
    const modell = buildFinancesViewModel(neu, teamId);
    expect(modell.status).toBe("ready");
    if (modell.status !== "ready") return;
    const fin = (modell.team.guvPosten ?? []).find((p) => p.key === "tvgeld");
    const res = resolveSeasonGuvByTeam(neu).get(teamId)!.posten.find((p) => p.key === "tvgeld");
    expect(fin).toBeTruthy();
    expect(res).toBeTruthy();
    expect(fin!.amount).toBeCloseTo(res!.amount, 1);
    expect(fin!.label).toBe("TV-Gelder");
  });

  it("ohne Ligageld (altes Spiel): kein TV-Posten, GuV wie zuvor", () => {
    const alt = basis(false);
    expect(tvGeldDerSaison(alt, alt.teams[0]!.teamId)).toBeNull();
    const guv = resolveSeasonGuvByTeam(alt);
    for (const g of guv.values()) expect(g.posten.some((p) => p.key === "tvgeld")).toBe(false);
    const { mitTv } = pruefeSumme(alt);
    expect(mitTv).toBe(0);
  });
});
