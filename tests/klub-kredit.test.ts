import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { GameState, LoanRecord } from "@/lib/data/olyDataTypes";
import { bucheKreditRaten } from "@/lib/finance/kredit-raten";
import { gespraechAnsicht, schlageVor, antworteAufAnruf, anrufHindernis, type Vorschlag } from "@/lib/klub/klub-gespraech";
import { baueKlubAkteDetail } from "@/lib/klub/klub-akte-modell";
import { geldAnrufVerfallen, klubHandelVon } from "@/lib/klub/klub-handel-lesen";
import { klubGedaechtnisFortschreiben, klubWert } from "@/lib/klub/klub-beziehung";
import { klubHandelFortschreiben } from "@/lib/klub/klub-handel-folgen";
import { kiNimmtNicht, kreditMax, sageStundungZu, stundungMoeglich } from "@/lib/klub/klub-kredit";
import { auslandKreditZins } from "@/lib/finance/ausland-kredit";
import { applyEarlyPayoff, buildLoanOffers, klubZinsBoden, originateLoan } from "@/lib/finance/loan-service";

const ENVS = ["OLY_KLUB_GEDAECHTNIS", "OLY_KLUB_GESPRAECH", "OLY_KREDIT_GESPRAECH", "OLY_ZINSEN"];
const gemerkt = new Map<string, string | undefined>();

const MARKE = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };

function spielstand(kasse: Record<string, number> = {}): GameState {
  const ids = ["H-T", "C-K", "T-G", "M-M"];
  const players = ids.flatMap((id) => Array.from({ length: 6 }, (_, i) => ({ id: `${id}-p${i}`, name: `${id}-p${i}`, marketValue: 8, salary: 1 })));
  return {
    season: { id: "season-2", currentMatchday: 3, matchdayIds: ["md1", "md2", "md3", "md4", "md5"] },
    matchdayState: { matchdayId: "md3", status: "planning", pendingTeamIds: [] },
    scenarioMeta: { gameMode: "battle" },
    players,
    rosters: players.map((p) => ({ playerId: p.id, teamId: p.id.split("-p")[0], salary: 1 })),
    teams: ids.map((teamId) => ({ teamId, name: teamId, cash: kasse[teamId] ?? (teamId === "T-G" ? 20 : 80), humanControlled: teamId === "T-G" || teamId === "M-M" })),
    teamIdentities: ids.map((teamId) => ({ teamId, finances: 5 })),
    disciplines: [],
    transferHistory: [],
    seasonState: {
      seasonId: "season-2",
      schedule: [],
      standings: {},
      matchdayResults: [],
      loans: [],
      klubGedaechtnis: MARKE,
      klubGespraech: MARKE,
      kreditGespraech: MARKE,
      zinsen: MARKE,
      kreditRegel: { seasonId: "season-2", regel: "raten" },
      finanzenJeSpieltag: { seasonId: "season-2", version: "v1" },
      teamControlSettings: { "T-G": { controlMode: "manual" }, "M-M": { controlMode: "manual", lendingBudget: 0 }, "H-T": { controlMode: "ai" }, "C-K": { controlMode: "ai" } },
      teamGeneralManagers: Object.fromEntries(ids.map((teamId, i) => [teamId, { teamId, gmId: `gm-bargain-hunter-0${i + 1}`, assignedSeasonId: "season-2", influencePct: 30, source: "auto_generated" }])),
      angebote: [],
    },
  } as unknown as GameState;
}

const leihen = (betrag: number, laufzeit = 3): Vorschlag => ({ gebe: [], bekomme: [{ art: "kredit", betrag, laufzeit }] });
const cash = (gs: GameState, id: string) => gs.teams.find((t) => t.teamId === id)!.cash;

describe("Kredite im Klubgespräch (KM8)", () => {
  beforeEach(() =>
    ENVS.forEach((e) => {
      gemerkt.set(e, process.env[e]);
      delete process.env[e];
    }),
  );
  afterEach(() =>
    ENVS.forEach((e) => {
      if (gemerkt.get(e) === undefined) delete process.env[e];
      else process.env[e] = gemerkt.get(e);
    }),
  );

  it("leiht sich beim KI-Klub: Geld wandert, Satz nie unter der Untergrenze", () => {
    const gs = spielstand();
    const ansicht = gespraechAnsicht(gs, "T-G", "H-T", null, leihen(2));
    expect(ansicht?.kredit?.bekomme.max).toBeGreaterThanOrEqual(2);
    expect(ansicht?.kredit?.fehler).toBeNull();
    expect(ansicht?.kredit?.rechnung?.zins).toBeGreaterThanOrEqual(klubZinsBoden(gs, "H-T", 3) - 1e-9);

    const nein = schlageVor(gs, "T-G", "H-T", leihen(2));
    if (!nein.ok) throw new Error(nein.grund);
    expect(nein.antwort?.stufe).toBe("einverstanden");
    expect(nein.gameState).toBe(gs);
    const ja = schlageVor(gs, "T-G", "H-T", leihen(2), true);
    if (!ja.ok) throw new Error(ja.grund);
    expect(cash(ja.gameState, "T-G")).toBeCloseTo(22, 6);
    expect(cash(ja.gameState, "H-T")).toBeCloseTo(78, 6);
    expect(ja.gameState.seasonState.loans).toMatchObject([{ borrowerTeamId: "T-G", lenderTeamId: "H-T", principalOriginal: 2, termSeasons: 3 }]);
  });

  it("die Zugabe senkt den Satz, aber nicht unter die Untergrenze", () => {
    const gs = spielstand();
    const ohne = gespraechAnsicht(gs, "T-G", "H-T", null, leihen(2))!.kredit!.rechnung!.zins;
    const mit = gespraechAnsicht(gs, "T-G", "H-T", null, { gebe: [{ art: "gefallen", groesse: "gross" }], bekomme: leihen(2).bekomme })!.kredit!.rechnung!.zins;
    expect(mit).toBeLessThanOrEqual(ohne);
    expect(mit).toBeGreaterThanOrEqual(klubZinsBoden(gs, "H-T", 3) - 1e-9);
  });

  it("der vom Browser mitgeschickte Satz zählt nicht", () => {
    const gs = spielstand();
    const ja = schlageVor(gs, "T-G", "H-T", { gebe: [], bekomme: [{ art: "kredit", betrag: 2, laufzeit: 3, zins: 0.0001 }] }, true);
    if (!ja.ok) throw new Error(ja.grund);
    expect(ja.gameState.seasonState.loans![0]!.interestRatePerSeason).toBeGreaterThanOrEqual(klubZinsBoden(gs, "H-T", 3) - 1e-9);
  });

  it("an die KI verleihen geht nur, wenn sie eine Lücke hat", () => {
    const gs = spielstand();
    const r = schlageVor(gs, "T-G", "H-T", { gebe: [{ art: "kredit", betrag: 2, laufzeit: 3 }], bekomme: [] });
    expect(r.ok).toBe(false);
  });

  it("unter Menschen geht der Vorschlag an den anderen und wird erst mit seinem Ja gebucht", () => {
    const gs = spielstand({ "M-M": 80 });
    const r = schlageVor(gs, "T-G", "M-M", leihen(2));
    if (!r.ok) throw new Error(r.grund);
    expect(r.gesendet).toBe(true);
    expect(r.gameState.seasonState.loans).toEqual([]);
    const anruf = klubHandelVon(r.gameState).anrufe[0]!;
    expect(anruf.gebe).toMatchObject([{ art: "kredit", betrag: 2 }]);
    // In der Akte sieht der Geber vor dem Ja, was zurückkommt.
    const karte = baueKlubAkteDetail(r.gameState, "M-M", "T-G")!.handel!.anrufe[0]!;
    expect(karte.gebe.join()).toContain("Kredit 2");
    expect(karte.bekomme.join()).toMatch(/je Spieltag in \d+ Raten, zusammen [\d,]+ C Zinsen/);
    const ja = antworteAufAnruf(r.gameState, "M-M", anruf.id, true);
    if (!ja.ok) throw new Error(ja.grund);
    expect(ja.gameState.seasonState.loans).toMatchObject([{ borrowerTeamId: "T-G", lenderTeamId: "M-M" }]);
    expect(cash(ja.gameState, "M-M")).toBeCloseTo(78, 6);
  });

  it("was beim Annehmen scheitert, hat keinen Annehmen-Knopf: Grund in der Karte, kein „ruft an“", () => {
    const r = schlageVor(spielstand({ "M-M": 80 }), "T-G", "M-M", leihen(2));
    if (!r.ok) throw new Error(r.grund);
    const anruf = klubHandelVon(r.gameState).anrufe[0]!;
    expect(anrufHindernis(r.gameState, "M-M", anruf)).toBeNull();
    expect(baueKlubAkteDetail(r.gameState, "M-M", "T-G")!.anruft).toBe(true);
    // Der Geber hat inzwischen nichts mehr übrig.
    const arm: GameState = { ...r.gameState, teams: r.gameState.teams.map((t) => (t.teamId === "M-M" ? { ...t, cash: 0 } : t)) };
    const grund = anrufHindernis(arm, "M-M", anruf)!;
    expect(grund).toBeTruthy();
    const detail = baueKlubAkteDetail(arm, "M-M", "T-G")!;
    expect(detail.handel!.anrufe[0]!.hindernis).toBe(grund);
    expect(detail.anruft).toBe(false);
    expect(antworteAufAnruf(arm, "M-M", anruf.id, true)).toEqual({ ok: false, grund });
    expect(antworteAufAnruf(arm, "M-M", anruf.id, false).ok).toBe(true);
  });

  it("mehr als der Geber übrig hat, geht nicht", () => {
    const gs = spielstand();
    const r = schlageVor(gs, "T-G", "H-T", leihen(kreditMax(gs, "H-T", "T-G") + 1), true);
    expect(r.ok).toBe(false);
  });

  it("ohne Stempel wird nicht geliehen", () => {
    const gs = spielstand();
    delete (gs.seasonState as unknown as Record<string, unknown>).kreditGespraech;
    expect(schlageVor(gs, "T-G", "H-T", leihen(2), true).ok).toBe(false);
    expect(gespraechAnsicht(gs, "T-G", "H-T")?.kredit).toBeNull();
  });

  it("eine gestundete Rate fällt genau einmal aus und kommt an das Ende", () => {
    const loan = {
      loanId: "l1",
      borrowerTeamId: "T-G",
      lenderType: "team",
      lenderTeamId: "H-T",
      principalOriginal: 6,
      principalOutstanding: 6,
      interestRatePerSeason: 0.1,
      termSeasons: 3,
      seasonsRemaining: 3,
      installmentPerSeason: 2.5,
      originatedSeasonId: "season-1",
      status: "active",
      missedPayments: 0,
      ratenJeSaison: 5,
      ratenOffen: 15,
      rateJeSpieltag: 0.45,
    } as unknown as LoanRecord;
    const basis = spielstand();
    const gs = { ...basis, seasonState: { ...basis.seasonState, loans: [loan] } } as GameState;
    expect(stundungMoeglich(gs, "l1", "H-T", "T-G")).toBe(true);
    const zu = sageStundungZu(gs, "l1");
    expect(stundungMoeglich(zu, "l1", "H-T", "T-G")).toBe(false);
    const teams = new Set(["T-G", "H-T"]);
    const verfuegbar = new Map([["T-G", 20]]);
    const gebucht = bucheKreditRaten(zu, verfuegbar, teams);
    const danach = gebucht.loans![0]!;
    expect(gebucht.jeTeam.get("T-G")).toBeUndefined();
    expect(danach.ratenOffen).toBe(15);
    expect(danach.stundung).toBe("genutzt");
    expect(danach.principalOutstanding).toBeCloseTo(6 + (6 * 0.1) / 5, 6);
    expect(danach.missedPayments).toBe(0);
    // Beim nächsten Spieltag wird wieder gezahlt.
    const weiter = bucheKreditRaten({ ...zu, seasonState: { ...zu.seasonState, loans: gebucht.loans! } }, verfuegbar, teams);
    expect(weiter.loans![0]!.ratenOffen).toBe(14);
  });

  it("aus dem Ausland: nur mit Geschäft, ohne Nachlass über dem Leitzins, Geld aus seiner Kasse und zurück", () => {
    const klub = { id: "AUR-1-01", kasse: 100 };
    const basis = spielstand({ "T-G": 40 });
    const gs = {
      ...basis,
      seasonState: { ...basis.seasonState, sponsorPayoutLogs: [{ teamId: "T-G", seasonId: "season-1", cashDelta: 40 }] },
      schattenWelt: { teams: [klub] },
      transferHistory: [{ fromTeamId: "AUR-1-01", toTeamId: "T-G", playerId: "T-G-p0" }],
    } as unknown as GameState;
    const ohneGeschaeft = { ...gs, transferHistory: [] } as GameState;
    const ausland = (stand: GameState) => buildLoanOffers(stand, "T-G", 1, 3).filter((o) => o.lenderTeamId === "AUR-1-01");
    expect(ausland(ohneGeschaeft)).toEqual([]);
    const angebot = ausland(gs)[0]!;
    expect(angebot.interestRatePerSeason).toBe(auslandKreditZins(gs, 3));
    const r = originateLoan(gs, { borrowerTeamId: "T-G", principal: 1, termSeasons: 3, lenderType: "team", lenderTeamId: "AUR-1-01" }, { execute: true });
    expect(r.ok).toBe(true);
    expect(r.gameState.schattenWelt!.teams[0]!.kasse).toBeCloseTo(99, 6);
    expect(cash(r.gameState, "T-G")).toBeCloseTo(41, 6);
    // Ein Kredit aus dem Ausland gleichzeitig.
    expect(ausland(r.gameState)).toEqual([]);
    const zurueck = applyEarlyPayoff(r.gameState, r.loan!.loanId, { execute: true });
    expect(zurueck.gameState.schattenWelt!.teams[0]!.kasse).toBeGreaterThan(99.9);
  });

  it("vor einem Minus ruft ein Klub mit einem Kredit an, höchstens einmal je Saison; das Ja bucht zum zugesagten Satz", () => {
    const gs = spielstand({ "T-G": -3 });
    const nach = klubHandelFortschreiben(gs, { abschluss: true, legeAn: () => ({ ok: false }) });
    const anruf = klubHandelVon(nach).anrufe.find((a) => a.anTeamId === "T-G" && a.bekomme.some((p) => p.art === "kredit"))!;
    expect(anruf).toBeDefined();
    const zins = anruf.bekomme[0]!.art === "kredit" ? anruf.bekomme[0]!.zins! : 0;
    const ja = antworteAufAnruf(nach, "T-G", anruf.id, true);
    if (!ja.ok) throw new Error(ja.grund);
    expect(ja.gameState.seasonState.loans).toHaveLength(1);
    expect(ja.gameState.seasonState.loans![0]!.interestRatePerSeason).toBeCloseTo(zins, 6);
    expect(cash(ja.gameState, "T-G")).toBeGreaterThan(0);
    const spaeter = klubHandelFortschreiben({ ...ja.gameState, season: { ...ja.gameState.season, currentMatchday: 8 }, matchdayState: { ...ja.gameState.matchdayState, matchdayId: "md8" } } as GameState, { abschluss: true, legeAn: () => ({ ok: false }) });
    expect(klubHandelVon(spaeter).anrufe.filter((a) => a.anTeamId === "T-G" && a.bekomme.some((p) => p.art === "kredit"))).toHaveLength(1);
  });

  it("wer die nächste Rate nicht zahlen kann, bekommt eine Stundung angeboten", () => {
    const basis = spielstand({ "T-G": 0 });
    const loan = { loanId: "l1", borrowerTeamId: "T-G", lenderType: "team", lenderTeamId: "H-T", principalOriginal: 20, principalOutstanding: 20, interestRatePerSeason: 0.1, termSeasons: 3, seasonsRemaining: 3, installmentPerSeason: 8, originatedSeasonId: "season-1", status: "active", missedPayments: 0, ratenJeSaison: 5, ratenOffen: 15, rateJeSpieltag: 1.6 } as unknown as LoanRecord;
    const gs = { ...basis, seasonState: { ...basis.seasonState, loans: [loan] } } as GameState;
    const nach = klubHandelFortschreiben(gs, { abschluss: true, legeAn: () => ({ ok: false }) });
    const anruf = klubHandelVon(nach).anrufe.find((a) => a.bekomme.some((p) => p.art === "stundung"))!;
    expect(anruf).toBeDefined();
    expect(anruf.gebe).toHaveLength(1);
    const ja = antworteAufAnruf(nach, "T-G", anruf.id, true);
    if (!ja.ok) throw new Error(ja.grund);
    expect(ja.gameState.seasonState.loans![0]!.stundung).toBe("zugesagt");
  });

  it("ein Anruf um Geld verfällt nach zwei Wochen mitsamt dem zugesagten Satz", () => {
    const r = schlageVor(spielstand({ "M-M": 80 }), "T-G", "M-M", leihen(2));
    if (!r.ok) throw new Error(r.grund);
    const anruf = klubHandelVon(r.gameState).anrufe[0]!;
    const spaeter = { ...r.gameState, season: { ...r.gameState.season, currentMatchday: r.gameState.season.currentMatchday + 2 } } as GameState;
    expect(geldAnrufVerfallen(r.gameState, anruf)).toBe(false);
    expect(geldAnrufVerfallen(spaeter, anruf)).toBe(true);
    expect(antworteAufAnruf(spaeter, "M-M", anruf.id, true).ok).toBe(false);
  });

  it("die KI bindet sich nicht länger als nötig", () => {
    const basis = spielstand({ "H-T": 0 });
    const gs = { ...basis, seasonState: { ...basis.seasonState, sponsorPayoutLogs: [{ teamId: "H-T", seasonId: "season-1", cashDelta: 40 }] } } as unknown as GameState;
    expect(kiNimmtNicht(gs, "H-T", 1, 10, 0.05)).toContain("Länger als 4");
    expect(kiNimmtNicht(gs, "H-T", 1, 3, 0.05)).toBeNull();
  });

  it("leihen und sofort zurückzahlen, mehrfach, macht keine Freunde", () => {
    let gs = spielstand({ "T-G": 60 });
    const vorher = klubWert(gs, "H-T", "T-G");
    for (let i = 0; i < 6; i += 1) {
      const kredit = originateLoan(gs, { borrowerTeamId: "T-G", lenderType: "team", lenderTeamId: "H-T", principal: 10, termSeasons: 3 }, { execute: true });
      if (!kredit.ok) throw new Error(kredit.reason ?? "Kredit");
      const ab = applyEarlyPayoff(kredit.gameState, kredit.loan!.loanId, { execute: true });
      if (!ab.ok) throw new Error(ab.reason ?? "Ablösung");
      gs = klubGedaechtnisFortschreiben(ab.gameState);
    }
    expect(gs.seasonState.loans!.filter((l) => l.status === "paid")).toHaveLength(6);
    expect(klubWert(gs, "H-T", "T-G")).toBe(vorher);
  });

  it("nach einer halben Saison zählt die Rückzahlung, je Klub und Saison einmal", () => {
    const basis = spielstand();
    const kredit = (loanId: string, abgeloestNachRaten?: number) =>
      ({ loanId, borrowerTeamId: "T-G", lenderType: "team", lenderTeamId: "H-T", principalOriginal: 10, principalOutstanding: 0, interestRatePerSeason: 0.1, termSeasons: 3, seasonsRemaining: 0, installmentPerSeason: 4, originatedSeasonId: "season-1", bezahltSaisonId: "season-1", status: "paid", missedPayments: 0, ratenJeSaison: 10, abgeloestNachRaten }) as unknown as LoanRecord;
    const nach = (loans: LoanRecord[]) => klubWert(klubGedaechtnisFortschreiben({ ...basis, seasonState: { ...basis.seasonState, loans } } as GameState), "H-T", "T-G");
    const ohne = klubWert(basis, "H-T", "T-G");
    expect(nach([kredit("a", 4)])).toBe(ohne);
    expect(nach([kredit("a", 5)])).toBeGreaterThan(ohne);
    expect(nach([kredit("a", 5), kredit("b")])).toBe(nach([kredit("a", 5)]));
  });
});

