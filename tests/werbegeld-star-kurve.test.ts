import { afterEach, describe, expect, it } from "vitest";

import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { FANPROFILE } from "@/lib/marketing/marketing-daten";
import { MARKETING_KONFIG, WERBE_STAR, berechneMarketing, starStufe, type MarketingSpielerEingabe, type MarketingTeamEingabe } from "@/lib/marketing/marketing-modell";
import { stempleMarketingBeimAnlegen, stempleMarketingNachLaden, werbeKurveFuer } from "@/lib/marketing/marketing-regel";
import { aktualisiereMarketingStand, marketingJahresbetrag, marketingKaderHash, marketingMoralZuschlag, marketingStempelFuerSaisonwechsel, marketingTeamUebersicht } from "@/lib/marketing/marketing-team";
import { klauselFuerVertrag, klauselZeilen } from "@/lib/marketing/marketing-klausel";
import { werbeForm, werbeFormFuer } from "@/lib/marketing/werbe-form";
import { werbesatzFuer } from "@/lib/marketing/werbesatz";
import { waehleWerbesatz } from "@/lib/marketing/werbesatz-wahl";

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
  it("auch in Topform nie mehr als 25 % vom Gehalt ans Team, in keinem Satz", () => {
    for (const klausel of [-1, 0, 1] as const) {
      const e = berechneMarketing({ ...spieler(99, 10), form: 1.25, klausel }, star);
      expect(e.ansTeam).toBeLessThanOrEqual(2.5 + 1e-9);
      expect(e.netzAnteil).toBeLessThanOrEqual(WERBE_STAR.maxVomGehalt);
    }
    expect(berechneMarketing({ ...spieler(99, 10), form: 1.25, klausel: 1 }, star).ansTeam).toBeCloseTo(2.5);
  });
  it("Netz je Werbesatz 15 / 20 / 24 % vom Gehalt, mal Form (stark und ausgewogen hoechstens 25 %)", () => {
    const e = berechneMarketing(spieler(91, 10), star);
    expect(e.netzGreift).toBe(true);
    expect(e.ansTeam).toBeCloseTo(10 * WERBE_STAR.klauselNetz["0"]);
    expect(berechneMarketing({ ...spieler(91, 10), form: 1.25 }, star).ansTeam).toBeCloseTo(2.5);
    expect(berechneMarketing({ ...spieler(91, 10), form: 0.6 }, star).ansTeam).toBeCloseTo(1.2);
    expect(berechneMarketing({ ...spieler(91, 10), klausel: 1 }, star).ansTeam).toBeCloseTo(2.4);
    const alt = berechneMarketing(spieler(91, 10), TEAM);
    expect(alt.netzAnteil).toBe(MARKETING_KONFIG.klauselNetz["0"]);
    expect(alt.star).toBeNull();
  });
});

describe("Werbesatz des Teams", () => {
  const star = { ...TEAM, werbeKurve: "star" as const };
  it("wirkt auf die Moral aller, auch ohne Werbegeld; niemand lehnt ihn ab; Diva staerker", () => {
    const mitlaeufer = { ...spieler(30), traits: [] as string[] };
    expect(berechneMarketing({ ...mitlaeufer, klausel: 1 }, star).moralZuschlag).toBe(-3);
    expect(berechneMarketing({ ...mitlaeufer, klausel: -1 }, star).moralZuschlag).toBe(3);
    expect(berechneMarketing({ ...mitlaeufer, klausel: 0 }, star).moralZuschlag).toBe(0);
    expect(berechneMarketing({ ...mitlaeufer, traits: ["Diva"], klausel: 1 }, star).satzMoral).toBeLessThan(-3);
    expect(berechneMarketing({ ...mitlaeufer, klausel: 1 }, TEAM).satzMoral).toBe(0);
  });
  it("Wahl: nur drei Stufen, nur mit Star-Kurve; gilt fuer alle Spieler des Teams", () => {
    const gs = neu();
    const teamId = gs.teams[0]!.teamId;
    expect(waehleWerbesatz(gs, teamId, 2).ok).toBe(false);
    const alt = { ...gs, seasonState: { ...gs.seasonState, marketingRegel: { ...gs.seasonState.marketingRegel!, werbeKurve: undefined } } };
    expect(waehleWerbesatz(alt, teamId, 1).ok).toBe(false);
    const r = waehleWerbesatz(gs, teamId, 1);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(werbesatzFuer(r.gameState, teamId)).toBe(1);
    const u = marketingTeamUebersicht(r.gameState, teamId);
    expect(u.zeilen.every((z) => z.klausel === 1)).toBe(true);
    // Die Wahl macht den gebuchten Stand ungueltig: die naechste Buchung rechnet mit dem neuen Satz.
    expect(marketingKaderHash(r.gameState, teamId)).not.toBe(marketingKaderHash(gs, teamId));
  });
  it("Hin-und-her-Wechsel bringt nichts: Moral und Kasse werden zusammen beim Buchen eingefroren", () => {
    const basis = neu();
    const teamId = basis.teams[0]!.teamId;
    const player = { ...basis.players[0]!, rating: 91, traitsPositive: [], traitsNegative: [] };
    const eintrag = { id: "r-test", teamId, playerId: player.id, salary: 20, upkeep: 20, contractLength: 3 } as RosterEntry;
    const gs: GameState = { ...basis, players: [player, ...basis.players.slice(1)], rosters: [...basis.rosters.filter((x) => x.playerId !== player.id), eintrag] };
    const waehle = (g: GameState, stufe: number) => {
      const r = waehleWerbesatz(g, teamId, stufe);
      if (!r.ok) throw new Error(r.reason);
      return r.gameState;
    };
    const gebucht = aktualisiereMarketingStand(waehle(gs, 1), 1);
    const moral = marketingMoralZuschlag(gebucht, teamId, player.id);
    const kasse = marketingJahresbetrag(gebucht, teamId);
    const gewechselt = waehle(gebucht, -1);
    expect(marketingMoralZuschlag(gewechselt, teamId, player.id)).toBe(moral);
    expect(marketingJahresbetrag(gewechselt, teamId)).toBe(kasse);
    // Erst die naechste Buchung nimmt den neuen Satz, und zwar beides zugleich.
    const naechste = aktualisiereMarketingStand(gewechselt, 2);
    expect(marketingMoralZuschlag(naechste, teamId, player.id)).toBeGreaterThan(moral);
    expect(marketingJahresbetrag(naechste, teamId)).toBeLessThan(kasse);
  });
});

describe("Ein Satz fuer alle", () => {
  const star = { ...TEAM, werbeKurve: "star" as const, kapitaenPunkte: 4, erfolgPunkte: 5 };
  const unterschiedlich: Partial<MarketingSpielerEingabe>[] = [
    { traits: [] },
    { traits: ["Mercenary", "Ambitious"] },
    { traits: ["Altruistic", "Loyal"] },
    { traits: ["Loyal"], istGesicht: true, restlaufzeit: 1, moralOhne: 20 },
  ];
  it("derselbe Anteil bei jedem (30 / 40 / 50 %), egal welche Wesenszuege, Botschafter, Laufzeit, Moral, Teamerfolg", () => {
    for (const klausel of [-1, 0, 1] as const) {
      const anteile = unterschiedlich.map((x) => berechneMarketing({ ...spieler(60, 20), ...x, klausel }, star).teamAnteilProzent);
      expect(new Set(anteile)).toEqual(new Set([40 + klausel * 10]));
    }
  });
  it("Wesenszuege, Botschafter und Kapitaen bestimmen nur, wie stark der Satz die Moral bewegt", () => {
    const moral = (x: Partial<MarketingSpielerEingabe>, klausel: -1 | 0 | 1, team: MarketingTeamEingabe = { ...TEAM, werbeKurve: "star" }) =>
      berechneMarketing({ ...spieler(30), ...x, klausel }, team).satzMoral;
    expect(moral({ traits: [] }, 1)).toBe(-3);
    expect(moral({ traits: ["Mercenary", "Ambitious"] }, 1)).toBeLessThan(-3);
    expect(moral({ traits: ["Altruistic", "Loyal"] }, 1)).toBeGreaterThanOrEqual(-1);
    expect(moral({ traits: [], istGesicht: true }, 1)).toBeGreaterThan(-3);
    expect(moral({ traits: [], istGesicht: true }, -1)).toBe(3);
    expect(moral({ traits: [] }, 1, { ...TEAM, werbeKurve: "star", kapitaenPunkte: 5 })).toBeGreaterThan(-3);
    expect(moral({ traits: ["Mercenary"] }, 0)).toBe(0);
  });
});

describe("In Verhandlungen", () => {
  it("keine Klausel je Vertrag und kein Gehaltsaufschlag; eine Zeile mit dem Werbesatz des Teams", () => {
    const basis = neu();
    const teamId = basis.teams[0]!.teamId;
    const player = basis.players[0]!;
    const r = waehleWerbesatz(basis, teamId, 1);
    if (!r.ok) throw new Error(r.reason);
    expect(klauselFuerVertrag(r.gameState, teamId, player, 1)).toBe(0);
    const zeilen = klauselZeilen(r.gameState, teamId, player, 10, 3, null);
    expect(zeilen).toHaveLength(1);
    expect(zeilen[0]).toMatchObject({ klausel: 1, gehalt: 10, erlaubt: true });
  });
});

describe("Werbe-Form der letzten Spieltage", () => {
  it("Bank 60 %, Stammspieler im Mittelfeld 100 %, immer vorn 125 %", () => {
    expect(werbeForm(0, 1)).toBeCloseTo(0.6);
    expect(werbeForm(1, 0.5)).toBeCloseTo(1);
    expect(werbeForm(1, 1)).toBeCloseTo(1.25);
    expect(werbeForm(0.4, 0.5)).toBeCloseTo(0.76);
  });
  it("ohne gewerteten Spieltag 1; mit Daten zaehlt der Einsatz", () => {
    const gs = neu();
    expect(werbeFormFuer(gs, "a", true)).toBe(1);
    const mit = {
      seasonState: {
        ...gs.seasonState,
        matchdayResults: [{ id: "m1" }],
        playerDisciplinePerformances: [
          { matchdayResultId: "m1", disciplineId: "d", playerId: "a", rankInDiscipline: 1 },
          { matchdayResultId: "m1", disciplineId: "d", playerId: "b", rankInDiscipline: 3 },
        ],
      },
    } as unknown as GameState;
    expect(werbeFormFuer(mit, "a", true)).toBeCloseTo(1.25);
    expect(werbeFormFuer(mit, "b", true)).toBeCloseTo(0.6);
    expect(werbeFormFuer(mit, "bank", true)).toBeCloseTo(0.6);
    expect(werbeFormFuer(mit, "fremd", false)).toBe(1);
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
