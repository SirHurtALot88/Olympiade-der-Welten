import { describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { erwarteteEinnahmenFuer } from "@/lib/finance/sponsor-erwartung";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import { stempleEigeneSponsorenNeuesSpiel } from "@/lib/resolve/eigene-sponsoren";
import { stempleGeldRestNeuesSpiel } from "@/lib/resolve/geld-rest";
import { stempleGeldVerteilungNeuesSpiel } from "@/lib/resolve/geld-verteilung";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorMixNeuesSpiel } from "@/lib/resolve/sponsor-mix";
import { stempleSponsorOhneRangNeuesSpiel } from "@/lib/resolve/sponsor-ohne-rang";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { stempleSponsorSterneGewichtNeuesSpiel } from "@/lib/resolve/sponsor-sterne-gewicht";
import { stempleSponsorTreueNeuesSpiel } from "@/lib/resolve/sponsor-treue";
import { stempleSponsorTypen } from "@/lib/resolve/sponsor-typen";
import { stempleSponsorVertragsformNeuesSpiel } from "@/lib/resolve/sponsor-vertragsform";
import { getTeamSponsorContract, getTeamSponsorOffers } from "@/lib/sponsor/sponsor-offer-read";
import { chooseSponsorOffer, chooseSponsorOfferForAiTeams, ensureSeasonSponsorOffers } from "@/lib/sponsor/sponsor-offer-service";
import { stempleGeldRestStandVorab } from "@/lib/sponsors/geld-rest-spielstand";
import { sterneAngebotRechnung } from "@/lib/sponsors/sponsor-sterne-angebote";
import { profilMitBetraegen } from "@/lib/sponsors/sponsor-vertragsform-spielstand";
import { sichereSponsorTopf, stempleVorlaeufig } from "@/lib/sponsors/sponsor-topf-stichtag";

vi.setConfig({ testTimeout: 240_000 });

/** Neues Spiel wie auf dem Server (Vertragsform, sponsorMix, Typen), mit oder ohne das neue Sterngewicht. */
function angebote(neuesGewicht: boolean): GameState {
  const gs = structuredClone(createSingleplayerGameState());
  gs.scenarioMeta = { ...(gs.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  gs.seasonState.leagueByTeamId = Object.fromEntries(gs.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
  for (const t of gs.teams) t.cash = 40;
  let g = stempleSponsorTreueNeuesSpiel(
    stempleSponsorOhneRangNeuesSpiel(
      stempleGeldVerteilungNeuesSpiel(
        stempleEigeneSponsorenNeuesSpiel(stempleLigageldNeuesSpiel(stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(gs))))),
      ),
    ),
  );
  g = stempleSponsorTypen(stempleSponsorMixNeuesSpiel(stempleSponsorVertragsformNeuesSpiel(stempleGeldRestNeuesSpiel(g))));
  if (neuesGewicht) g = stempleSponsorSterneGewichtNeuesSpiel(g);
  return stempleVorlaeufig(stempleGeldRestStandVorab(ensureSeasonSponsorOffers(g)));
}

function gespielt(neuesGewicht: boolean): GameState {
  const g = angebote(neuesGewicht);
  const alleKi = Object.fromEntries(g.teams.map((t) => [t.teamId, { controlMode: "ai" }])) as never;
  return sichereSponsorTopf(stempleVorlaeufig(chooseSponsorOfferForAiTeams(g, alleKi)), "2026-12-30T00:00:00.000Z");
}

const jeLiga = (g: GameState) => [0, 1].map((l) => g.teams.slice(l * 16, l * 16 + 16).reduce((s, t) => s + erwarteteEinnahmenFuer(g, t.teamId), 0));

describe("sponsorSterneGewicht im Spiel", () => {
  it("Gesamtgeld je Liga bleibt, je Klub weiter 1,75 : 1", () => {
    const alt = jeLiga(gespielt(false));
    const neu = jeLiga(gespielt(true));
    for (const l of [0, 1]) expect(Math.abs(neu[l]! / alt[l]! - 1)).toBeLessThan(0.02);
    expect(neu[0]! / neu[1]!).toBeGreaterThan(1.68);
    expect(neu[0]! / neu[1]!).toBeLessThan(1.82);
  });

  it("die Angebote nennen schon vor der Unterschrift die neuen Betraege, und so wird gebucht", () => {
    // Wie die Sponsorenseite: Angebot -> profilMitBetraegen -> sterneAngebotRechnung.
    const profile = (s: GameState, teamId: string) => getTeamSponsorOffers(s, teamId).map((o) => profilMitBetraegen(s, teamId, o.sponsorSterne!));
    const g = angebote(true);
    const alt = angebote(false);
    for (const t of g.teams) for (const p of profile(g, t.teamId)) expect(p.sternGewicht).toBe(0.55);
    const gezeigt = (s: GameState, teamId: string) => profile(s, teamId).map((p) => sterneAngebotRechnung(s, teamId, p).arten[0]!.garantie);
    expect(g.teams.some((t) => JSON.stringify(gezeigt(g, t.teamId)) !== JSON.stringify(gezeigt(alt, t.teamId)))).toBe(true);

    // Ein Mensch unterschreibt: gebucht wird der gezeigte feste Betrag.
    const teamId = g.teams[0]!.teamId;
    const offer = getTeamSponsorOffers(g, teamId)[0]!;
    const erwartet = gezeigt(g, teamId)[0]!;
    const r = chooseSponsorOffer({ gameState: g, teamId, offerId: offer.offerId, topf: { vertragsart: offer.sponsorSterne!.arten[0]!, laufzeit: offer.sponsorSterne!.laufzeiten[0]!, von: "mensch" } as never });
    expect(r.error).toBeFalsy();
    expect(getTeamSponsorContract(r.gameState, teamId)!.sponsorTopf!.zugesagt!.garantie).toBeCloseTo(erwartet, 1);
  });
});
