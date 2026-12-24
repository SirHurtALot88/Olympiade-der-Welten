import { afterEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { erwarteteEinnahmenFuer } from "@/lib/finance/sponsor-erwartung";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import { stempleEigeneSponsorenNeuesSpiel } from "@/lib/resolve/eigene-sponsoren";
import { stempleGeldRestNeuesSpiel } from "@/lib/resolve/geld-rest";
import { stempleGeldVerteilungNeuesSpiel } from "@/lib/resolve/geld-verteilung";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorOhneRangNeuesSpiel } from "@/lib/resolve/sponsor-ohne-rang";
import { gueltigerSponsorStempel, stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { stempleSponsorTreueNeuesSpiel } from "@/lib/resolve/sponsor-treue";
import { stempleSponsorVertragsformNeuesSpiel } from "@/lib/resolve/sponsor-vertragsform";
import { getTeamSponsorContract, getTeamSponsorOffers } from "@/lib/sponsor/sponsor-offer-read";
import { chooseSponsorOffer, chooseSponsorOfferForAiTeams, ensureSeasonSponsorOffers } from "@/lib/sponsor/sponsor-offer-service";
import { stempleGeldRestStandVorab } from "@/lib/sponsors/geld-rest-spielstand";
import { ligageldTeam } from "@/lib/sponsors/ligageld-spielstand";
import { baueSterneUebersicht } from "@/lib/sponsors/sponsor-sterne-uebersicht";
import { sichereSponsorTopf, stempleVorlaeufig } from "@/lib/sponsors/sponsor-topf-stichtag";
import { SPONSOR_VERTRAGSFORM, vertragsformZahlen } from "@/lib/sponsors/sponsor-vertragsform-modell";
import { vertragsformBasis, vertragsformGilt } from "@/lib/sponsors/sponsor-vertragsform-spielstand";

vi.setConfig({ testTimeout: 240_000 });

afterEach(() => {
  delete process.env.OLY_SPONSOR_VERTRAGSFORM;
});

const ALLE_KI = (gs: GameState) => Object.fromEntries(gs.teams.map((t) => [t.teamId, { controlMode: "ai" }])) as never;

function grundspiel(formen: boolean): GameState {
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
  g = stempleGeldRestNeuesSpiel(g);
  if (formen) g = stempleSponsorVertragsformNeuesSpiel(g);
  return stempleVorlaeufig(stempleGeldRestStandVorab(ensureSeasonSponsorOffers(g)));
}

const spiel = (formen: boolean) => {
  const g = grundspiel(formen);
  return stempleVorlaeufig(chooseSponsorOfferForAiTeams(g, ALLE_KI(g)));
};

describe("Vertragsform im Spiel", () => {
  it("drei Angebote mit drei Formen, wenigste Sterne Sicher, meiste Risiko; 1 Stern ohne Ziel", () => {
    const g = grundspiel(true);
    expect(vertragsformGilt(g)).toBe(true);
    for (const t of g.teams) {
      const profile = getTeamSponsorOffers(g, t.teamId).map((o) => o.sponsorSterne!);
      expect(profile).toHaveLength(3);
      for (const p of profile) {
        expect(p.form).toBeDefined();
        expect(p.sockelPlus).toBeUndefined();
        if (p.sterne === 1) {
          expect(p.form).toBe("sicher");
          expect(p.zielTyp).toBeNull();
        } else {
          expect(["farbplatz", "aushaengeschild", "entwicklung"]).toContain(p.zielTyp);
        }
      }
      const rang = { sicher: 0, ausgewogen: 1, risiko: 2 };
      for (const a of profile) for (const b of profile) if (a.sterne < b.sterne) expect(rang[a.form!]).toBeLessThanOrEqual(rang[b.form!]);
    }
  });

  it("vor dem Draft: drei Angebote mit Vertragsform und festem Betrag ueber 0", () => {
    const voll = grundspiel(true);
    const leer: GameState = {
      ...voll,
      rosters: voll.rosters.slice(0, 1),
      seasonState: { ...voll.seasonState, geldRestStand: null, sponsorRegel: { ...voll.seasonState.sponsorRegel!, vorlaeufig: undefined }, sponsorOffersByTeamId: {} },
    };
    const g = stempleVorlaeufig(ensureSeasonSponsorOffers(leer));
    expect(g.seasonState.geldRestStand ?? null).toBeNull();
    const team = g.teams[0]!.teamId;
    const karte = baueSterneUebersicht(g, team)!.angebote;
    expect(karte).toHaveLength(3);
    const basis = vertragsformBasis(g, team)!;
    expect(basis).toBeGreaterThan(0);
    for (const a of karte) {
      expect(a.profil.form).toBeDefined();
      expect(a.arten.find((x) => x.art === "fest")!.garantie).toBeCloseTo(vertragsformZahlen(basis, a.profil.sterne, a.profil.form!).fest, 0);
    }
  });

  it("die Karte zeigt die Zahlen der Formel, und die Unterschrift haelt genau sie fest (gezeigt = gebucht)", () => {
    const g = grundspiel(true);
    const team = g.teams[0]!.teamId;
    const karte = baueSterneUebersicht(g, team)!.angebote;
    const basis = vertragsformBasis(g, team)!;
    for (const a of karte) {
      const z = vertragsformZahlen(basis, a.profil.sterne, a.profil.form!);
      expect(a.arten.find((x) => x.art === "fest")!.garantie).toBeCloseTo(z.fest, 0);
      expect(a.ziel?.zielMax ?? 0).toBeCloseTo(z.bonusMax, 0);
      expect(a.planQuote).toBe(SPONSOR_VERTRAGSFORM.planQuote);
    }
    const a = karte.find((x) => x.profil.form === "risiko") ?? karte[0]!;
    const nach = chooseSponsorOffer({ gameState: g, teamId: team, offerId: a.offerId, topf: { vertragsart: "fest", laufzeit: a.profil.laufzeiten[0]!, von: "mensch" } }).gameState;
    const v = getTeamSponsorContract(nach, team)!.sponsorTopf!;
    expect(v.sterne!.form).toBe(a.profil.form);
    expect(v.sterne!.zielMax).toBe(a.ziel?.zielMax ?? 0);
    expect(v.zugesagt!.garantie).toBe(a.arten.find((x) => x.art === "fest")!.garantie);
    const fest = gueltigerSponsorStempel(sichereSponsorTopf(nach, "2026-12-24T00:00:00.000Z"))!.eingefroren!.teams[team]!.sterne!;
    expect(fest.garantie).toBe(v.zugesagt!.garantie);
    expect(fest.zielMax).toBe(v.sterne!.zielMax);
    if (fest.ziel) expect(fest.ziel.schwelle).toBe(0.5);
  });

  it("laufende Vertraege ab Saison 2: die Vorab-Schaetzung nennt dasselbe TV-Geld wie der Stichtag", () => {
    const unterschrieben = spiel(true);
    // Saison 2 nachgestellt: die Vertraege laufen weiter, keiner ist in dieser Saison unterschrieben.
    const vertraege = structuredClone(unterschrieben.seasonState.sponsorContractsByTeamId!);
    for (const v of Object.values(vertraege)) if (v.sponsorTopf?.zugesagt) v.sponsorTopf.zugesagt.seasonId = "season-0";
    const g: GameState = { ...unterschrieben, seasonState: { ...unterschrieben.seasonState, sponsorContractsByTeamId: vertraege, geldRestStand: null } };
    const vorab = stempleVorlaeufig(stempleGeldRestStandVorab(g));
    const stichtag = sichereSponsorTopf(vorab, "2026-12-24T00:00:00.000Z");
    for (const liga of [1, 2] as const) {
      const vorher = vorab.seasonState.geldRestStand!.tvJeLiga[liga];
      const nachher = stichtag.seasonState.geldRestStand!.tvJeLiga[liga];
      expect(Math.abs(nachher - vorher)).toBeLessThan(nachher * 0.01);
    }
    const team = g.teams[0]!.teamId;
    const fest = gueltigerSponsorStempel(stichtag)!.eingefroren!.teams[team]!;
    expect(vorab.seasonState.geldRestStand!.festJeTeam[team]).toBeCloseTo(fest.sterne!.garantie + fest.treue, 0);
  });

  it("Summe der Liga = Topf: TV plus Fest, erwarteter Bonus und Treue je Liga", () => {
    const vorab = spiel(true);
    const g = sichereSponsorTopf(vorab, "2026-12-24T00:00:00.000Z");
    const stand = g.seasonState.geldRestStand!;
    const f = gueltigerSponsorStempel(g)!.eingefroren!;
    for (const [liga, teams] of [[1, g.teams.slice(0, 16)], [2, g.teams.slice(16)]] as const) {
      const sponsor = teams.reduce((s, t) => {
        const e = f.teams[t.teamId]!;
        return s + e.sterne!.garantie + SPONSOR_VERTRAGSFORM.planQuote * e.sterne!.zielMax + e.treue;
      }, 0);
      const tv = ligageldTeam(g, teams[0]!.teamId)!.mitte * teams.length;
      // Der Rest der Liga (TV + Sponsoren) plus die geplanten Boni, die in den eigenen Plan-Einnahmen abgezogen waren.
      const topf = stand.restJeLiga[liga] + stand.bonusPlanJeLiga![liga];
      expect(Math.abs(tv + sponsor - topf) / topf).toBeLessThan(0.01);
    }
  });

  it("alle erwarteten Einnahmen = Kosten + (Faktor - 1) x Kassen, Liga 1 zu Liga 2 wie 1,75 : 1", () => {
    const g = stempleGeldRestStandVorab(spiel(true));
    const stand = g.seasonState.geldRestStand!;
    const erwartet = g.teams.reduce((s, t) => s + erwarteteEinnahmenFuer(g, t.teamId), 0);
    const soll = stand.kosten + (stand.faktor - 1) * stand.kassen;
    expect(erwartet / soll).toBeGreaterThan(0.96);
    expect(erwartet / soll).toBeLessThan(1.04);
  });

  it("die KI verteilt sich auf alle drei Formen", () => {
    const g = spiel(true);
    const formen = g.teams.map((t) => getTeamSponsorContract(g, t.teamId)!.sponsorTopf!.sterne!.form!);
    for (const f of ["sicher", "ausgewogen", "risiko"] as const) expect(formen.filter((x) => x === f).length).toBeGreaterThanOrEqual(4);
  });

  it("ohne den Stempel bleibt alles beim Alten (keine Form, gleiche Angebote)", () => {
    const alt = grundspiel(false);
    expect(vertragsformGilt(alt)).toBe(false);
    for (const t of alt.teams) for (const o of getTeamSponsorOffers(alt, t.teamId)) expect(o.sponsorSterne!.form).toBeUndefined();
    expect(alt.seasonState.geldRestStand!.bonusPlanJeLiga).toBeUndefined();
    // Rueckweg: ein Vertragsform-Spiel mit dem Schalter alt gibt ebenfalls keine neuen Formen.
    process.env.OLY_SPONSOR_VERTRAGSFORM = "alt";
    const zurueck = grundspiel(true);
    for (const t of zurueck.teams) for (const o of getTeamSponsorOffers(zurueck, t.teamId)) expect(o.sponsorSterne!.form).toBeUndefined();
  });
});
