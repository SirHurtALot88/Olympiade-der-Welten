/**
 * KI-ANGEBOTE (V3, Stempel `kiAngebote`, Doku `docs/regeln/ki-angebote.md`): aus den Geboten der KI-Teams werden echte Angebote im Angebots-Vorgang;
 * der KI-Kaeufer antwortet auf eine Gegenforderung bis zu seiner Zahlungsbereitschaft; ohne den Stempel bleibt alles wie in V1.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const dienst = vi.hoisted(() => ({
  ausgebbar: Infinity as number,
  preis: { ok: true, richtpreis: 10, marktwert: 10, richtpreisNormal: 10, sicht: null } as Record<string, unknown>,
}));

vi.mock("@/lib/finance/vorstand-budgetfreigabe", () => ({
  kaufRahmen: () => ({ gedeckelt: false, pflichtKader: 0, abloeseFrei: Infinity, gehaltFrei: Infinity, grenzeFuer: () => ({ fee: Infinity, salary: Infinity }) }),
}));
vi.mock("@/lib/market/angebot-preis", () => ({
  verkaeuferPreis: () => dienst.preis,
}));
vi.mock("@/lib/market/transfermarkt-local-service", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  resolveTransferBuyAffordabilityCash: () => dienst.ausgebbar,
}));

import { legeKiAngeboteAn } from "@/lib/market/ki-angebote";
import { verwalteAngebote } from "@/lib/market/angebot-vorgang";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const stempel = () => ({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] });

type Gebot = Record<string, unknown>;

function gebot(extra: Gebot = {}): Gebot {
  return { teamId: "K1", playerId: "p1", besitzerTeamId: "V1", betrag: 11, richtpreis: 10, marktwert: 10, zahlungsbereitschaft: 12, wissensgrad: 1, zweitesGebot: null, mitbieter: 0, stufe: 5, disziplinId: null, stand: null, ...extra };
}

function spielstand(opt: { ki?: boolean; gebote?: Gebot[]; gebotTag?: string; angebote?: unknown[]; kader?: number } = {}) {
  const aktuell = 10;
  const team = (teamId: string, cash: number, mensch = false) => ({ teamId, name: `Team ${teamId}`, cash, humanControlled: mensch });
  const rosters = [
    { id: "r-p1", playerId: "p1", teamId: "V1", contractLength: 3 },
    { id: "r-p2", playerId: "p2", teamId: "V1", contractLength: 2 },
    { id: "r-p3", playerId: "p3", teamId: "M1", contractLength: 3 },
    ...Array.from({ length: (opt.kader ?? 1) - 1 }, (_, i) => ({ id: `r-x${i}`, playerId: `x${i}`, teamId: "K1", contractLength: 2 })),
  ];
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: aktuell, matchdayIds: MD },
    matchdayState: { matchdayId: MD[aktuell - 1], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: Array.from({ length: aktuell - 1 }, (_, i) => ({ seasonId: "season-2", matchdayId: MD[i] })),
      verhandlungRegel: stempel(),
      transferMitte: stempel(),
      transferWechsel: stempel(),
      transferImmer: stempel(),
      angebotVorgang: stempel(),
      ...(opt.ki === false ? {} : { kiAngebote: { ...stempel(), ursprung: "neu" } }),
      kaufVormerkungen: [],
      angebote: opt.angebote ?? [],
      kiGebote: { seasonId: "season-2", matchdayId: opt.gebotTag ?? MD[aktuell - 1], gebote: opt.gebote ?? [gebot()], verloren: 0 },
    },
    rosters,
    teams: [team("M1", 100, true), team("K1", 100), team("K2", 100), team("V1", 50)],
    players: ["p1", "p2", "p3", ...Array.from({ length: 20 }, (_, i) => `x${i}`)].map((id) => ({ id, name: id, marketValue: 10 })),
    transferHistory: [],
    logs: [],
  } as never;
}

const liste = (gs: unknown) =>
  (gs as { seasonState: { angebote: Array<{ id: string; status: string; anbieterart: string; kaeuferTeamId: string; playerId: string; betrag: number; kiGrenze?: number | null; grund?: string }> } }).seasonState.angebote;

afterEach(() => {
  dienst.ausgebbar = Infinity;
  dienst.preis = { ok: true, richtpreis: 10, marktwert: 10, richtpreisNormal: 10, sicht: null };
});

describe("KI legt aus ihren Geboten Angebote an", () => {
  it("ein Gebot wird ein Angebot der Art ki, mit Zahlungsbereitschaft als Grenze und reserviertem Betrag", () => {
    const { gameState, bericht } = legeKiAngeboteAn(spielstand());
    expect(bericht.angelegt).toBe(1);
    expect(liste(gameState)).toHaveLength(1);
    expect(liste(gameState)[0]).toMatchObject({ anbieterart: "ki", kaeuferTeamId: "K1", playerId: "p1", betrag: 11, status: "offen", kiGrenze: 12 });
  });

  it("ohne Stempel (alt) passiert nichts", () => {
    const gs = spielstand({ ki: false });
    const { gameState, bericht } = legeKiAngeboteAn(gs);
    expect(gameState).toBe(gs);
    expect(bericht.angelegt).toBe(0);
  });

  it("alte Gebote (anderer Spieltag) werden nicht mehr gebucht", () => {
    const { bericht } = legeKiAngeboteAn(spielstand({ gebotTag: MD[3] }));
    expect(bericht.angelegt).toBe(0);
  });

  it("nie ueber die Liquiditaetsreserve: reicht das Ausgebbare nicht, bleibt das Gebot liegen", () => {
    dienst.ausgebbar = 8;
    const { bericht } = legeKiAngeboteAn(spielstand());
    expect(bericht.angelegt).toBe(0);
    expect(bericht.uebersprungen).toEqual({ kasse: 1 });
  });

  it("ein Team mit vollem Kader bietet nicht; was nicht zu haben ist, wird nicht angeboten", () => {
    const voll = legeKiAngeboteAn(spielstand({ kader: 30 }));
    expect(voll.bericht.uebersprungen).toEqual({ kader_voll: 1 });
    const gesperrt = legeKiAngeboteAn(spielstand({ gebote: [gebot({ verfuegbarkeit: "nicht-zu-haben" })] }));
    expect(gesperrt.bericht.uebersprungen).toEqual({ nicht_zu_haben: 1 });
  });

  it("Gebote eines Menschenteams werden nie zu einem Angebot; zwei Gebote desselben Teams: nie mehr als drei offene", () => {
    const mensch = legeKiAngeboteAn(spielstand({ gebote: [gebot({ teamId: "M1", playerId: "p1" })] }));
    expect(mensch.bericht.angelegt).toBe(0);
    const viele = legeKiAngeboteAn(
      spielstand({ gebote: [gebot({ playerId: "p1" }), gebot({ playerId: "p2" }), gebot({ playerId: "p3", besitzerTeamId: "M1" }), gebot({ playerId: "p1" })] }),
    );
    expect(viele.bericht.angelegt).toBe(3);
    expect(viele.bericht.uebersprungen).toEqual({ schon_angeboten: 1 });
  });

  it("zweimal im selben Abschluss: das zweite Mal legt nichts doppelt an", () => {
    const eins = legeKiAngeboteAn(spielstand());
    const zwei = legeKiAngeboteAn(eins.gameState);
    expect(zwei.bericht.angelegt).toBe(0);
    expect(liste(zwei.gameState)).toHaveLength(1);
  });
});

describe("Verkaeufer-KI antwortet, KI-Kaeufer antwortet auf die Gegenforderung", () => {
  it("Gebot ab dem Richtpreis: der Verkaeufer nimmt an", () => {
    const eins = legeKiAngeboteAn(spielstand());
    const nach = verwalteAngebote(eins.gameState, { abschluss: true });
    expect(liste(nach)[0]).toMatchObject({ status: "angenommen" });
  });

  it("Gebot im Band: Gegenforderung in Hoehe des Richtpreises; liegt sie unter der Grenze des KI-Kaeufers, nimmt er sofort an", () => {
    dienst.preis = { ok: true, richtpreis: 12, marktwert: 10, richtpreisNormal: 12, sicht: null };
    const eins = legeKiAngeboteAn(spielstand({ gebote: [gebot({ betrag: 11, zahlungsbereitschaft: 12.5, richtpreis: 12 })] }));
    const nach = verwalteAngebote(eins.gameState, { abschluss: true });
    expect(liste(nach)[0]).toMatchObject({ status: "angenommen", betrag: 12 });
  });

  it("liegt die Gegenforderung ueber seiner Grenze, lehnt der KI-Kaeufer ab", () => {
    dienst.preis = { ok: true, richtpreis: 12, marktwert: 10, richtpreisNormal: 12, sicht: null };
    const eins = legeKiAngeboteAn(spielstand({ gebote: [gebot({ betrag: 11, zahlungsbereitschaft: 11.5, richtpreis: 12 })] }));
    const nach = verwalteAngebote(eins.gameState, { abschluss: true });
    expect(liste(nach)[0]).toMatchObject({ status: "abgelehnt" });
  });

  it("reicht die Kasse fuer die Gegenforderung nicht, verfaellt der Vorgang mit Grund statt zu haengen", () => {
    dienst.preis = { ok: true, richtpreis: 12, marktwert: 10, richtpreisNormal: 12, sicht: null };
    const eins = legeKiAngeboteAn(spielstand({ gebote: [gebot({ betrag: 11, zahlungsbereitschaft: 12.5, richtpreis: 12 })] }));
    // Kasse des Kaeufers sinkt auf 11,5: das Gebot (11) war gedeckt, die Gegenforderung (12) nicht.
    const gs = eins.gameState as unknown as { teams: Array<{ teamId: string; cash: number }> };
    const knapp = { ...gs, teams: gs.teams.map((t) => (t.teamId === "K1" ? { ...t, cash: 11.5 } : t)) } as never;
    const nach = verwalteAngebote(knapp, { abschluss: true });
    expect(liste(nach)[0]).toMatchObject({ status: "verfallen", grund: "budget_reicht_nicht" });
  });

  it("alt (kein Stempel): eine Gegenforderung an einen KI-Kaeufer verfaellt wie in V1 mit keine_antwort", () => {
    dienst.preis = { ok: true, richtpreis: 12, marktwert: 10, richtpreisNormal: 12, sicht: null };
    const eins = legeKiAngeboteAn(spielstand({ gebote: [gebot({ betrag: 11, zahlungsbereitschaft: 12.5, richtpreis: 12 })] }));
    const ohne = eins.gameState as unknown as { seasonState: Record<string, unknown> };
    const alt = { ...ohne, seasonState: { ...ohne.seasonState, kiAngebote: undefined } } as never;
    const erst = verwalteAngebote(alt, { abschluss: true });
    expect(liste(erst)[0]).toMatchObject({ status: "gegenforderung" });
    const nach = verwalteAngebote(erst, { abschluss: true });
    expect(liste(nach)[0]).toMatchObject({ status: "verfallen", grund: "keine_antwort" });
  });
});
