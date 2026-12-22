/**
 * VERHANDLUNG-KLAUSELN (S7, 21.12., Stempel `verhandlungKlauseln`, Doku `docs/regeln/verhandlung-klauseln.md`): Weiterverkaufsanteil (nur vom Gewinn, 5-%-Schritte) und
 * Einsatz-Bonus (0,5er-Schritte) im Klub-Angebot; Wert fuer den Verkaeufer nach Alter, Potenzial und Kaderrang; automatische Buchung ins Kontobuch.
 * Die Zahlen sind Vorschlaege; geprueft wird das VERHALTEN.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const dienst = vi.hoisted(() => ({
  staat: null as null | { gameState: Record<string, unknown> },
  prognose: 36,
  einsaetze: {} as Record<string, number>,
}));

vi.mock("@/lib/finance/vorstand-budgetfreigabe", () => ({
  kaufRahmen: () => ({ gedeckelt: false, pflichtKader: 0, abloeseFrei: Infinity, gehaltFrei: Infinity, grenzeFuer: () => ({ fee: Infinity, salary: Infinity }) }),
}));
vi.mock("@/lib/market/angebot-preis", () => ({
  verkaeuferPreis: () => ({ ok: true, richtpreis: 10, marktwert: 10, richtpreisNormal: 10, sicht: null }),
}));
vi.mock("@/lib/marktwert/marktwert-prognose", () => ({ marktwertPrognoseFuer: () => dienst.prognose }));
vi.mock("@/lib/foundation/player-season-performance", () => ({
  buildPlayerSeasonPerformance: (_gs: unknown, playerId: string) => ({ appearances: dienst.einsaetze[playerId] ?? 0 }),
}));
vi.mock("@/lib/market/transfermarkt-local-service", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  executeLocalTransfermarktSell: (params: { activePlayerId: string }) => {
    const gs = dienst.staat!.gameState as { rosters: Array<{ id: string }> };
    dienst.staat!.gameState = { ...gs, rosters: gs.rosters.filter((r) => r.id !== params.activePlayerId) };
    return { activePlayerRemoved: true, netProceeds: 5 };
  },
  executeLocalTransfermarktBuy: (params: { teamId: string; playerId: string }) => {
    const gs = dienst.staat!.gameState as { rosters: Array<Record<string, unknown>> };
    dienst.staat!.gameState = { ...gs, rosters: [...gs.rosters, { id: `neu-${params.playerId}`, playerId: params.playerId, teamId: params.teamId, contractLength: 3 }] };
    return { activePlayerCreated: true, purchasePrice: 9 };
  },
}));

import { ANGEBOT_FRIST_ABSCHLUESSE, antwortDerVerkaeuferKi, fuehreAngeboteAus, legeAngebotAn, bessereAngebotNach, verhandlungKlauselnAktiv, verhandlungsWunschFuer } from "@/lib/market/angebot-vorgang";
import { gebotText } from "@/lib/market/angebot-lesen";
import { KLAUSELN, KLAUSEL_WORT_TEXT, bonusMaxFuer, hatKlauseln, klauselSaetze, klauselWertWort, klauselnBegrenzen } from "@/lib/market/klauseln";
import { bonusWahrscheinlichkeit, klauselnWertFuer, richtpreisMitKlauseln } from "@/lib/market/klauseln-wert";
import { bucheKlauseln, gebuchteKlauseln, registriereEinsatzPraemie, registriereKlauselVertraege } from "@/lib/finance/klauseln-buchung";
import { buildKontoauszuege } from "@/lib/finance/kontoauszug";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const stempel = (format: "neu" | "alt" = "neu", ursprung = true) => ({ seasonId: "season-2", wechsel: [{ ab: null, format }], ...(ursprung ? { ursprung: "neu" } : {}) });

function spielstand(opt: { aktuell?: number; klauseln?: "neu" | "alt" | null; angebote?: unknown[]; vertraege?: unknown[]; transfers?: unknown[]; rosters?: unknown[] } = {}) {
  const aktuell = opt.aktuell ?? 4;
  const team = (teamId: string, cash: number, mensch: boolean) => ({ teamId, name: `Team ${teamId}`, cash, humanControlled: mensch });
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: aktuell, matchdayIds: MD },
    matchdayState: { matchdayId: MD[aktuell - 1], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: Array.from({ length: aktuell - 1 }, (_, i) => ({ seasonId: "season-2", matchdayId: MD[i] })),
      verhandlungRegel: stempel("neu", false),
      transferMitte: stempel("neu", false),
      transferWechsel: stempel("neu", false),
      transferImmer: stempel("neu", false),
      angebotVorgang: stempel("neu", false),
      verhandlungGeduld: stempel(),
      verhandlungSpielraum: stempel(),
      ...(opt.klauseln === null ? {} : { verhandlungKlauseln: stempel(opt.klauseln ?? "neu") }),
      kaufVormerkungen: [],
      contractNegotiationDrafts: [],
      angebote: opt.angebote ?? [],
      klauselVertraege: opt.vertraege ?? [],
    },
    rosters: opt.rosters ?? [
      { id: "r-p1", playerId: "p1", teamId: "V1", contractLength: 3 },
      { id: "r-m1", playerId: "m1", teamId: "M1", contractLength: 3 },
      { id: "r-m2", playerId: "m2", teamId: "M1", contractLength: 3 },
      { id: "r-m3", playerId: "m3", teamId: "M1", contractLength: 3 },
      { id: "r-m4", playerId: "m4", teamId: "M1", contractLength: 3 },
    ],
    teams: [team("M1", 100, true), team("V1", 50, false)],
    players: [
      { id: "p1", name: "Pia", marketValue: 25, rating: 25, traitsPositive: [], traitsNegative: [] },
      { id: "m1", name: "Mia", marketValue: 40, rating: 40 },
      { id: "m2", name: "Max", marketValue: 30, rating: 30 },
      { id: "m3", name: "Moe", marketValue: 20, rating: 20 },
      { id: "m4", name: "Mel", marketValue: 10, rating: 10 },
    ],
    transferHistory: opt.transfers ?? [],
    logs: [],
  } as never;
}

type GS = ReturnType<typeof spielstand>;
const asGs = (gs: unknown) => gs as { seasonState: { angebote: Array<Record<string, unknown>>; klauselVertraege?: Array<Record<string, unknown>> }; teams: Array<{ teamId: string; cash: number }>; logs: unknown[] };

function lauf(gs: unknown) {
  const staat = { gameState: gs as Record<string, unknown> };
  dienst.staat = staat;
  const persistence = {
    getSaveById: () => ({ saveId: "s", status: "active", gameState: staat.gameState }),
    saveSingleplayerState: (_id: string, neu: Record<string, unknown>) => {
      staat.gameState = neu;
    },
  };
  return { staat, persistence: persistence as never };
}

function angebot(extra: Record<string, unknown> = {}) {
  return {
    id: "a1",
    seasonId: "season-2",
    anbieterart: "mensch",
    kaeuferTeamId: "M1",
    verkaeuferTeamId: "V1",
    playerId: "p1",
    activePlayerId: "r-p1",
    betrag: 9,
    gestelltAm: MD[2],
    status: "offen",
    reserviert: 9,
    fristAbschluesse: ANGEBOT_FRIST_ABSCHLUESSE,
    runde: 1,
    geduld: 100,
    ...extra,
  };
}

afterEach(() => {
  delete process.env.OLY_VERHANDLUNG_KLAUSELN;
  dienst.prognose = 36;
  dienst.einsaetze = {};
});

describe("Klauseln: Form und Regler-Schritte", () => {
  it("Anteil in 5-%-Schritten von 0 bis 30, Bonus in 0,5er-Schritten und bis zum Hoechstwert", () => {
    expect(klauselnBegrenzen({ weiterverkaufProzent: 12 })).toEqual({ weiterverkaufProzent: 10 });
    expect(klauselnBegrenzen({ weiterverkaufProzent: 99 })).toEqual({ weiterverkaufProzent: KLAUSELN.weiterverkaufMax });
    expect(klauselnBegrenzen({ weiterverkaufProzent: -5 })).toBeNull();
    expect(klauselnBegrenzen({ einsatzBonus: { einsaetze: 11, betrag: 2.3 } })).toEqual({ einsatzBonus: { einsaetze: 10, betrag: 2.5 } });
    // Hoechstwert 30 % vom Marktwert (mindestens 2 C), auf 0,5 gerundet
    expect(bonusMaxFuer(25)).toBe(7.5);
    expect(bonusMaxFuer(3)).toBe(2);
    expect(klauselnBegrenzen({ einsatzBonus: { einsaetze: 10, betrag: 50 } }, 25)).toEqual({ einsatzBonus: { einsaetze: 10, betrag: 7.5 } });
    // ohne Einsaetze oder Betrag kein Bonus
    expect(klauselnBegrenzen({ einsatzBonus: { einsaetze: 0, betrag: 2 } })).toBeNull();
    expect(klauselnBegrenzen({ einsatzBonus: { einsaetze: 10, betrag: 0 } })).toBeNull();
    expect(klauselnBegrenzen(null)).toBeNull();
  });

  it("Saetze und Gebotstext nennen die Klauseln, Worte statt Zahlen fuer den Wert", () => {
    const zahl = (w: number) => String(w).replace(".", ",");
    const k = { weiterverkaufProzent: 20, einsatzBonus: { einsaetze: 10, betrag: 2.5 } };
    expect(hatKlauseln(k)).toBe(true);
    expect(hatKlauseln({ weiterverkaufProzent: 0 })).toBe(false);
    expect(klauselSaetze(k, zahl)).toEqual(["20 % vom Gewinn bei einem Weiterverkauf", "2,5 C nach 10 Einsätzen"]);
    expect(gebotText({ betrag: 9, klauseln: k }, zahl)).toBe("9 C + 20 % vom Gewinn bei einem Weiterverkauf + 2,5 C nach 10 Einsätzen");
    expect(gebotText({ betrag: 9 }, zahl)).toBe("9 C");
    expect(klauselWertWort(0.05, 10)).toBe("kaum");
    expect(klauselWertWort(0.2, 10)).toBe("etwas");
    expect(klauselWertWort(0.6, 10)).toBe("spuerbar");
    expect(klauselWertWort(1.2, 10)).toBe("viel");
    expect(Object.keys(KLAUSEL_WORT_TEXT)).toHaveLength(4);
  });
});

describe("Klauseln: was sie dem Verkaeufer wert sind", () => {
  it("Talent (Wert steigt auf 36, Kaufpreis 20): 20 % vom Gewinn x 0,6 = rund 1,9 C; ein Veteran, dessen Wert faellt, bringt nichts", () => {
    const gs = spielstand();
    const talent = klauselnWertFuer(gs, { playerId: "p1", kaeuferTeamId: "M1", betrag: 20, klauseln: { weiterverkaufProzent: 20 } });
    expect(talent.weiterverkauf).toBeCloseTo(1.92, 2);
    dienst.prognose = 15;
    const veteran = klauselnWertFuer(gs, { playerId: "p1", kaeuferTeamId: "M1", betrag: 20, klauseln: { weiterverkaufProzent: 30 } });
    expect(veteran.weiterverkauf).toBe(0);
  });

  it("Einsatz-Bonus: Betrag x Wahrscheinlichkeit (0,2 bis 0,9 nach Kaderrang) x Zeitwert; wer im neuen Kader weit vorn steht, ist wahrscheinlicher", () => {
    const gs = spielstand();
    // p1 (Staerke 25) ist Rang 3 von 5 im Kader von M1; Rang 1 waere sicherer
    const pMitte = bonusWahrscheinlichkeit(gs, "p1", "M1", 10);
    expect(pMitte).toBeGreaterThanOrEqual(KLAUSELN.pMin);
    expect(pMitte).toBeLessThanOrEqual(KLAUSELN.pMax);
    const schwach = spielstand({ rosters: [{ id: "r-p1", playerId: "p1", teamId: "V1" }, ...["m1", "m2", "m3", "m4"].map((id) => ({ id: `r-${id}`, playerId: id, teamId: "M1" }))] });
    (schwach as unknown as { players: Array<{ id: string; rating: number; marketValue: number }> }).players.find((p) => p.id === "p1")!.rating = 99;
    expect(bonusWahrscheinlichkeit(schwach, "p1", "M1", 10)).toBeGreaterThanOrEqual(pMitte);
    // ein hoeherer Meilenstein ist weniger wahrscheinlich
    expect(bonusWahrscheinlichkeit(gs, "p1", "M1", 30)).toBeLessThan(pMitte + 1e-9);
    const w = klauselnWertFuer(gs, { playerId: "p1", kaeuferTeamId: "M1", betrag: 10, klauseln: { einsatzBonus: { einsaetze: 10, betrag: 4 } } });
    expect(w.bonus).toBeCloseTo(4 * pMitte * KLAUSELN.bonusZeitwert, 1);
    expect(w.summe).toBeCloseTo(w.bonus, 2);
  });

  it("der Abschlag ist gedeckelt: hoechstens ein Viertel des Richtpreises", () => {
    expect(richtpreisMitKlauseln(10, { weiterverkauf: 1, bonus: 0.5, summe: 1.5 })).toBe(8.5);
    expect(richtpreisMitKlauseln(10, { weiterverkauf: 9, bonus: 9, summe: 18 })).toBe(7.5);
    expect(richtpreisMitKlauseln(10, { weiterverkauf: 0, bonus: 0, summe: 0 })).toBe(10);
  });
});

describe("Klauseln im Angebot", () => {
  it("anlegen: mit Stempel gespeichert und in die erlaubte Form gebracht; ohne Stempel (alt) verworfen", () => {
    const eingabe = { kaeuferTeamId: "M1", playerId: "p1", betrag: 9, klauseln: { weiterverkaufProzent: 12, einsatzBonus: { einsaetze: 10, betrag: 2.2 } } };
    const neu = legeAngebotAn(spielstand(), eingabe);
    expect(neu.ok).toBe(true);
    if (neu.ok) expect(neu.angebot.klauseln).toEqual({ weiterverkaufProzent: 10, einsatzBonus: { einsaetze: 10, betrag: 2 } });
    const alt = legeAngebotAn(spielstand({ klauseln: "alt" }), eingabe);
    expect(alt.ok).toBe(true);
    if (alt.ok) expect(alt.angebot.klauseln).toBeUndefined();
    const ohne = legeAngebotAn(spielstand({ klauseln: null }), eingabe);
    if (ohne.ok) expect(ohne.angebot.klauseln).toBeUndefined();
    expect(verhandlungKlauselnAktiv(spielstand({ klauseln: "alt" }))).toBe(false);
    expect(verhandlungKlauselnAktiv(spielstand())).toBe(true);
    process.env.OLY_VERHANDLUNG_KLAUSELN = "alt-sofort";
    expect(verhandlungKlauselnAktiv(spielstand())).toBe(false);
  });

  it("der Verkaeufer verlangt mit Klauseln weniger Geld: ein Gebot, das sonst nur eine Gegenforderung bekommt, wird angenommen", () => {
    const gs = spielstand();
    const ohne = antwortDerVerkaeuferKi(gs, angebot({ betrag: 8.4 }) as never, null);
    expect(ohne.status).toBe("gegenforderung");
    const mit = antwortDerVerkaeuferKi(gs, angebot({ betrag: 8.4, klauseln: { weiterverkaufProzent: 30 } }) as never, null);
    expect(mit.status).toBe("angenommen");
  });

  it("ein Veteran, dessen Wert faellt, macht den Anteil wertlos; der Rabatt faellt weg", () => {
    dienst.prognose = 5;
    const mit = antwortDerVerkaeuferKi(spielstand(), angebot({ betrag: 8.4, klauseln: { weiterverkaufProzent: 30 } }) as never, null);
    expect(mit.status).toBe("gegenforderung");
  });

  it("ohne Stempel zaehlen Klauseln am Angebot nicht", () => {
    const mit = antwortDerVerkaeuferKi(spielstand({ klauseln: "alt" }), angebot({ betrag: 8.4, klauseln: { weiterverkaufProzent: 30 } }) as never, null);
    expect(mit.status).toBe("gegenforderung");
  });

  it("nachbessern: neue Klauseln ersetzen die alten, ohne Angabe bleiben sie", () => {
    const gs = spielstand({ angebote: [angebot({ status: "gegenforderung", gegenBetrag: 10, klauseln: { weiterverkaufProzent: 10 } })] });
    const bleibt = bessereAngebotNach(gs, "M1", "a1", { betrag: 9.5 });
    expect(bleibt.ok).toBe(true);
    if (bleibt.ok) expect(asGs(bleibt.gameState).seasonState.angebote[0]!.klauseln).toEqual({ weiterverkaufProzent: 10 });
    const neu = bessereAngebotNach(gs, "M1", "a1", { betrag: 9.5, klauseln: { weiterverkaufProzent: 25 } });
    if (neu.ok) expect(asGs(neu.gameState).seasonState.angebote[0]!.klauseln).toEqual({ weiterverkaufProzent: 25 });
    const leer = bessereAngebotNach(gs, "M1", "a1", { betrag: 9.5, klauseln: null });
    if (leer.ok) expect(asGs(leer.gameState).seasonState.angebote[0]!.klauseln).toBeNull();
  });

  it("der Wunsch nennt WORTE zu den Klauseln, nie Zahlen", () => {
    const wunsch = verhandlungsWunschFuer(spielstand(), "M1", "p1", null, { klauseln: { weiterverkaufProzent: 30, einsatzBonus: { einsaetze: 10, betrag: 3 } }, betrag: 9 });
    expect(wunsch.ok).toBe(true);
    if (wunsch.ok) {
      expect(["kaum", "etwas", "spuerbar", "viel"]).toContain(wunsch.klauselWorte?.weiterverkauf);
      expect(["kaum", "etwas", "spuerbar", "viel"]).toContain(wunsch.klauselWorte?.bonus);
    }
    const ohne = verhandlungsWunschFuer(spielstand(), "M1", "p1", null, null);
    if (ohne.ok) expect(ohne.klauselWorte).toBeUndefined();
  });
});

describe("Ausfuehrung und Buchung", () => {
  it("beim Wechsel entstehen die Klausel-Vertraege, mit Zeitpunkt, Kaufpreis und Laufzeit", () => {
    const k = lauf(spielstand({ aktuell: 11, angebote: [angebot({ status: "angenommen", spieler: { phase: "standard" }, klauseln: { weiterverkaufProzent: 20, einsatzBonus: { einsaetze: 10, betrag: 2 } } })] }));
    expect(fuehreAngeboteAus({ saveId: "s", persistence: k.persistence, abschluss: false }).map((e) => e.ergebnis)).toEqual(["ausgefuehrt"]);
    const v = asGs(k.staat.gameState).seasonState.klauselVertraege!;
    expect(v.map((x) => x.art)).toEqual(["weiterverkauf", "einsatz_bonus"]);
    expect(v[0]).toMatchObject({ zahlerTeamId: "M1", empfaengerTeamId: "V1", prozent: 20, basis: 9, bisSaisonNr: 2 + KLAUSELN.weiterverkaufSaisons });
    expect(v[1]).toMatchObject({ einsaetze: 10, betrag: 2, bisSaisonNr: 2 + KLAUSELN.bonusSaisons });
    // idempotent
    const nochmal = registriereKlauselVertraege(k.staat.gameState as never, angebot({ klauseln: { weiterverkaufProzent: 20 } }) as never, 9);
    expect(nochmal).toBe(k.staat.gameState);
  });

  it("Weiterverkauf: nur vom Gewinn, einmalig, automatisch; Kasse und Kontobuch stimmen, Verlust zahlt nichts", () => {
    const vertrag = { id: "k1", art: "weiterverkauf", playerId: "p1", playerName: "Pia", zahlerTeamId: "M1", empfaengerTeamId: "V1", seasonId: "season-2", erstelltAm: "2026-12-21T10:00:00.000Z", bisSaisonNr: 7, prozent: 20, basis: 9 };
    const verkauf = (fee: number) => ({ id: "t1", playerId: "p1", seasonId: "season-2", matchdayId: MD[5], transferType: "sell", fromTeamId: "M1", toTeamId: "X", fee, salary: 3, marketValue: 25, remainingContractLength: 2, happenedAt: "2026-12-21T12:00:00.000Z", seasonLabel: "" });
    // noch nicht verkauft: nichts
    const gs0 = spielstand({ vertraege: [vertrag] });
    expect(bucheKlauseln(gs0, MD[4], "2026-12-21T13:00:00.000Z")).toBe(gs0);
    // verkauft mit Gewinn 16 - 9 = 7 -> 20 % = 1,4
    const gs1 = bucheKlauseln(spielstand({ vertraege: [vertrag], transfers: [verkauf(16)] }), MD[5], "2026-12-21T13:00:00.000Z");
    const t = asGs(gs1).teams;
    expect(t.find((x) => x.teamId === "M1")!.cash).toBeCloseTo(98.6, 5);
    expect(t.find((x) => x.teamId === "V1")!.cash).toBeCloseTo(51.4, 5);
    expect(asGs(gs1).seasonState.klauselVertraege![0]!.erledigt).toBe(true);
    expect(gebuchteKlauseln(gs1 as never)).toHaveLength(1);
    // zweiter Lauf bucht nichts mehr
    const gs2 = bucheKlauseln(gs1, MD[6], "2026-12-21T14:00:00.000Z");
    expect(asGs(gs2).teams.find((x) => x.teamId === "M1")!.cash).toBeCloseTo(98.6, 5);
    // Verlust: nichts gezahlt, Vertrag erledigt
    const gs3 = bucheKlauseln(spielstand({ vertraege: [vertrag], transfers: [verkauf(6)] }), MD[5], "2026-12-21T13:00:00.000Z");
    expect(asGs(gs3).teams.find((x) => x.teamId === "M1")!.cash).toBe(100);
    expect(asGs(gs3).seasonState.klauselVertraege![0]!.erledigt).toBe(true);
    expect(gebuchteKlauseln(gs3 as never)).toHaveLength(0);
    // Verkauf VOR der Klausel zaehlt nicht
    const gs4 = bucheKlauseln(spielstand({ vertraege: [{ ...vertrag, erstelltAm: "2026-12-21T15:00:00.000Z" }], transfers: [verkauf(16)] }), MD[5], "2026-12-21T16:00:00.000Z");
    expect(asGs(gs4).teams.find((x) => x.teamId === "M1")!.cash).toBe(100);
  });

  it("Einsatz-Bonus: zaehlt Einsaetze seit dem Wechsel, zahlt einmal beim Meilenstein, verfaellt beim Abgang", () => {
    const vertrag = { id: "k2", art: "einsatz_bonus", playerId: "p1", playerName: "Pia", zahlerTeamId: "M1", empfaengerTeamId: "V1", seasonId: "season-2", erstelltAm: "2026-12-21T10:00:00.000Z", bisSaisonNr: 4, einsaetze: 10, betrag: 2.5, gezaehlt: 0, stand: { seasonId: "season-2", einsaetze: 3 } };
    const imKader = [{ id: "r1", playerId: "p1", teamId: "M1" }];
    dienst.einsaetze = { p1: 8 }; // 5 neue
    const gs1 = bucheKlauseln(spielstand({ vertraege: [vertrag], rosters: imKader }), MD[4], "t1");
    expect(asGs(gs1).seasonState.klauselVertraege![0]).toMatchObject({ gezaehlt: 5, stand: { seasonId: "season-2", einsaetze: 8 } });
    expect(asGs(gs1).teams.find((x) => x.teamId === "M1")!.cash).toBe(100);
    dienst.einsaetze = { p1: 14 }; // 11 insgesamt -> Meilenstein
    const gs2 = bucheKlauseln(gs1, MD[5], "t2");
    expect(asGs(gs2).teams.find((x) => x.teamId === "M1")!.cash).toBe(97.5);
    expect(asGs(gs2).teams.find((x) => x.teamId === "V1")!.cash).toBe(52.5);
    expect(asGs(gs2).seasonState.klauselVertraege![0]!.erledigt).toBe(true);
    // Abgang vor dem Meilenstein: verfaellt ohne Zahlung
    const weg = bucheKlauseln(spielstand({ vertraege: [vertrag], rosters: [{ id: "r1", playerId: "p1", teamId: "X" }] }), MD[4], "t3");
    expect(asGs(weg).seasonState.klauselVertraege![0]!.erledigt).toBe(true);
    expect(asGs(weg).teams.find((x) => x.teamId === "M1")!.cash).toBe(100);
  });

  it("Einsatzpraemie des Spielers (S8): je Einsatz bis zum Ziel, das Geld geht an niemanden (Senke)", () => {
    const gs = spielstand({ rosters: [{ id: "r1", playerId: "p1", teamId: "M1" }] });
    dienst.einsaetze = { p1: 2 };
    const mit = registriereEinsatzPraemie(gs, { id: "praemie:a1", playerId: "p1", zahlerTeamId: "M1", betrag: 0.5, einsaetze: 10 }, "t0");
    expect(registriereEinsatzPraemie(mit, { id: "praemie:a1", playerId: "p1", zahlerTeamId: "M1", betrag: 0.5, einsaetze: 10 })).toBe(mit);
    dienst.einsaetze = { p1: 6 }; // 4 neue Einsaetze
    const a = bucheKlauseln(mit, MD[4], "t1");
    expect(asGs(a).teams.find((x) => x.teamId === "M1")!.cash).toBe(98);
    expect(asGs(a).teams.find((x) => x.teamId === "V1")!.cash).toBe(50);
    dienst.einsaetze = { p1: 20 }; // weit ueber dem Ziel: nur bis 10 insgesamt
    const b = bucheKlauseln(a, MD[5], "t2");
    expect(asGs(b).teams.find((x) => x.teamId === "M1")!.cash).toBe(95);
    expect(asGs(b).seasonState.klauselVertraege![0]!.erledigt).toBe(true);
  });

  it("Kontoauszug: Zahler und Empfaenger je eine Zeile, die Praemie nur beim Zahler", () => {
    const vertrag = { id: "k1", art: "weiterverkauf", playerId: "p1", playerName: "Pia", zahlerTeamId: "M1", empfaengerTeamId: "V1", seasonId: "season-2", erstelltAm: "a", bisSaisonNr: 7, prozent: 20, basis: 9, gebucht: [{ seasonId: "season-2", matchdayId: MD[5], createdAt: "b", betrag: 1.4 }] };
    const praemie = { id: "k3", art: "einsatz_praemie", playerId: "p1", playerName: "Pia", zahlerTeamId: "M1", empfaengerTeamId: null, seasonId: "season-2", erstelltAm: "a", bisSaisonNr: 3, gebucht: [{ seasonId: "season-2", matchdayId: MD[6], createdAt: "c", betrag: 2 }] };
    const auszug = buildKontoauszuege(spielstand({ vertraege: [vertrag, praemie] }));
    const zeilen = (team: string) => (auszug.get(team)?.zeilen ?? []).filter((z) => z.art === "weiterverkauf_anteil" || z.art === "einsatz_praemie");
    expect(zeilen("M1").map((z) => [z.art, z.betrag])).toEqual([["weiterverkauf_anteil", -1.4], ["einsatz_praemie", -2]]);
    expect(zeilen("V1").map((z) => [z.art, z.betrag])).toEqual([["weiterverkauf_anteil", 1.4]]);
  });
});
