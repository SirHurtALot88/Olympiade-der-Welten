import { describe, expect, it, vi } from "vitest";

import { erwartungJeHeimspiel } from "@/lib/arena/arena-guv";
import { stempleArenaBeimAnlegen } from "@/lib/arena/arena-regel";
import { holeArenaStand } from "@/lib/arena/arena-stand";
import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { geldLageFuer, ligaGeldFuer } from "@/lib/finance/liga-geld";
import { erwarteteEinnahmenFuer } from "@/lib/finance/sponsor-erwartung";
import { berechneAnzeigeBudgetStand } from "@/lib/finance/draft-kassen-anzeige";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMarketingBeimAnlegen } from "@/lib/marketing/marketing-regel";
import { MARKETING_TV_ABZUG } from "@/lib/resolve/marketing-wachstum";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import { stempleEigeneSponsorenNeuesSpiel } from "@/lib/resolve/eigene-sponsoren";
import { stempleGeldRestNeuesSpiel } from "@/lib/resolve/geld-rest";
import { stempleGeldVerteilungNeuesSpiel } from "@/lib/resolve/geld-verteilung";
import { stempleLohnWachstumNeuesSpiel } from "@/lib/resolve/lohn-wachstum";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { stempleSponsorOhneRangNeuesSpiel } from "@/lib/resolve/sponsor-ohne-rang";
import { stempleSponsorTreueNeuesSpiel } from "@/lib/resolve/sponsor-treue";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { chooseSponsorOfferForAiTeams, ensureSeasonSponsorOffers } from "@/lib/sponsor/sponsor-offer-service";
import { GELD_REST } from "@/lib/sponsors/geld-rest-modell";
import { berechneGeldRestStand, geldRestGrundVorDraft, geldRestSchaetzungVorDraft, stempleGeldRestStandVorab } from "@/lib/sponsors/geld-rest-spielstand";
import { geldRestAnzeigeSicht } from "@/lib/sponsors/geld-rest-anzeige";
import { LIGAGELD } from "@/lib/sponsors/ligageld-modell";
import { ligageldTeam } from "@/lib/sponsors/ligageld-spielstand";
import { waehleSponsorenNachDraft } from "@/lib/sponsors/sponsor-nach-draft-wahl";
import { stempleSponsorNachDraftNeuesSpiel } from "@/lib/resolve/sponsor-nach-draft";
import { berechneVorlaeufig, sichereSponsorTopf, stempleGeldRestVorabMitZusage, stempleVorlaeufig } from "@/lib/sponsors/sponsor-topf-stichtag";

vi.setConfig({ testTimeout: 240_000 });

/** Neues Battle-Spiel mit Ligageld, festen Sponsoren und Geldregel: 16 Klubs je Liga. */
function spiel(opts: { geldRest?: boolean; kasse?: number; faktor?: number } = {}): GameState {
  const gs = structuredClone(createSingleplayerGameState());
  gs.scenarioMeta = { ...(gs.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  gs.seasonState.leagueByTeamId = Object.fromEntries(gs.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
  if (opts.kasse != null) for (const t of gs.teams) t.cash = opts.kasse;
  if (opts.faktor != null) gs.seasonState.seasonEconomyFactors = [{ seasonId: gs.seasonState.seasonId, horizonIndex: 0, factor: opts.faktor } as never];
  let g = stempleSponsorTreueNeuesSpiel(stempleSponsorOhneRangNeuesSpiel(stempleGeldVerteilungNeuesSpiel(stempleEigeneSponsorenNeuesSpiel(stempleLigageldNeuesSpiel(stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(gs))))))));
  if (opts.geldRest !== false) g = stempleGeldRestNeuesSpiel(g);
  // Wie im Spiel: die Vorab-Zusage (mit der Schaetzung) steht, bevor unterschrieben wird.
  g = stempleVorlaeufig(stempleGeldRestStandVorab(ensureSeasonSponsorOffers(g)));
  const alleKi = Object.fromEntries(g.teams.map((t) => [t.teamId, { controlMode: "ai" }])) as never;
  return stempleVorlaeufig(chooseSponsorOfferForAiTeams(g, alleKi));
}

const summe = (w: Record<number, number>) => w[1]! + w[2]!;

describe("Geldregel am Spielstand", () => {
  it("ohne Stempel (laufendes Spiel) gibt es keinen Stand und das TV-Geld bleibt wie bisher", () => {
    const alt = spiel({ geldRest: false });
    expect(stempleGeldRestStandVorab(alt)).toBe(alt);
    expect(ligageldTeam(alt, alt.teams[0]!.teamId)!.mitte).toBeGreaterThan(0);
    expect(erwarteteEinnahmenFuer(alt, alt.teams[0]!.teamId)).toBeLessThan(erwarteteEinnahmenFuer(stempleGeldRestStandVorab(spiel()), alt.teams[0]!.teamId) * 3);
  });

  it("waehrend des Startdrafts gilt noch nichts (halb leere Kader sind kein Massstab)", () => {
    const g = spiel();
    const imDraft = { ...g, seasonState: { ...g.seasonState, ligaDraft: { status: "laeuft" } as never } };
    expect(berechneGeldRestStand(imDraft)).toBeNull();
  });

  it("Summe aller erwarteten Einnahmen = Kosten + (Faktor - 1) x Kassen, je Klub 1,75 : 1", () => {
    for (const faktor of [0.77, 1.0, 1.24]) {
      const g = stempleGeldRestStandVorab(spiel({ faktor, kasse: 40 }));
      const stand = g.seasonState.geldRestStand!;
      const erwartet = g.teams.reduce((s, t) => s + erwarteteEinnahmenFuer(g, t.teamId), 0);
      const soll = stand.kosten + (stand.faktor - 1) * stand.kassen;
      expect(erwartet / soll).toBeGreaterThan(0.97);
      expect(erwartet / soll).toBeLessThan(1.03);
      const jeLiga = [0, 1].map((l) => g.teams.slice(l * 16, l * 16 + 16).reduce((s, t) => s + erwarteteEinnahmenFuer(g, t.teamId), 0) / 16);
      expect(jeLiga[0]! / jeLiga[1]!).toBeGreaterThan(1.68);
      expect(jeLiga[0]! / jeLiga[1]!).toBeLessThan(1.82);
    }
  });

  it("Marketing obendrauf (marketingWachstum): in den Plan geht der Anker, nicht das echte Marketing", () => {
    const g = stempleMarketingBeimAnlegen(stempleGeldRestStandVorab(spiel({ kasse: 40 })));
    const mit = (anker: number) => {
      const stand = { ...g.seasonState.geldRestStand!, marketingAnker: { 1: anker, 2: anker } };
      return berechneGeldRestStand({ ...g, seasonState: { ...g.seasonState, geldRestStand: stand } }, { stichtag: "2027-01-01T00:00:00.000Z" })!;
    };
    const ohne = mit(0);
    const hoch = mit(10);
    expect(hoch.marketingAnker).toEqual({ 1: 10, 2: 10 });
    expect(hoch.planEigen[1] - ohne.planEigen[1]).toBeCloseTo(16 * 10 * MARKETING_TV_ABZUG, 0);
    expect(hoch.restJeLiga[1]).toBeLessThan(ohne.restJeLiga[1]);
  });

  it("plant die Vorstandspraemien mit festem Erwartungswert je Liga, egal ob schon Ziele mit Betrag im Stand stehen", () => {
    const g = stempleGeldRestStandVorab(spiel({ kasse: 40 }));
    const mitZielen = {
      ...g,
      seasonState: {
        ...g.seasonState,
        teamSeasonObjectives: g.teams.map((t) => ({ seasonId: g.seasonState.seasonId, teamId: t.teamId, objectiveId: "x", rewardCash: 40 }) as never),
      },
    };
    expect(berechneGeldRestStand(mitZielen)!.planEigen).toEqual(berechneGeldRestStand(g)!.planEigen);
  });

  it("plant Heimspiele mit ihren Ereignissen: mehr als das neutrale Spiel", () => {
    const klein = stempleArenaBeimAnlegen(spiel({ kasse: 40 }));
    // Grosse Stadien, damit die Ereignisse nicht an ausverkauften Raengen haengen bleiben.
    const arena = Object.fromEntries(klein.teams.map((t) => {
      const stand = holeArenaStand(klein, t.teamId);
      return [t.teamId, { ...stand, plaetze: { steh: stand.plaetze.steh * 10, sitz: stand.plaetze.sitz * 10, loge: stand.plaetze.loge } }];
    }));
    // Voller Spielplan (der Teststand hat nur zwei Partien): je Spieltag die eine Haelfte daheim.
    const schedule = klein.season.matchdayIds!.flatMap((matchdayId, i) =>
      klein.teams.slice(0, 16).map((t, k) => {
        const gegner = klein.teams[16 + k]!.teamId;
        return { matchdayId, homeTeamId: i % 2 === 0 ? t.teamId : gegner, awayTeamId: i % 2 === 0 ? gegner : t.teamId };
      }),
    );
    const g = { ...klein, seasonState: { ...klein.seasonState, arena, schedule } } as GameState;
    const ohneRegel = { ...g, seasonState: { ...g.seasonState, geldRest: undefined } } as GameState;
    const tickets = (s: GameState) => s.teams.reduce((a, t) => a + erwartungJeHeimspiel(s, t.teamId), 0);
    expect(tickets(g)).toBeGreaterThan(tickets(ohneRegel) * 1.05);
    expect(tickets(g)).toBeLessThan(tickets(ohneRegel) * 1.5);
  });

  it("Stichtag friert ein: TV-Geld zahlt tvJeLiga, die festen Sponsoren den Sponsor-Anteil", () => {
    const vorab = stempleGeldRestStandVorab(spiel({ kasse: 40 }));
    expect(vorab.seasonState.geldRestStand!.stichtag).toBeNull();
    const g = sichereSponsorTopf(vorab, "2026-12-24T00:00:00.000Z");
    const stand = g.seasonState.geldRestStand!;
    expect(stand.stichtag).toBe("2026-12-24T00:00:00.000Z");
    for (const [liga, teams] of [[1, g.teams.slice(0, 16)], [2, g.teams.slice(16)]] as const) {
      const tv = ligageldTeam(g, teams[0]!.teamId)!.mitte * teams.length;
      expect(tv).toBeCloseTo(stand.tvJeLiga[liga], 0);
      const sponsor = teams.reduce((s, t) => {
        const e = g.seasonState.sponsorRegel!.eingefroren!.teams[t.teamId]!;
        return s + (e.sterne ? e.sterne.garantie : e.grundbetrag);
      }, 0);
      expect(sponsor / stand.sponsorAnteilRest[liga]).toBeGreaterThan(0.95);
      expect(sponsor / stand.sponsorAnteilRest[liga]).toBeLessThan(1.05);
    }
    // Sponsor-Treue: Liga-2-Vertraege tragen einen festen Sockel-Zuschlag, der IM Sponsor-Anteil der Liga steckt (Pruefung oben).
    expect(g.teams.slice(16).some((t) => (getTeamSponsorContract(g, t.teamId)?.sponsorTopf?.sterne?.sockelPlus ?? 0) > 0)).toBe(true);
    // Ein zweiter Stichtag aendert nichts.
    expect(sichereSponsorTopf(g)).toBe(g);
  });

  it("halb leere Kader nach dem Draft (Fehler 21.12.): die Kosten ergaenzen jeden fehlenden Platz bis 12", () => {
    const voll = spiel({ kasse: 40 });
    const halb = { ...voll, rosters: voll.rosters.filter((r, i, alle) => alle.slice(0, i).filter((x) => x.teamId === r.teamId).length < 6) };
    const kVoll = berechneGeldRestStand(voll)!;
    const kHalb = berechneGeldRestStand(halb)!;
    const gehaltHalb = halb.rosters.reduce((s, r) => s + (r.salary ?? 0), 0);
    expect(kHalb.kosten).toBeGreaterThan(gehaltHalb * 1.6);
    expect(summe(kHalb.restJeLiga)).toBeGreaterThan(summe(kVoll.restJeLiga) * 0.5);
  });

  it("der unterschriebene Sponsorbetrag bleibt, das TV-Geld faengt die Verschiebung auf", () => {
    const g = spiel({ kasse: 40 });
    const zugesagt = g.teams.map((t) => getTeamSponsorContract(g, t.teamId)?.sponsorTopf?.zugesagt);
    expect(zugesagt.every((z) => z && z.garantie > 0)).toBe(true);
    // Nach der Unterschrift werden die Kader billiger (10 % weniger Gehalt): der Rest sinkt, die Sponsorbetraege nicht.
    const billiger = { ...g, rosters: g.rosters.map((r) => ({ ...r, salary: (r.salary ?? 0) * 0.9 })) };
    const fest = sichereSponsorTopf(stempleGeldRestVorabMitZusage(billiger), "2026-12-24T00:00:00.000Z");
    const stand = fest.seasonState.geldRestStand!;
    g.teams.forEach((t, i) => {
      const e = fest.seasonState.sponsorRegel!.eingefroren!.teams[t.teamId]!;
      expect(Math.abs(e.sterne!.garantie - zugesagt[i]!.garantie)).toBeLessThanOrEqual(0.1);
    });
    for (const [liga, teams] of [[1, fest.teams.slice(0, 16)], [2, fest.teams.slice(16)]] as const) {
      const sponsor = teams.reduce((s, t) => {
        const e = fest.seasonState.sponsorRegel!.eingefroren!.teams[t.teamId]!;
        return s + e.grundbetrag * e.sterne!.wagnis + e.treue;
      }, 0);
      expect(stand.tvJeLiga[liga] + sponsor).toBeCloseTo(stand.restJeLiga[liga], 0);
    }
  });

  it("Draft-Ende: nach der Sponsorwahl der KI steht das TV-Geld schon richtig, Laden aendert es nicht mehr", () => {
    const basis = stempleSponsorNachDraftNeuesSpiel(spiel({ kasse: 40 }), true);
    const ohne: GameState = { ...basis, seasonState: { ...basis.seasonState, sponsorContractsByTeamId: {}, geldRestStand: undefined, ligaDraft: { status: "fertig", saisonId: basis.season.id } as never } };
    const nachWahl = waehleSponsorenNachDraft(stempleGeldRestVorabMitZusage(ohne));
    const vertraege = Object.keys(nachWahl.seasonState.sponsorContractsByTeamId ?? {}).length;
    expect(vertraege).toBeGreaterThan(0);
    expect(nachWahl.seasonState.geldRestStand!.signatur.endsWith(`|${vertraege}`)).toBe(true);
    expect(stempleGeldRestVorabMitZusage(nachWahl)).toBe(nachWahl);
  });

  it("Schaetzung: fehlende Plaetze bis zur Kadergroesse der Vorsaison, und bei jeder Kaderaenderung neu", () => {
    const voll = spiel({ kasse: 40 });
    const vorher = Object.fromEntries(voll.teams.map((t) => [t.teamId, voll.rosters.filter((r) => r.teamId === t.teamId).length]));
    // Vertragsende: jeder dritte Vertrag laeuft aus.
    const halb = { ...voll, rosters: voll.rosters.filter((_, i) => i % 3 !== 0) };
    const kVoll = berechneGeldRestStand(voll)!;
    const ohne = berechneGeldRestStand(halb)!;
    const mit = berechneGeldRestStand(halb, { kaderVorher: vorher })!;
    expect(mit.kosten).toBeGreaterThan(ohne.kosten);
    expect(Math.abs(mit.kosten / kVoll.kosten - 1)).toBeLessThan(0.05);
    expect(ohne.kosten / kVoll.kosten).toBeLessThan(0.9);
    const erst = stempleGeldRestStandVorab(halb, { kaderVorher: vorher });
    expect(stempleGeldRestStandVorab(erst)).toBe(erst);
    const nachKauf = stempleGeldRestStandVorab({ ...erst, rosters: voll.rosters });
    expect(nachKauf.seasonState.geldRestStand!.signatur).not.toBe(erst.seasonState.geldRestStand!.signatur);
    expect(nachKauf.seasonState.geldRestStand!.kaderVorher).toEqual(erst.seasonState.geldRestStand!.kaderVorher);
  });

  it("vor dem Startdraft zeigen die Angebote schon die neue Groessenordnung (Richtwert fuer volle Kader)", () => {
    const g = spiel({ kasse: 40 });
    const vorDraft = { ...g, rosters: [], seasonState: { ...g.seasonState, geldRestStand: null, ligaDraft: { status: "laeuft" } as never } };
    const grund = geldRestGrundVorDraft(vorDraft)!;
    expect(grund).not.toBeNull();
    expect(berechneVorlaeufig(vorDraft).grund).toEqual(grund);
    expect(geldRestGrundVorDraft(g)).toBeNull();
    const ohneRegel = spiel({ geldRest: false });
    expect(geldRestGrundVorDraft({ ...ohneRegel, rosters: [] })).toBeNull();
  });

  it.each([0.77, 0.86, 1.0, 1.24])("neues Spiel vor dem Draft (Faktor %s): TV und Sponsor nie 0, im Draft unveraendert, nah am Wert nach dem Draft", (faktor) => {
    const voll = spiel({ kasse: 345, faktor });
    // Wie im echten neuen Spiel: volle Startkasse, noch kein Draft, nur EIN fest vergebener Spieler steht schon in einem Kader.
    const vorDraft = { ...voll, rosters: voll.rosters.slice(0, 1), seasonState: { ...voll.seasonState, geldRestStand: null, ligaDraft: undefined, sponsorContractsByTeamId: {} } };
    expect(berechneGeldRestStand(vorDraft)).toBeNull();
    const vor = geldRestSchaetzungVorDraft(vorDraft)!;
    for (const liga of [1, 2] as const) {
      expect(vor.tvJeLiga[liga]).toBeGreaterThan(0);
      expect(vor.festJeLiga[liga]).toBeGreaterThan(0);
    }
    expect(Math.min(...Object.values(vor.grundJeTeam))).toBeGreaterThan(0);
    // Mitten im Draft (halbe Kader, halbe Kasse) steht derselbe Betrag da.
    const imDraft = {
      ...vorDraft,
      teams: vorDraft.teams.map((t) => ({ ...t, cash: 150 })),
      rosters: voll.rosters.filter((_, i) => i % 2 === 0),
      seasonState: { ...vorDraft.seasonState, ligaDraft: { status: "laeuft" } as never },
    };
    expect(geldRestGrundVorDraft(imDraft)).toEqual(vor.grundJeTeam);
    // Nach dem Draft mit Kosten und Kasse in Hoehe der Richtwerte: die Schaetzung davor lag nah daran.
    const ligaVon = (id: string): 1 | 2 => (voll.seasonState.leagueByTeamId![id] === "liga2" ? 2 : 1);
    const gehaltVon = (id: string) => voll.rosters.filter((r) => r.teamId === id).reduce((a, r) => a + (r.salary ?? 0), 0);
    const nachDraft = {
      ...voll,
      teams: voll.teams.map((t) => ({ ...t, cash: GELD_REST.richtwertKasseJeTeam[ligaVon(t.teamId)] })),
      rosters: voll.rosters.map((r) => ({ ...r, salary: ((r.salary ?? 0) * GELD_REST.richtwertKostenJeTeam[ligaVon(r.teamId)]) / gehaltVon(r.teamId) })),
    };
    const nach = berechneGeldRestStand(nachDraft)!;
    for (const liga of [1, 2] as const) expect(Math.abs(vor.restJeLiga[liga] / nach.restJeLiga[liga] - 1)).toBeLessThan(0.3);
  });

  it("vor dem Draft zeigt „Geld in der Liga“ die Schaetzung, Rahmen und TV-Geld der Rechnung bleiben wie bisher", () => {
    const voll = spiel({ kasse: 345, faktor: 1.01 });
    const vorDraft = { ...voll, rosters: voll.rosters.slice(0, 1), seasonState: { ...voll.seasonState, geldRestStand: null, ligaDraft: undefined, sponsorContractsByTeamId: {} } };
    const schaetzung = geldRestSchaetzungVorDraft(vorDraft)!;
    const ohneRegel = { ...vorDraft, seasonState: { ...vorDraft.seasonState, geldRest: null } };
    for (const [liga, t] of [[1, vorDraft.teams[0]!], [2, vorDraft.teams[20] ?? vorDraft.teams[16]!]] as const) {
      const tvSchaetzung = schaetzung.tvJeLiga[liga] / 16;
      // Die Rechnung (Rahmen, Startkasse, KI) liest weiter das TV-Geld von heute, wie ohne Regel.
      expect(ligageldTeam(vorDraft, t.teamId)!.mitte).toBe(ligageldTeam(ohneRegel, t.teamId)!.mitte);
      const lage = geldLageFuer(vorDraft, t.teamId);
      expect(lage.hoechstens).toBeCloseTo(berechneAnzeigeBudgetStand(vorDraft, t.teamId).gehalt.gesamt, 0);
      // Angezeigt wird, was nach dem Draft kommt.
      expect(ligageldTeam(geldRestAnzeigeSicht(vorDraft), t.teamId)!.mitte).toBeCloseTo(tvSchaetzung, 5);
      expect(lage.einnahmen).toBeCloseTo(tvSchaetzung + schaetzung.festJeTeam[t.teamId]! + schaetzung.eigenJeTeam[t.teamId]!, 0);
      const tabelle = ligaGeldFuer(vorDraft, t.teamId).tv.find((x) => x.liga === liga)!;
      expect(tabelle.jePlatz.reduce((a, b) => a + b, 0) / tabelle.klubs).toBeCloseTo(tvSchaetzung, 0);
    }
    expect(ligaGeldFuer(vorDraft, vorDraft.teams[0]!.teamId).alleEinnahmen).toBe(true);
    // Nach dem Draft gibt es keine eigene Anzeige-Sicht.
    expect(geldRestAnzeigeSicht(voll)).toBe(voll);
  });

  it("Leichtes Wachstum: der erste Stichtag legt die Grundlinie fest, ab der naechsten Saison zaehlt ein Viertel davon (+1,5 % je Saison)", () => {
    const s1 = sichereSponsorTopf(stempleGeldRestStandVorab(stempleLohnWachstumNeuesSpiel(spiel({ kasse: 40 }))), "2026-12-24T00:00:00.000Z");
    const stand1 = s1.seasonState.geldRestStand!;
    expect(stand1.grundlinie!.kosten).toBeCloseTo(stand1.kosten, 0);
    expect(stand1.kostenAnerkannt).toBeCloseTo(stand1.kosten, 0);
    // Die naechste Saison: die Grundlinie steht im Stand der Vorsaison (hier: dieselbe Spielwelt, Grundlinie eine Saison alt), die Gehaelter sind um ein Fuenftel gesunken.
    const g = stand1.grundlinie!;
    const s2 = {
      ...s1,
      seasonState: { ...s1.seasonState, geldRestStand: { ...stand1, seasonId: "season-0", grundlinie: { saison: g.saison - 1, kosten: g.kosten } } },
      rosters: s1.rosters.map((r) => ({ ...r, salary: (r.salary ?? 0) * 0.8 })),
    };
    const stand2 = berechneGeldRestStand(s2)!;
    expect(stand2.grundlinie).toEqual({ saison: g.saison - 1, kosten: g.kosten });
    // Gesunkene Gehaelter druecken die Einnahmen nur zu drei Vierteln.
    expect(stand2.kosten).toBeLessThan(stand1.kosten);
    expect(stand2.kostenAnerkannt).toBeCloseTo(0.75 * stand2.kosten + 0.25 * g.kosten * 1.015, 0);
  });

  it("das Ausland bleibt gleich: LIGAGELD.summeJeKlub ist unveraendert", () => {
    expect(LIGAGELD.summeJeKlub).toBe(36);
  });
});
