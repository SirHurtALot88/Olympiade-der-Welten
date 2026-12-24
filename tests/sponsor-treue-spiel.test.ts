import { afterEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import { stempleEigeneSponsorenNeuesSpiel } from "@/lib/resolve/eigene-sponsoren";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorOhneRangNeuesSpiel } from "@/lib/resolve/sponsor-ohne-rang";
import { gueltigerSponsorStempel, stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { sponsorTreueAktivFuer, stempleSponsorTreueNeuesSpiel } from "@/lib/resolve/sponsor-treue";
import { chooseSponsorOfferForAiTeams, ensureSeasonSponsorOffers, getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-service";
import {
  SPONSOR_LIGA2,
  SPONSOR_OHNE_RANG,
  SPONSOR_TREUE_NEU,
  STERNE_LISTE,
  liga2SockelPlus,
  sterneProfil,
  treueBonusSterne,
} from "@/lib/sponsors/sponsor-sterne-modell";
import { baueSterneUebersicht, staffelText, treueText } from "@/lib/sponsors/sponsor-sterne-uebersicht";
import { sichereSponsorTopf, stempleVorlaeufig } from "@/lib/sponsors/sponsor-topf-stichtag";

vi.setConfig({ testTimeout: 240_000 });

afterEach(() => {
  delete process.env.OLY_SPONSOR_TREUE;
});

function battleSpiel(): GameState {
  const gs = structuredClone(createSingleplayerGameState());
  gs.scenarioMeta = { ...(gs.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  gs.seasonState.leagueByTeamId = Object.fromEntries(gs.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
  return gs;
}

const ALLE_KI = (gs: GameState) => Object.fromEntries(gs.teams.map((t) => [t.teamId, { controlMode: "ai" }])) as never;

/** Neues Battle-Spiel wie im Neu-Spiel-Weg (Ligageld, eigene Sponsoren, ohne Rang); `treue` stempelt zusaetzlich die neue Regel. */
function spiel(treue: boolean, vorher: (gs: GameState) => GameState = (gs) => gs): GameState {
  let gs = stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(battleSpiel())));
  gs = stempleSponsorOhneRangNeuesSpiel(stempleEigeneSponsorenNeuesSpiel(stempleLigageldNeuesSpiel(gs)));
  if (treue) gs = stempleSponsorTreueNeuesSpiel(gs);
  gs = stempleVorlaeufig(ensureSeasonSponsorOffers(vorher(gs)));
  return stempleVorlaeufig(chooseSponsorOfferForAiTeams(gs, ALLE_KI(gs)));
}

const liga2 = (gs: GameState, teamId: string) => gs.seasonState.leagueByTeamId?.[teamId] === "liga2";

describe("Sponsor-Treue und Liga-2-Sockel", () => {
  it("Treue zaehlt ueber Verlaengerungen, ohne die Marke am Angebot bleibt es beim Vertragsjahr", () => {
    const neu = sterneProfil(null, "eigen", "", true, { liga2: false });
    const alt = sterneProfil(null, "eigen", "", true);
    expect(treueBonusSterne(alt, 1, 2)).toBe(alt.treue[0]);
    expect(treueBonusSterne(neu, 1, 0)).toBe(0);
    expect(treueBonusSterne(neu, 1, 1)).toBe(neu.treue[1]);
    expect(treueBonusSterne(neu, 2, 1)).toBe(neu.treue[2]);
    expect(neu.treue).toEqual(SPONSOR_TREUE_NEU[neu.sterne]);
    for (const st of STERNE_LISTE) expect(SPONSOR_TREUE_NEU[st][2]).toBeGreaterThan(0);
  });

  it("Liga 2: kleinerer Zielbonus und fester Sockel-Zuschlag; Liga 1 unveraendert", () => {
    const gs = spiel(true);
    expect(sponsorTreueAktivFuer(gs)).toBe(true);
    for (const t of gs.teams) {
      const s = getTeamSponsorContract(gs, t.teamId)!.sponsorTopf!.sterne!;
      if (liga2(gs, t.teamId)) {
        expect(s.zielMax).toBe(SPONSOR_LIGA2.zielMax[s.sterne]);
        expect(s.sockelPlus ?? 0).toBe(liga2SockelPlus(s.sterne));
      } else {
        expect(s.zielMax).toBe(SPONSOR_OHNE_RANG.zielMax[s.sterne]);
        expect(s.sockelPlus).toBeUndefined();
      }
    }
    const zweite = gs.teams.find((t) => liga2(gs, t.teamId))!;
    const u = baueSterneUebersicht(gs, zweite.teamId)!;
    expect(u.sterneTabelle.map((z) => z.ziel)).toEqual(STERNE_LISTE.map((st) => SPONSOR_LIGA2.zielMax[st]));
  });

  it("der Topf geht auf, und der Zuschlag kommt beim Team fest an (gezeigt = gebucht)", () => {
    const g = sichereSponsorTopf(spiel(true), "2026-12-24T00:00:00.000Z");
    const f = gueltigerSponsorStempel(g)!.eingefroren!;
    const teams = Object.values(f.teams);
    const sockel = teams.reduce((sum, t) => sum + t.grundbetrag * (t.sterne?.wagnis ?? 1), 0);
    // 0,1er-Rundung je Klub: unter 1 C Abweichung ueber alle Klubs.
    expect(Math.abs(sockel + f.treueSumme + (f.zielReserve ?? 0) + 4 * (f.farbTopf[0] + f.farbTopf[1]) - f.topf)).toBeLessThan(1);
    const alt = gueltigerSponsorStempel(sichereSponsorTopf(spiel(false), "2026-12-24T00:00:00.000Z"))!.eingefroren!;
    for (const t of teams) {
      const s = getTeamSponsorContract(g, t.teamId)!.sponsorTopf!.sterne!;
      const vorher = alt.teams[t.teamId]!.sterne!;
      // Gleiche Marke (gleiche Sterne): der Festbetrag ist um genau den Zuschlag hoeher.
      if (vorher.sterne !== s.sterne) continue;
      expect(Math.abs(t.sterne!.fest - vorher.fest - (s.sockelPlus ?? 0))).toBeLessThan(0.4);
    }
  });

  it("wer die Marke schon kennt, bekommt den Bonus ab dem ersten Jahr des neuen Vertrags", () => {
    const basis = spiel(true);
    const team = basis.teams[0]!.teamId;
    const marke = getTeamSponsorContract(basis, team)!.sponsorParentBrandId!;
    const gs = sichereSponsorTopf(
      spiel(true, (g) => ({ ...g, seasonState: { ...g.seasonState, sponsorMarkenSaisonenByTeamId: { [team]: { [marke]: 2 } } } })),
      "2026-12-24T00:00:00.000Z",
    );
    const c = getTeamSponsorContract(gs, team)!;
    if (c.sponsorParentBrandId === marke) {
      expect(gueltigerSponsorStempel(gs)!.eingefroren!.teams[team]!.treue).toBe(c.sponsorTopf!.sterne!.treue[2]);
    }
    const karte = treueText(c.sponsorTopf!.sterne!, 2);
    expect(karte).toContain("ab sofort");
  });

  it("Rueckweg OLY_SPONSOR_TREUE=alt: ein neues Spiel startet mit den alten Zahlen", () => {
    process.env.OLY_SPONSOR_TREUE = "alt";
    const gs = spiel(true);
    expect(sponsorTreueAktivFuer(gs)).toBe(false);
    const s = getTeamSponsorContract(gs, gs.teams.find((t) => liga2(gs, t.teamId))!.teamId)!.sponsorTopf!.sterne!;
    expect(s.sockelPlus).toBeUndefined();
    expect(s.zielMax).toBe(SPONSOR_OHNE_RANG.zielMax[s.sterne]);
  });

  it("die Staffel nennt die Betraege je Farb-Platz und den Nullpunkt", () => {
    expect(staffelText(7, { ziel: 4, null: 9 })).toBe("Anteilig: Platz 4 +7,0 · Platz 5 +5,6 · Platz 6 +4,2 … · ab Platz 9 nichts, kein Abzug.");
    expect(staffelText(7, null)).toContain("Anteilig");
    expect(staffelText(0, null)).toBeNull();
  });
});
