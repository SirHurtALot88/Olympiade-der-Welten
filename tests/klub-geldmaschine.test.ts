import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { buildKontoauszuege } from "@/lib/finance/kontoauszug";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { registriereKlauselVertraege } from "@/lib/finance/klauseln-buchung";
import { merkeKlubZahlung } from "@/lib/finance/klub-zahlungen";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { pruefeVorschlag, schlageVor } from "@/lib/klub/klub-gespraech";
import { gedaempftesGeld, KLUB_HANDEL_ZAHLEN, postenWert } from "@/lib/klub/klub-handel-bewertung";
import { klubHandelVon } from "@/lib/klub/klub-handel-lesen";
import { rueckkaufBasis } from "@/lib/market/rueckkauf";
import { hoechstensKaufpreis, vertragslosGrenze } from "@/lib/market/schnaeppchen-weiterverkauf";

const ENVS = ["OLY_KLUB_GEDAECHTNIS", "OLY_KLUB_GESPRAECH"];
const gemerkt = new Map<string, string | undefined>();
beforeEach(() => ENVS.forEach((e) => {
  gemerkt.set(e, process.env[e]);
  delete process.env[e];
}));
afterEach(() => ENVS.forEach((e) => {
  if (gemerkt.get(e) === undefined) delete process.env[e];
  else process.env[e] = gemerkt.get(e);
}));

const marke = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };

function spielstand(extra: Record<string, unknown> = {}): GameState {
  const ids = ["H-T", "C-K", "T-G"];
  return {
    season: { id: "season-1", currentMatchday: 3, matchdayIds: [] },
    matchdayState: { matchdayId: "md3" },
    scenarioMeta: { gameMode: "battle" },
    players: [{ id: "p1", name: "Eins", marketValue: 40 }],
    rosters: [{ id: "r1", teamId: "T-G", playerId: "p1", salary: 2, contractLength: 3 }],
    teams: ids.map((teamId) => ({ teamId, name: teamId, cash: 60, humanControlled: teamId === "T-G" })),
    teamIdentities: [],
    transferHistory: [],
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      klubGedaechtnis: marke,
      klubGespraech: marke,
      // Ein Vorkaufsrecht zählt nur für Klubs, die den Spieler wollen.
      transferWishlist: ["H-T", "C-K"].map((teamId) => ({ teamId, playerId: "p1", ki: { stufe: 2 } })),
      teamGeneralManagers: Object.fromEntries(ids.map((teamId, i) => [teamId, { teamId, gmId: `gm-bargain-hunter-0${i + 1}`, assignedSeasonId: "season-1", influencePct: 30, source: "auto_generated" }])),
      ...extra,
    },
  } as unknown as GameState;
}

const kasse = (gs: GameState, id: string) => gs.teams.find((t) => t.teamId === id)!.cash;

describe("Geldbremse im Klubgespräch", () => {
  const x = KLUB_HANDEL_ZAHLEN.geldBremseWeite;

  it("ein kleines Geschäft zählt fast voll, Aufteilen bringt nichts, nach X Geld halb", () => {
    expect(gedaempftesGeld(1, 0)).toBeGreaterThan(0.85);
    const erst = gedaempftesGeld(20, 0);
    expect(erst + gedaempftesGeld(30, erst)).toBeCloseTo(gedaempftesGeld(50, 0));
    expect(gedaempftesGeld(0.01, x)).toBeCloseTo(0.005, 4);
    expect(gedaempftesGeld(1000, 0)).toBeLessThan(10 * x);
  });

  it("Verkauf gegen Geld schreibt die Saisonsumme fort und steht in Auszug und Topf-Journal", () => {
    const gs = spielstand({ gespraechsGeld: undefined });
    const vorschlag = { gebe: [{ art: "vorkaufsrecht" as const, playerId: "p1" }], bekomme: [{ art: "geld" as const, betrag: 0.5 }] };
    const r = schlageVor(gs, "T-G", "H-T", vorschlag, true);
    if (!r.ok) throw new Error(r.grund);
    expect(r.antwort?.stufe).toBe("einverstanden");
    expect(klubHandelVon(r.gameState).gespraechsGeld).toEqual({ "1:T-G": 0.5 });
    expect(r.gameState.seasonState.klubZahlungen).toMatchObject([{ vonTeamId: "H-T", anTeamId: "T-G", betrag: 0.5, art: "gespraech" }]);
    expect(kasse(r.gameState, "T-G")).toBe(60.5);
  });

  it("nach viel Gesprächsgeld gibt es für dieselbe Ware kaum noch etwas, mit passendem Satz", () => {
    const voll = spielstand({ klubHandel: { abmachungen: [], gefallen: [], anrufe: [], gespraeche: {}, berichte: [], wortbruch: [], verlauf: [], gespraechsGeld: { "1:T-G": 4 * x } } });
    const r = schlageVor(voll, "T-G", "H-T", { gebe: [{ art: "vorkaufsrecht", playerId: "p1" }], bekomme: [{ art: "geld", betrag: 0.5 }] });
    if (!r.ok) throw new Error(r.grund);
    expect(r.antwort?.stufe).not.toBe("einverstanden");
    expect(r.antwort?.fehlt).toContain("Gesprächen");
  });

  it("jedes Vorkaufsrecht bei einem anderen Klub halbiert den Wert", () => {
    const wert = (gs: GameState) => postenWert(gs, "T-G", "H-T", { art: "vorkaufsrecht", playerId: "p1" }, "gebe").nutzen;
    const gs = spielstand();
    const r = schlageVor(gs, "T-G", "C-K", { gebe: [{ art: "vorkaufsrecht", playerId: "p1" }], bekomme: [{ art: "geld", betrag: 0.5 }] }, true);
    if (!r.ok) throw new Error(r.grund);
    expect(wert(r.gameState)).toBeCloseTo(wert(gs) / 2);
  });

  it("„Nicht bieten“ bleibt auch in einem Vorschlag bei höchstens zwei", () => {
    const gs = spielstand();
    const fremd = ["a", "b", "c"].map((id) => ({ id, name: id, marketValue: 5 }));
    const mit = {
      ...gs,
      players: [...gs.players, ...fremd],
      rosters: [...gs.rosters, ...fremd.map((p) => ({ id: `r-${p.id}`, teamId: "C-K", playerId: p.id }))],
      seasonState: { ...gs.seasonState, transferWishlist: fremd.map((p) => ({ teamId: "H-T", playerId: p.id, ki: { stufe: 3 } })) },
    } as unknown as GameState;
    const gebe = fremd.map((p) => ({ art: "nicht_bieten" as const, playerId: p.id }));
    expect(pruefeVorschlag(mit, "T-G", "H-T", { gebe, bekomme: [{ art: "geld", betrag: 0.5 }] })).toMatch(/Mehr als zwei/);
  });
});

describe("Klubzahlungen im Auszug und im Vorstands-Topf", () => {
  it("Zahler und Empfänger je eine Zeile, die Kasse geht auf; der Leih-Kauf zählt nur beim Empfänger", () => {
    let gs = createFreshSeasonOneGameState();
    const [a, b] = [gs.teams[0]!.teamId, gs.teams[1]!.teamId];
    const vorA = berechneVorstandBudgetStand(gs, a).herleitung.verkaufserloese;
    gs = merkeKlubZahlung(gs, { vonTeamId: b, anTeamId: a, betrag: 3, art: "gespraech" });
    gs = merkeKlubZahlung(gs, { vonTeamId: b, anTeamId: a, betrag: 1, art: "leihe_gehaltsausgleich", playerId: "x" });
    const auszuege = buildKontoauszuege(gs);
    expect(auszuege.get(a)!.zeilen.filter((z) => z.quelle === "klubZahlungen").map((z) => [z.art, z.betrag])).toEqual([["klubgespraech_geld", 3], ["leihe_geld", 1]]);
    expect(auszuege.get(b)!.zeilen.filter((z) => z.quelle === "klubZahlungen").map((z) => z.betrag)).toEqual([-3, -1]);
    // Gehaltsausgleich ist Gehalt: nur die 3 C zählen als Erlös.
    expect(berechneVorstandBudgetStand(gs, a).herleitung.verkaufserloese - vorA).toBeCloseTo(3);
    const kauf = merkeKlubZahlung(gs, { vonTeamId: b, anTeamId: a, betrag: 9, art: "leihe_kaufoption", playerId: "x" });
    expect(buildKontoauszuege(kauf).get(b)!.zeilen.filter((z) => z.quelle === "klubZahlungen")).toHaveLength(2);
  });
});

describe("Rückkaufpreis und frische Vertragslose", () => {
  it("die Basis zählt alle vereinbarten Boni mit, Anzeige und Vertrag gleich", () => {
    const klauseln = { einsatzBonus: { einsaetze: 10, betrag: 3 }, spieltagBonus: { spieltage: 4, betrag: 0.5 }, rueckkauf: { faktor: 1.5, sommer: 2 as const } };
    expect(rueckkaufBasis(10, klauseln)).toBe(15);
    const gs = registriereKlauselVertraege(spielstand(), { id: "a1", playerId: "p1", kaeuferTeamId: "T-G", verkaeuferTeamId: "H-T", klauseln }, 10);
    expect(gs.seasonState.klauselVertraege!.find((v) => v.art === "rueckkauf")).toMatchObject({ basis: 15, betrag: 22.5 });
  });

  it("vertragslos geholt und frisch: höchstens Marktwert; der Schnäppchen-Deckel bleibt davon unberührt", () => {
    const kauf = { id: "h1", playerId: "p1", seasonId: "season-1", transferType: "buy", fromTeamId: null, toTeamId: "T-G", fee: 0, handgeld: 5, marketValue: 40, happenedAt: "2026" };
    const gs = { ...spielstand(), transferHistory: [kauf] } as unknown as GameState;
    expect(vertragslosGrenze(gs, { teamId: "T-G", playerId: "p1" })).toBe(40);
    expect(hoechstensKaufpreis(gs, "T-G", "p1", 90)).toBe(90);
    expect(vertragslosGrenze({ ...gs, transferHistory: [{ ...kauf, fee: 12 }] } as unknown as GameState, { teamId: "T-G", playerId: "p1" })).toBeNull();
  });
});
