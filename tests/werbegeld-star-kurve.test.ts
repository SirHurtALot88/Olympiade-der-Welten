import { afterEach, describe, expect, it } from "vitest";

import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { FANPROFILE } from "@/lib/marketing/marketing-daten";
import { MARKETING_KONFIG, WERBE_STAR, berechneMarketing, starStufe, type MarketingSpielerEingabe, type MarketingTeamEingabe } from "@/lib/marketing/marketing-modell";
import { stempleMarketingBeimAnlegen, stempleMarketingNachLaden, werbeKurveFuer } from "@/lib/marketing/marketing-regel";
import { aktualisiereMarketingStand, marketingStempelFuerSaisonwechsel } from "@/lib/marketing/marketing-team";

/** Werbegeld-Star-Kurve (22.12.): Stars lohnen sich, schwache Spieler bringen nichts; nur neue Spiele, Rueckweg OLY_WERBE_KURVE. */
const TEAM: MarketingTeamEingabe = {
  profil: { teamId: "W-D", name: "Test", ton: 0, zielgruppe: "alle", mag: { rassen: [], klassen: [], traits: [] }, meidet: { rassen: [], klassen: [], traits: [] }, fanfarbe: FANPROFILE["W-D"]?.farbeStart ?? [5, 5, 5, 5] },
  liga: 1,
  erfolgPunkte: 0,
  erfolgGrund: "erste Saison",
  teamAnteilMax: 70,
};
const spieler = (staerke: number, gehalt = 20): MarketingSpielerEingabe => ({ race: "Human", className: "Hero", traits: ["Loyal"], leistungPerz: 100, gehalt, staerke });
const neu = () => stempleMarketingBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(createFreshSeasonOneGameState()));

afterEach(() => {
  delete process.env.OLY_WERBE_KURVE;
});

describe("Star-Kurve: die Rechnung", () => {
  const star = { ...TEAM, werbeKurve: "star" as const };
  it("bis Staerke 32 kein Werbegeld, darueber stark steigend und nach oben offen", () => {
    expect(berechneMarketing(spieler(32), star).werbegeld).toBe(0);
    const werte = [45, 57, 76, 91, 99].map((r) => berechneMarketing(spieler(r), star).werbegeld);
    expect(werte).toEqual([...werte].sort((a, b) => a - b));
    expect(werte[3]! / werte[1]!).toBeGreaterThan(4);
    expect(starStufe(72)).toBeCloseTo(1);
    expect(starStufe(99)).toBeGreaterThan(2);
  });
  it("Netz 35 % statt 25 % des Gehalts", () => {
    const e = berechneMarketing(spieler(91, 10), star);
    expect(e.netzGreift).toBe(true);
    expect(e.ansTeam).toBeCloseTo(10 * WERBE_STAR.klauselNetz["0"]);
    const alt = berechneMarketing(spieler(91, 10), TEAM);
    expect(alt.netzAnteil).toBe(MARKETING_KONFIG.klauselNetz["0"]);
    expect(alt.star).toBeNull();
  });
});

describe("Star-Kurve: Stempel", () => {
  it("neues Spiel ja, laufender Spielstand nie (auch nicht beim Saisonwechsel)", () => {
    const gs = neu();
    expect(werbeKurveFuer(gs)).toBe("star");
    const naechste = marketingStempelFuerSaisonwechsel(gs, gs.seasonState.seasonId, "season-2");
    expect(naechste.werbeKurve).toBe("star");

    const laufend = stempleMarketingNachLaden({ ...gs, seasonState: { ...gs.seasonState, marketingRegel: null } });
    expect(werbeKurveFuer(laufend)).toBeNull();
    expect(marketingStempelFuerSaisonwechsel(laufend, laufend.seasonState.seasonId, "season-2").werbeKurve).toBeUndefined();
    const alterStempel = { ...gs, seasonState: { ...gs.seasonState, marketingRegel: { ...gs.seasonState.marketingRegel!, werbeKurve: undefined } } };
    expect(marketingStempelFuerSaisonwechsel(alterStempel, gs.seasonState.seasonId, "season-2").werbeKurve).toBeUndefined();
  });
  it("Rueckweg OLY_WERBE_KURVE=alt: neues Spiel und naechste Saison ohne Star-Kurve", () => {
    const vorher = neu();
    process.env.OLY_WERBE_KURVE = "alt";
    expect(werbeKurveFuer(neu())).toBeNull();
    expect(werbeKurveFuer(vorher)).toBe("star");
    expect(marketingStempelFuerSaisonwechsel(vorher, vorher.seasonState.seasonId, "season-2").werbeKurve).toBeUndefined();
  });
  it("Notbremse alt-sofort: die Buchung spiegelt sie in den Stempel", () => {
    const gs = neu();
    process.env.OLY_WERBE_KURVE = "alt-sofort";
    const nach = aktualisiereMarketingStand(gs, 1);
    expect(nach.seasonState.marketingRegel?.werbeKurveNotbremse).toBe(true);
    expect(werbeKurveFuer(nach)).toBeNull();
  });
});
