import { describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { buildSeasonGuv, sponsorOhneTvGeld, tvGeldAusPosten, tvGeldVonZeile } from "@/lib/finance/season-end-guv";
import { buildSponsorHover } from "@/lib/foundation/saisonstand-team-hover";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { chooseSponsorOfferForAiTeams, ensureSeasonSponsorOffers } from "@/lib/sponsor/sponsor-offer-service";
import { baueSterneUebersicht } from "@/lib/sponsors/sponsor-sterne-uebersicht";
import { sichereSponsorTopf, stempleVorlaeufig } from "@/lib/sponsors/sponsor-topf-stichtag";
import { tvGeldDerSaison } from "@/lib/sponsors/tv-geld";

vi.setConfig({ testTimeout: 240_000 });

describe("TV-Gelder: Anzeige-Helfer (Spalten, Hover)", () => {
  const mitTv = buildSeasonGuv({ teamId: "T", sponsorCash: 60, tvGeldCash: 40, tvGeldNotiz: "Sockel 20,0 + Preisgeld 20,0 bei Platz 3 (Hochrechnung)", salaryTotal: 30 });
  const ohneTv = buildSeasonGuv({ teamId: "T", sponsorCash: 60, salaryTotal: 30 });

  it("tvGeldAusPosten liest den Posten, ohne Posten null", () => {
    expect(tvGeldAusPosten(mitTv.posten)?.betrag).toBe(40);
    expect(tvGeldAusPosten(mitTv.posten)?.note).toContain("Platz 3");
    expect(tvGeldAusPosten(ohneTv.posten)).toBeNull();
    expect(tvGeldAusPosten(null)).toBeNull();
  });

  it("tvGeldVonZeile: eigenes Feld (auch ohne sichtbare Posten, z. B. fremde Teams) vor dem Posten, sonst null", () => {
    expect(tvGeldVonZeile({ tvGeldCash: 12.5, guvPosten: null })).toBe(12.5);
    expect(tvGeldVonZeile({ tvGeldCash: null, guvPosten: mitTv.posten })).toBe(40);
    expect(tvGeldVonZeile({ guvPosten: ohneTv.posten })).toBeNull();
    expect(tvGeldVonZeile({})).toBeNull();
  });

  it("sponsorOhneTvGeld: Gesamtsumme minus TV; ohne TV unveraendert; TV + Rest = Gesamt", () => {
    expect(sponsorOhneTvGeld(60, 40)).toBe(20);
    expect(sponsorOhneTvGeld(60, null)).toBe(60);
    expect(sponsorOhneTvGeld(null, 40)).toBeNull();
    expect(40 + (sponsorOhneTvGeld(60, 40) ?? 0)).toBe(60);
    expect(mitTv.guv).toBe(ohneTv.guv);
  });

  it("buildSponsorHover: mit TV drei Schlusszeilen (Gesamt inkl., davon TV, Sponsoren), ohne TV wie bisher", () => {
    const eingabe = { sponsorBasis: 30, sponsorRank: 10, sponsorSeason: 20, sponsorTotal: 60 };
    const alt = buildSponsorHover(eingabe)!;
    expect(alt.map((z) => z.label)).toEqual(["Basis", "Rangbonus", "Saisonanteil", "Gesamt"]);
    const neu = buildSponsorHover({ ...eingabe, tvGeld: 40 })!;
    expect(neu.map((z) => z.label)).toEqual(["Basis", "Rangbonus", "Saisonanteil", "Gesamt inkl. TV-Gelder", "davon TV-Gelder (eigene Spalte)", "Sponsoren"]);
    expect(neu[4]!.wert).toBe(-40);
    expect(neu[5]!.wert).toBe(20);
  });
});

describe("TV-Gelder: Sponsor-Seite (Sterne-Uebersicht)", () => {
  function spiel(mitLigageld: boolean): GameState {
    const gs = structuredClone(createSingleplayerGameState());
    gs.scenarioMeta = { ...(gs.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
    gs.seasonState.leagueByTeamId = Object.fromEntries(gs.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
    let g = stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(gs)));
    if (mitLigageld) {
      // Preisgeld-Fassung (Rueckweg `OLY_LIGAGELD=neu`); Standard ist seit 21.12. die Mehrjahreswertung.
      const gemerkt = process.env.OLY_LIGAGELD;
      process.env.OLY_LIGAGELD = "neu";
      g = stempleLigageldNeuesSpiel(g);
      if (gemerkt === undefined) delete process.env.OLY_LIGAGELD;
      else process.env.OLY_LIGAGELD = gemerkt;
    }
    g = stempleVorlaeufig(ensureSeasonSponsorOffers(g));
    const alleKi = Object.fromEntries(g.teams.map((t) => [t.teamId, { controlMode: "ai" }])) as never;
    return sichereSponsorTopf(stempleVorlaeufig(chooseSponsorOfferForAiTeams(g, alleKi)), "2026-12-07T00:00:00.000Z");
  }

  it("mit Ligageld traegt die Uebersicht den TV-Posten (dieselbe Zahl wie die GuV), ohne Ligageld null", () => {
    const neu = spiel(true);
    const teamId = neu.teams[0]!.teamId;
    const u = baueSterneUebersicht(neu, teamId);
    expect(u).not.toBeNull();
    expect(u!.tvGeld).toEqual(tvGeldDerSaison(neu, teamId));
    expect(u!.tvGeld!.gesamt).toBeGreaterThan(0);
    const alt = spiel(false);
    expect(baueSterneUebersicht(alt, alt.teams[0]!.teamId)?.tvGeld ?? null).toBeNull();
  });
});
