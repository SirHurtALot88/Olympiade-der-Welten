/**
 * SPONSOREN MIT STERNEN (07.12., docs/design/sponsoren-sterne-bau-07-12.md): Rechenschicht, Stempel (Rueckweg, Saisonwechsel, Notbremse),
 * Angebote und KI-Wahl, gezeigt = gebucht.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import {
  gueltigerSponsorStempel,
  sponsorLeistungAktiv,
  sponsorRegelFuer,
  sponsorRegelFuerNeueSaison,
  sponsorSterneAktiv,
  sponsorTopfAktiv,
  sponsorVersionFuerNeueSaison,
  spiegleSponsorNotbremse,
  stempleSponsorRegelBeimAnlegen,
  stempleSponsorRegelNachLaden,
} from "@/lib/resolve/sponsor-regel";
import { chooseSponsorOffer, chooseSponsorOfferForAiTeams, ensureSeasonSponsorOffers, getTeamSponsorContract, getTeamSponsorOffers } from "@/lib/sponsor/sponsor-offer-service";
import { previewSponsorSettlement, sponsorBasisJahr } from "@/lib/sponsor/sponsor-settlement-service";
import { SPONSOR_MARKEN_STERNE } from "@/lib/sponsors/sponsor-marken-sterne";
import {
  SPONSOR_STERNE,
  angebotsSterne,
  losSterne,
  artenFuer,
  kiLaufzeitSterne,
  kiVertragsartSterne,
  rangVerteilung,
  rufSaison1,
  rufStufen,
  sterneAuszahlung,
  sterneErwartung,
  sterneGarantie,
  sterneKonditionen,
  sterneMaximum,
  zielBonus,
  zielErfuellung,
} from "@/lib/sponsors/sponsor-sterne-modell";
import { sponsorLosSaat } from "@/lib/resolve/sponsor-los";
import { farbenMitHausfarbe, kiSterneWahl } from "@/lib/sponsors/sponsor-sterne-angebote";
import { berechneTopf, type TopfEingabe } from "@/lib/sponsors/sponsor-topf-modell";
import { sterneVariabel, topfGrundJahr, topfSaisonendeZeilen, topfStandFuer } from "@/lib/sponsors/sponsor-topf-buchung";
import { sichereSponsorTopf, stempleVorlaeufig } from "@/lib/sponsors/sponsor-topf-stichtag";
import { topfPlanungSponsor } from "@/lib/sponsors/sponsor-topf-planung";
import { baueSterneUebersicht } from "@/lib/sponsors/sponsor-sterne-uebersicht";
import { uebertragFuerSaisonwechsel } from "@/lib/sponsors/sponsor-topf-uebertrag";

vi.setConfig({ testTimeout: 240_000 });

afterEach(() => {
  delete process.env.OLY_SPONSOR_REGEL;
  delete process.env.OLY_SPONSOR_STERNE;
});

function battleSpiel(): GameState {
  const gs = structuredClone(createSingleplayerGameState());
  gs.scenarioMeta = { ...(gs.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  gs.seasonState.leagueByTeamId = Object.fromEntries(gs.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
  return gs;
}

const ALLE_KI = (gs: GameState) => Object.fromEntries(gs.teams.map((t) => [t.teamId, { controlMode: "ai" }])) as never;

/** Neues Battle-Spiel unter "sterne": Stempel, Ruf und Vorab-Zusage, Angebote, KI-Vertraege fuer alle 32 Teams. */
function sterneSpiel(): GameState {
  let gs = stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(battleSpiel())));
  gs = stempleVorlaeufig(ensureSeasonSponsorOffers(gs));
  return stempleVorlaeufig(chooseSponsorOfferForAiTeams(gs, ALLE_KI(gs)));
}

const summe = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("Sterne: Rechenschicht (Konzept Abschnitt 4)", () => {
  it("trifft die Konzept-Tabelle bei Erwartungsrang 8 (G 66,9): Fest 65,6, Leistung 66,9, Praemie 68,3, Garantie 56,9", () => {
    const k = sterneKonditionen(66.9, 8);
    expect(k.zielrang).toBe(8);
    expect(sterneAuszahlung(k, "fest", 1)).toBe(65.6);
    expect(sterneAuszahlung(k, "fest", 16)).toBe(65.6);
    expect(sterneErwartung(k, "leistung")).toBeCloseTo(66.9, 0);
    expect(sterneErwartung(k, "praemie")).toBeCloseTo(68.3, 0);
    expect(sterneGarantie(k, "praemie")).toBe(56.9);
    // gedeckeltes Risiko, grosse Chance: Praemie nie unter der Garantie, Leistung hoechstens 4 Plaetze
    expect(sterneMaximum(k, "praemie") - sterneGarantie(k, "praemie")).toBeGreaterThan(30);
    expect(sterneAuszahlung(k, "leistung", 1)).toBe(sterneAuszahlung(k, "leistung", 4));
    expect(sterneAuszahlung(k, "leistung", 12)).toBe(sterneAuszahlung(k, "leistung", 16));
  });

  it("Favorit (Erwartungsrang 2) hat Zielrang 4 und damit wieder Platz nach oben; Marken liegen bei ~55 / 11 %, auf 0,5 C", () => {
    const k = sterneKonditionen(77.7, 2);
    expect(k.zielrang).toBe(4);
    expect(k.garantie).toBe(66);
    for (const m of k.marken) expect(Math.round(m.betrag * 2)).toBe(m.betrag * 2);
    expect(k.marken[0]!.quote).toBeGreaterThan(0.45);
    expect(sterneAuszahlung(k, "praemie", 1)).toBeGreaterThan(sterneAuszahlung(k, "fest", 1) + 25);
  });

  it("Wagniszuschlag: Erwartung Fest 0,98, Leistung 1,00, Praemie ~1,02 von G (jeder Erwartungsrang)", () => {
    for (const e of [1, 4, 8, 12, 16]) {
      const k = sterneKonditionen(60, e);
      expect(sterneErwartung(k, "fest") / 60).toBeCloseTo(0.98, 2);
      expect(Math.abs(sterneErwartung(k, "leistung") / 60 - 1)).toBeLessThan(0.006);
      expect(Math.abs(sterneErwartung(k, "praemie") / 60 - 1.02)).toBeLessThan(0.03);
    }
  });

  it("Rangverteilung ist eine Verteilung (Summe 1) und faellt zur Mitte zurueck", () => {
    const p = rangVerteilung(2);
    expect(summe(p)).toBeCloseTo(1, 6);
    const mittel = summe(p.map((x, i) => x * (i + 1)));
    expect(mittel).toBeGreaterThan(2.5);
    expect(mittel).toBeLessThan(5);
  });

  it("Ziel ist reiner Bonus: Verfehlen kostet nichts", () => {
    expect(zielBonus(10, 0)).toBe(0);
    expect(zielBonus(10, 0.61)).toBe(6.1);
    expect(zielBonus(10, 2)).toBe(10);
    expect(zielErfuellung(63, 52, 70)).toBeCloseTo(11 / 18, 6);
    // Platz: kleiner ist besser (Null-Wert hinter dem Ziel)
    expect(zielErfuellung(3, 8, 3)).toBe(1);
    expect(zielErfuellung(8, 8, 3)).toBe(0);
  });
});

describe("Sterne: Marken, Ruf, Angebotsstufen", () => {
  it("200 Marken fest: 50/50/50/30/20 Sterne, je Farbe 50, jede Farbe in jeder Sternstufe", () => {
    const m = Object.values(SPONSOR_MARKEN_STERNE);
    expect(m.length).toBe(200);
    const zahl = (f: (x: (typeof m)[number]) => boolean) => m.filter(f).length;
    expect([1, 2, 3, 4, 5].map((s) => zahl((x) => x.sterne === s))).toEqual([50, 50, 50, 30, 20]);
    for (const f of ["pow", "spe", "men", "soc"] as const) {
      expect(zahl((x) => x.hausfarbe === f)).toBe(50);
      for (const s of [1, 2, 3, 4, 5]) expect(zahl((x) => x.hausfarbe === f && x.sterne === s)).toBeGreaterThan(0);
    }
  });

  it("Ruf Saison 1: Black Panthers (Beliebtheit 8,5, Ambition 8,0) -> 84; Stufen je 16 Teams 2/3/6/3/2", () => {
    expect(rufSaison1({ beliebtheit: 8.5, ambition: 8 }).wert).toBe(84);
    const teams = Array.from({ length: 16 }, (_, i) => ({ teamId: `T${String(i).padStart(2, "0")}`, liga: 1, wert: 100 - i }));
    const st = rufStufen(teams);
    const anzahl = [5, 4, 3, 2, 1].map((s) => Object.values(st).filter((x) => x.stufe === s).length);
    expect(anzahl).toEqual([2, 3, 6, 3, 2]);
    expect(st.T00!.stufe).toBe(5);
    expect(st.T15!.stufe).toBe(1);
  });

  it("Angebote sicher / eigen / oben und Vertragsarten je Stern (nicht jede Art bei jeder Marke)", () => {
    expect(angebotsSterne(3)).toEqual({ sicher: 2, eigen: 3, oben: 4 });
    expect(angebotsSterne(1)).toEqual({ sicher: 1, eigen: 1, oben: 2 });
    expect(angebotsSterne(5)).toEqual({ sicher: 4, eigen: 5, oben: 5 });
    expect(artenFuer(1, "treue")).toEqual(["fest"]);
    expect(artenFuer(3, "soliditaet")).toEqual(["fest", "leistung"]);
    expect(artenFuer(3, "werbewert")).toEqual(["leistung", "praemie"]);
    expect(artenFuer(5, "erfolg")).not.toContain("fest");
  });

  it("KI: Art nach Risikobereitschaft, Laufzeit im Angebot, Hausfarbe ist erster Farb-Partner", () => {
    expect(kiVertragsartSterne(["fest", "leistung"], 0.2)).toBe("fest");
    expect(kiVertragsartSterne(["leistung", "praemie"], 0.9)).toBe("praemie");
    expect(kiVertragsartSterne(["leistung", "praemie"], 0.5)).toBe("leistung");
    expect(kiLaufzeitSterne(2, [2, 3])).toBe(2);
    expect(kiLaufzeitSterne(9, [1, 2, 3])).toBe(3);
    expect(farbenMitHausfarbe("soc", ["men", "soc"], ["pow", "spe"])).toEqual(["soc", "men"]);
    expect(farbenMitHausfarbe("soc", undefined, ["soc", "pow"])).toEqual(["soc", "pow"]);
  });
});

describe("Sterne: der Liga-Topf bleibt gleich", () => {
  const eingabe = (extra: Partial<TopfEingabe["teams"][number]>[] = []): TopfEingabe => ({
    teams: Array.from({ length: 16 }, (_, i) => ({
      teamId: `T${i}`,
      liga: 1 as const,
      erwartungsrang: i + 1,
      beliebtheit: 5 + (i % 3),
      passungRoh: 1,
      treue: 0,
      kosten: 60,
      planEinnahmen: 10,
      kaderwert: 200,
      ...(extra[i] ?? {}),
    })),
    faktor: 1,
    saison1: false,
    kaderErsatz: 1,
    betriebsteilVorjahr: 800,
    uebertrag: 0,
  });

  it("ohne Sterne-Felder bit-gleich wie bisher", () => {
    const a = berechneTopf(eingabe());
    const b = berechneTopf(eingabe(Array.from({ length: 16 }, () => ({ wagnis: undefined, zielReserve: undefined }))));
    expect(b).toEqual(a);
  });

  it("Sternfaktor und Wagnis verteilen nur um: Summe der Erwartungen = Liga-Topf minus Ziel-Reserve", () => {
    const sterne = Array.from({ length: 16 }, (_, i) => ({
      passungRoh: 1 + SPONSOR_STERNE.stufen[((i % 5) + 1) as 1].faktor,
      wagnis: [0.98, 1, 1.02][i % 3]!,
      zielReserve: 3,
    }));
    const ohne = berechneTopf({ ...eingabe(), ohneMarkt: true });
    const mit = berechneTopf({ ...eingabe(sterne), ohneMarkt: true });
    const erwartung = summe(Object.values(mit.teams).map((t, i) => t.grundbetrag * sterne[i]!.wagnis));
    expect(erwartung).toBeCloseTo(summe(Object.values(ohne.teams).map((t) => t.grundbetrag)) - 48, 0);
    expect(mit.zielReserve).toBe(48);
  });
});

describe("Sterne: Stempel und Rueckweg", () => {
  it("neues Battle-Spiel bekommt \"sterne\" ab Saison 1; der Topf gilt weiter (sponsorTopfAktiv)", () => {
    const gs = stempleSponsorRegelBeimAnlegen(battleSpiel());
    expect(sponsorRegelFuer(gs)).toBe("sterne");
    expect(sponsorSterneAktiv(gs)).toBe(true);
    expect(sponsorTopfAktiv(gs)).toBe(true);
    expect(sponsorLeistungAktiv(gs)).toBe(true);
  });

  it("Rueckweg OLY_SPONSOR_STERNE=alt/topf/aus-sofort: neue Saisons \"topf\"; OLY_SPONSOR_REGEL=aus: \"alt\"", () => {
    for (const w of ["alt", "topf", "aus", "aus-sofort"]) {
      process.env.OLY_SPONSOR_STERNE = w;
      expect(sponsorVersionFuerNeueSaison()).toBe("topf");
    }
    delete process.env.OLY_SPONSOR_STERNE;
    expect(sponsorVersionFuerNeueSaison()).toBe("sterne");
    process.env.OLY_SPONSOR_REGEL = "aus";
    expect(sponsorVersionFuerNeueSaison()).toBe("alt");
  });

  it("laufender Spielstand: die laufende Topf-Saison bleibt \"topf\", erst der Saisonwechsel bringt \"sterne\"", () => {
    process.env.OLY_SPONSOR_STERNE = "alt";
    const topf = stempleSponsorRegelBeimAnlegen(battleSpiel());
    delete process.env.OLY_SPONSOR_STERNE;
    expect(sponsorRegelFuer(topf)).toBe("topf");
    // Laden aendert nichts an einer gestempelten Saison
    expect(stempleSponsorRegelNachLaden(topf)).toBe(topf);
    expect(sponsorRegelFuer(stempleSponsorRegelNachLaden(topf))).toBe("topf");
    // Saisonwechsel: der Stempel der neuen Saison ist "sterne", Bezug (Betriebsteil, Liga-Wert) laeuft weiter
    const neu = sponsorRegelFuerNeueSaison("season-2", gueltigerSponsorStempel(topf));
    expect(neu.version).toBe("sterne");
    expect(neu.ohneBremse).toBeUndefined();
  });

  it("Notbremse OLY_SPONSOR_STERNE=aus-sofort: nur noch die Garantie zahlt", () => {
    const gs = stempleSponsorRegelBeimAnlegen(battleSpiel());
    process.env.OLY_SPONSOR_STERNE = "aus-sofort";
    const nb = spiegleSponsorNotbremse(gs);
    expect(gueltigerSponsorStempel(nb)?.notbremse).toBe(true);
    expect(sponsorSterneAktiv(nb)).toBe(true);
    expect(sponsorLeistungAktiv(nb)).toBe(false);
  });
});

describe("Sterne: Angebote, KI und gezeigt = gebucht", () => {
  const gs = sterneSpiel();
  const ids = gs.teams.map((t) => t.teamId);

  it("ohne Auslosung (Stempel `sponsorLos` alt): sicher / eigene Stufe / oben wie bisher", () => {
    process.env.OLY_SPONSOR_LOS = "alt";
    const alt = sterneSpiel();
    delete process.env.OLY_SPONSOR_LOS;
    const ruf = gueltigerSponsorStempel(alt)!.ruf!;
    for (const id of ids) {
      const s = angebotsSterne(ruf[id]!.stufe);
      const o = getTeamSponsorOffers(alt, id);
      expect(o.map((x) => x.sponsorSterne!.sterne)).toEqual([s.sicher, s.eigen, s.oben]);
      expect(o.some((x) => x.sponsorSterne!.los)).toBe(false);
    }
  });

  it("jedes Team hat drei ausgeloste Angebote (nach Sternen sortiert), Vertragsarten je Stern und einen Sterne-Vertrag; keine Marke zweimal je Team", () => {
    const ruf = gueltigerSponsorStempel(gs)!.ruf!;
    for (const id of ids) {
      const o = getTeamSponsorOffers(gs, id);
      expect(o.map((x) => x.sponsorSterne?.stufe)).toEqual(["sicher", "eigen", "oben"]);
      expect(o.map((x) => x.sponsorSterne!.sterne)).toEqual(losSterne(sponsorLosSaat(gs), gs.season.id, id, ruf[id]!.stufe));
      for (const x of o) {
        const p = x.sponsorSterne!;
        expect(p.los).toBe(true);
        expect(p.arten).toEqual(artenFuer(p.sterne, p.blick));
        if (p.sterne === 1) expect(p.arten).toEqual(["fest"]);
        if (p.sterne >= 4) expect(p.arten).not.toContain("fest");
      }
      expect(new Set(o.map((x) => x.sponsorParentBrandId)).size).toBe(3);
      const c = getTeamSponsorContract(gs, id)!;
      expect(c.sponsorTopf?.sterne).toBeTruthy();
      expect(c.sponsorTopf!.sterne!.arten).toContain(c.sponsorTopf!.vertragsart);
      expect(c.sponsorTopf!.farben[0]).toBe(c.sponsorTopf!.sterne!.hausfarbe);
      expect(c.sponsorTopf!.sterne!.laufzeiten).toContain(c.sponsorTopf!.laufzeit);
    }
  });

  it("Mensch und KI gleich: eine nicht angebotene Art wird abgelehnt, fehlende Felder fuellt die KI", () => {
    let g = structuredClone(gs);
    const id = ids[0]!;
    delete g.seasonState.sponsorContractsByTeamId![id];
    const o = getTeamSponsorOffers(g, id).find((x) => x.sponsorSterne!.sterne === 1 || !x.sponsorSterne!.arten.includes("praemie"))!;
    const falsch = chooseSponsorOffer({ gameState: g, teamId: id, offerId: o.offerId, topf: { vertragsart: "praemie", von: "mensch" } });
    expect(falsch.error).toBe("sponsor_vertragsart_nicht_im_angebot");
    const ok = chooseSponsorOffer({ gameState: g, teamId: id, offerId: o.offerId, topf: { von: "mensch" } });
    expect(ok.error).toBeUndefined();
    g = ok.gameState;
    const c = getTeamSponsorContract(g, id)!;
    expect(c.sponsorTopf!.kiFelder).toEqual(["vertragsart", "laufzeit", "farben"]);
    const ki = kiSterneWahl(gs, id, [o]);
    expect(c.sponsorTopf!.vertragsart).toBe(ki!.vertragsart);
  });

  it("Stichtag: Grundbetraege summieren je Liga zum Haupttopf; Garantie je Spieltag; Seite zeigt, was gebucht wird", () => {
    const g = sichereSponsorTopf(gs, "2026-12-07T00:00:00.000Z");
    const f = gueltigerSponsorStempel(g)!.eingefroren!;
    expect(f.zielReserve).toBeGreaterThan(0);
    const teams = Object.values(f.teams);
    // Summe der Erwartungen (Wagnis x G) + Treue + Ziel-Reserve + Farb-Toepfe = Topf
    const erwartung = summe(teams.map((t) => t.grundbetrag * (t.sterne?.wagnis ?? 1)));
    expect(erwartung + f.treueSumme + f.zielReserve! + 4 * (f.farbTopf[0] + f.farbTopf[1])).toBeCloseTo(f.topf, 0);
    for (const id of ids.slice(0, 6)) {
      const t = f.teams[id]!;
      expect(t.sterne).toBeTruthy();
      // gebucht je Spieltag (Basis) = Garantie + Treue
      expect(topfGrundJahr(g, id)).toBeCloseTo(t.sterne!.garantie + t.treue, 1);
      expect(sponsorBasisJahr(g, id)).toBe(topfGrundJahr(g, id));
      // Vorstand und KI-Planung: nur die Garantie
      expect(topfPlanungSponsor(g, id)).toBeCloseTo(t.sterne!.garantie + t.treue, 1);
      const u = baueSterneUebersicht(g, id)!;
      expect(u.vertrag!.garantie).toBe(t.sterne!.garantie);
      expect(u.hochrechnung!.garantie).toBeCloseTo(t.sterne!.garantie + t.treue, 1);
      // Saisonende-Zeilen: Garantie, Rangteil, Farbe, Ziel; Rangteil = Auszahlung beim Rang - Garantie
      const zeilen = topfSaisonendeZeilen(g, getTeamSponsorContract(g, id)!);
      expect(zeilen.map((z) => z.key)).toEqual(["base", "rank", "farbe", "special"]);
      const v = sterneVariabel(g, id)!;
      expect(zeilen[1]!.cashDelta).toBe(v.variabel);
      expect(v.variabel).toBeGreaterThanOrEqual(0);
      expect(u.hochrechnung!.variabel).toBe(v.variabel);
      // Ziel: kein Abzug
      expect(zeilen[3]!.cashDelta).toBeGreaterThanOrEqual(0);
    }
    const preview = previewSponsorSettlement(g);
    expect(preview.rows.filter((r) => r.cashDelta < 0).length).toBe(0);
  });

  it("Notbremse nach dem Stichtag: Rangteil, Farbe und Ziel 0, die Garantie zahlt weiter", () => {
    const g = sichereSponsorTopf(gs, "2026-12-07T00:00:00.000Z");
    process.env.OLY_SPONSOR_STERNE = "aus-sofort";
    const nb = spiegleSponsorNotbremse(g);
    const id = ids[3]!;
    const zeilen = topfSaisonendeZeilen(nb, getTeamSponsorContract(nb, id)!);
    expect(zeilen[0]!.cashDelta).toBe(topfGrundJahr(g, id));
    expect(zeilen.slice(1).every((z) => z.cashDelta === 0)).toBe(true);
  });

  it("Uebertrag-Deckel 4 % unter Sterne", () => {
    const g = sichereSponsorTopf(gs, "2026-12-07T00:00:00.000Z");
    const f = gueltigerSponsorStempel(g)!.eingefroren!;
    expect(Math.abs(uebertragFuerSaisonwechsel(g))).toBeLessThanOrEqual(Math.round(0.04 * f.topf * 10) / 10 + 0.05);
    expect(topfStandFuer(g)?.eingefroren).toBe(true);
  });
});

describe("Sterne: Texte nach Geschlecht (Chris 07.12.: sein/ihr)", () => {
  it("m = sein, f = ihr, neutral = Name im Genitiv", async () => {
    const { besitzWort } = await import("@/lib/sponsors/sponsor-sterne-ziele");
    expect(besitzWort("m", "Rolf")).toBe("sein");
    expect(besitzWort("f", "Vex Nightclaw")).toBe("ihr");
    expect(besitzWort("n", "Vex Nightclaw")).toBe("Vex Nightclaws");
    expect(besitzWort("n", "Klaus")).toBe("Klaus’");
  });
});

describe("Sterne: Risikobereitschaft gleich der Kredit-Regel", () => {
  it("sponsorRisiko = kreditRisikoBereitschaft fuer alle Teams", async () => {
    const { kreditRisikoBereitschaft } = await import("@/lib/ai/ai-loan-decision-service");
    const { sponsorRisiko } = await import("@/lib/sponsors/sponsor-sterne-eingaben");
    const gs = battleSpiel();
    for (const t of gs.teams) expect(sponsorRisiko(gs, t.teamId)).toBeCloseTo(kreditRisikoBereitschaft(gs, t.teamId), 9);
  });
});

describe("Sterne: Verlaesslichkeit wandert in den Stempel der neuen Saison", () => {
  it("zugesagte Termine der Vorsaison -> Quote je Team", () => {
    const vorher = {
      ...sponsorRegelFuerNeueSaison("season-1"),
      termine: [
        { id: "a", seasonId: "season-1", teamId: "X", nachSpieltag: 3, status: "zugesagt" as const, spielerId: null, betrag: 1.5 },
        { id: "b", seasonId: "season-1", teamId: "X", nachSpieltag: 12, status: "abgesagt" as const, spielerId: null, betrag: 1.5 },
        { id: "c", seasonId: "season-1", teamId: "Y", nachSpieltag: 5, status: "truhe" as const, spielerId: null, betrag: 1.5 },
      ],
    };
    const neu = sponsorRegelFuerNeueSaison("season-2", vorher);
    expect(neu.version).toBe("sterne");
    expect(neu.verlaesslichkeit).toEqual({ X: 50, Y: 100 });
  });
});

describe("Liga-Faktor fuer alle Einnahmen (Chris 07.12., nur neue Spiele)", () => {
  it("neues Spiel: kein Kader-Ersatz, Faktor 'alle' mit Elastizitaet; laufender Spielstand bleibt; Rueckweg OLY_LIGA_FAKTOR=alt", async () => {
    const { einnahmenFaktorAktiv, einnahmenFaktorFuer, LIGA_FAKTOR_ELASTIZITAET } = await import("@/lib/resolve/sponsor-regel");
    const gs = stempleSponsorRegelBeimAnlegen(battleSpiel());
    const s = gueltigerSponsorStempel(gs)!;
    expect(s.kaderErsatz).toBe(0);
    expect(s.einnahmenFaktor).toBe("alle");
    expect(einnahmenFaktorAktiv(gs)).toBe(true);
    const mit = (f: number) => ({ ...gs, seasonState: { ...gs.seasonState, seasonEconomyFactors: [{ factor: f }] } }) as unknown as GameState;
    expect(einnahmenFaktorFuer(mit(0.8))).toBeCloseTo(0.8, 6);
    // Stempel weltBoerse (20.12., Chris): Zuschauer 0,5, Marketing nach unten 2,0 und nach oben 1,0, Sponsor 1:1; mit Rueckweg OLY_WELT_BOERSE=alt die alten Elastizitaeten.
    expect(einnahmenFaktorFuer(mit(0.8), "marketing")).toBeCloseTo(0.6, 6);
    expect(einnahmenFaktorFuer(mit(0.8), "arena")).toBeCloseTo(0.9, 6);
    expect(einnahmenFaktorFuer(mit(1.2), "marketing")).toBeCloseTo(1.2, 6);
    expect(einnahmenFaktorFuer(mit(1.2), "arena")).toBeCloseTo(1.1, 6);
    expect(einnahmenFaktorFuer(mit(1.2))).toBeCloseTo(1.2, 6);
    process.env.OLY_WELT_BOERSE = "alt";
    expect(einnahmenFaktorFuer(mit(0.8), "marketing")).toBeCloseTo(1 - 0.2 * LIGA_FAKTOR_ELASTIZITAET.marketing, 6);
    expect(einnahmenFaktorFuer(mit(0.8), "arena")).toBeCloseTo(1 - 0.2 * LIGA_FAKTOR_ELASTIZITAET.arena, 6);
    delete process.env.OLY_WELT_BOERSE;
    // Saisonwechsel traegt die Regel weiter, ein alter Stempel ohne sie bekommt sie nie
    expect(sponsorRegelFuerNeueSaison("season-2", s).einnahmenFaktor).toBe("alle");
    expect(sponsorRegelFuerNeueSaison("season-2", { ...s, einnahmenFaktor: undefined, kaderErsatz: 1 }).einnahmenFaktor).toBeUndefined();
    expect(sponsorRegelFuerNeueSaison("season-2", { ...s, einnahmenFaktor: undefined, kaderErsatz: 1 }).kaderErsatz).toBe(1);
    process.env.OLY_LIGA_FAKTOR = "alt";
    expect(sponsorRegelFuerNeueSaison("season-2", s).einnahmenFaktor).toBeUndefined();
    expect(gueltigerSponsorStempel(stempleSponsorRegelBeimAnlegen(battleSpiel()))!.kaderErsatz).toBe(1);
    delete process.env.OLY_LIGA_FAKTOR;
  });
});
