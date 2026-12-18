import { beforeEach, describe, expect, it, vi } from "vitest";

import type { GameState, Team, TeamIdentity } from "@/lib/data/olyDataTypes";

const entscheidung = vi.hoisted(() => ({ wert: { shouldBorrow: false, loanAmount: 0, termSeasons: 0, reason: "no_need" } as { shouldBorrow: boolean; loanAmount: number; termSeasons: number; reason: string } }));
vi.mock("@/lib/ai/ai-loan-decision-service", () => ({ resolveAiLoanDecision: () => entscheidung.wert }));

import {
  beantworteKiKreditAnfrage,
  pruefeKiKreditAnfrage,
  verfalleKiKreditAnfragen,
} from "@/lib/ai/ki-kredit-anfrage";
import { buildLoanOffers } from "@/lib/finance/loan-service";
import { kiKreditAnfragenFuerGeber } from "@/lib/finance/ki-kredit-anfrage-lesen";
import { buildKiKreditAnfrageMeldungen } from "@/lib/foundation/inbox-neue-meldungen";
import { stempleKiKreditAnfrage } from "@/lib/resolve/ki-kredit-anfrage";

// Echte Team-Kennungen aus dem Beziehungsblatt: C-C (KI, Kreditnehmer), D-P (Mensch, Geber), S-C (zweiter Mensch).
const KI = "C-C";
const MENSCH = "D-P";
const MENSCH2 = "S-C";

function team(teamId: string, cash: number, humanControlled: boolean): Team {
  return { teamId, shortCode: teamId, name: teamId, budget: 100, cash, identityId: teamId, humanControlled, rosterLimit: 12, logoPath: null };
}

function identitaet(teamId: string): TeamIdentity {
  return { teamId, playerType: null, pow: 8, spe: 7, men: 5, soc: 3, ambition: 8, finances: 5, boardConfidence: 7, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 7, playerOpt: 10 };
}

function spielstand(opts?: { geberKasse?: number; zweiterMensch?: boolean; regel?: "neu" | "alt"; delegiert?: boolean }): GameState {
  const teams = [team(KI, 300, false), team(MENSCH, opts?.geberKasse ?? 100, true), ...(opts?.zweiterMensch ? [team(MENSCH2, 100, true)] : [])];
  const roh = {
    season: { id: "season-3", name: "Season 3", year: 2028, currentMatchday: 1, matchdayIds: ["matchday-1", "matchday-2"] },
    seasonState: {
      seasonId: "season-3",
      schedule: [],
      standings: {},
      loans: [],
      loanApplyLogs: [],
      sponsorPayoutLogs: [],
      ...(opts?.delegiert
        ? { teamControlSettings: { [MENSCH]: { teamId: MENSCH, controlMode: "manual", ownerId: "user_local", delegation: { stufe: "voll_ki" }, aiLineupPreviewEnabled: false, aiLineupAutoApplyEnabled: false, aiTransferPreviewEnabled: false, aiTransferAutoApplyEnabled: false, aiSellPreviewEnabled: false, aiSellAutoApplyEnabled: false } } }
        : {}),
    },
    matchdayState: { matchdayId: "matchday-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams,
    teamIdentities: teams.map((eintrag) => identitaet(eintrag.teamId)),
    players: [],
    disciplines: [],
    rosters: [],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    logs: [],
    mappingReport: {},
  } as unknown as GameState;
  const gestempelt = stempleKiKreditAnfrage(roh);
  if (opts?.regel === "alt") {
    return { ...gestempelt, seasonState: { ...gestempelt.seasonState, kiKreditAnfrage: { seasonId: "season-3", wechsel: [{ ab: null, format: "alt" }] } } };
  }
  return gestempelt;
}

const BEDARF = { loanAmount: 20, termSeasons: 3, reason: "need_driven_borrow" };

function frage(gs: GameState, d = BEDARF) {
  return pruefeKiKreditAnfrage(gs, KI, d, buildLoanOffers(gs, KI, d.loanAmount, d.termSeasons));
}

describe("KI-Kreditanfrage: wann sie entsteht", () => {
  beforeEach(() => {
    entscheidung.wert = { shouldBorrow: false, loanAmount: 0, termSeasons: 0, reason: "no_need" };
  });

  it("billigerer Mensch mit genug Kasse: Anfrage mit besseren Bedingungen als das beste andere Angebot", () => {
    const gs = spielstand();
    const bank = buildLoanOffers(gs, KI, 20, 3)[0]!;
    const wahl = frage(gs);
    expect(wahl.gestellt).toBe(true);
    expect(wahl.wartet).toBe(true);
    const anfrage = wahl.gameState.seasonState.kiKreditAnfragen![0]!;
    expect(anfrage).toMatchObject({ borrowerTeamId: KI, lenderTeamId: MENSCH, principal: 20, termSeasons: 3, status: "offen" });
    expect(anfrage.interestRatePerSeason).toBeLessThan(bank.interestRatePerSeason - 0.005);
    expect(anfrage.gesamtZinsen).toBeLessThan(bank.gesamtZinsen - 0.3);
    expect(anfrage.andererSatz).toBe(bank.interestRatePerSeason);
  });

  it("Rueckweg: Stempel alt stellt nie eine Anfrage, derselbe Spielstand kommt zurueck", () => {
    const gs = spielstand({ regel: "alt" });
    const wahl = frage(gs);
    expect(wahl).toEqual({ wartet: false, gameState: gs, gestellt: false });
  });

  it("der Mensch hat das Cash nicht (Kasse minus Puffer unter dem Betrag): keine Anfrage", () => {
    const wahl = frage(spielstand({ geberKasse: 15 }));
    expect(wahl.wartet).toBe(false);
    expect(wahl.gestellt).toBe(false);
  });

  it("Liquiditaets-Kredit bei negativer Kasse wartet nie auf einen Menschen", () => {
    const wahl = frage(spielstand(), { ...BEDARF, reason: "liquidity_negative_cash" });
    expect(wahl.wartet).toBe(false);
  });

  it("Mensch mit delegierten Transfers (Voll KI) bekommt keine Anfrage", () => {
    expect(frage(spielstand({ delegiert: true })).wartet).toBe(false);
  });

  it("laeuft eine Anfrage, wartet das Team und stellt keine zweite; je Team und Saison nur eine", () => {
    const erste = frage(spielstand());
    const zweite = frage(erste.gameState);
    expect(zweite).toMatchObject({ wartet: true, gestellt: false });
    expect(zweite.gameState.seasonState.kiKreditAnfragen).toHaveLength(1);
    entscheidung.wert = { shouldBorrow: true, loanAmount: 20, termSeasons: 3, reason: "need_driven_borrow" };
    const beantwortet = beantworteKiKreditAnfrage(erste.gameState, "kka:season-3:C-C", "ablehnen", MENSCH);
    const danach = frage(beantwortet.gameState);
    expect(danach.wartet).toBe(false);
  });

  it("zwei offene Zusagen reservieren die Kasse: die zweite Anfrage geht an den anderen Menschen", () => {
    const gs = spielstand({ zweiterMensch: true, geberKasse: 24 });
    const wahl = frage(gs);
    expect(wahl.gestellt).toBe(true);
    const gesetzt = wahl.gameState.seasonState.kiKreditAnfragen![0]!;
    expect([MENSCH, MENSCH2]).toContain(gesetzt.lenderTeamId);
  });
});

describe("KI-Kreditanfrage: Antwort", () => {
  beforeEach(() => {
    entscheidung.wert = { shouldBorrow: true, loanAmount: 20, termSeasons: 3, reason: "need_driven_borrow" };
  });

  it("Annehmen bucht den Kredit zu den gezeigten Bedingungen: Kasse wandert, Satz = gezeigter Satz", () => {
    const angefragt = frage(spielstand()).gameState;
    const vorher = angefragt.teams.find((t) => t.teamId === MENSCH)!.cash;
    const ergebnis = beantworteKiKreditAnfrage(angefragt, "kka:season-3:C-C", "annehmen", MENSCH);
    expect(ergebnis.ok).toBe(true);
    const anfrage = ergebnis.anfrage!;
    expect(anfrage).toMatchObject({ status: "angenommen", ergebnis: "mensch" });
    const kredit = ergebnis.gameState.seasonState.loans!.find((l) => l.loanId === anfrage.loanId)!;
    expect(kredit).toMatchObject({ borrowerTeamId: KI, lenderTeamId: MENSCH, lenderType: "team", principalOriginal: 20 });
    expect(kredit.interestRatePerSeason).toBe(anfrage.interestRatePerSeason);
    expect(ergebnis.gameState.teams.find((t) => t.teamId === MENSCH)!.cash).toBe(vorher - 20);
  });

  it("nur der angefragte Geber darf antworten, und nur einmal", () => {
    const angefragt = frage(spielstand({ zweiterMensch: true })).gameState;
    const id = angefragt.seasonState.kiKreditAnfragen![0]!;
    const fremd = beantworteKiKreditAnfrage(angefragt, id.anfrageId, "annehmen", id.lenderTeamId === MENSCH ? MENSCH2 : MENSCH);
    expect(fremd).toMatchObject({ ok: false, reason: "nicht_dein_team" });
    const richtig = beantworteKiKreditAnfrage(angefragt, id.anfrageId, "annehmen", id.lenderTeamId);
    expect(richtig.ok).toBe(true);
    expect(beantworteKiKreditAnfrage(richtig.gameState, id.anfrageId, "annehmen", id.lenderTeamId)).toMatchObject({ ok: false, reason: "schon_beantwortet" });
  });

  it("Annehmen, wenn die Kasse inzwischen nicht mehr reicht: verfallen, das KI-Team geht woanders hin, ok=false", () => {
    const angefragt = frage(spielstand()).gameState;
    const arm = { ...angefragt, teams: angefragt.teams.map((t) => (t.teamId === MENSCH ? { ...t, cash: 5 } : t)) };
    const ergebnis = beantworteKiKreditAnfrage(arm, "kka:season-3:C-C", "annehmen", MENSCH);
    expect(ergebnis.ok).toBe(false);
    expect(ergebnis.reason).toBe("lender_insufficient_cash");
    expect(ergebnis.anfrage).toMatchObject({ status: "verfallen", ergebnis: "anderswo", anderswoVon: "Bank" });
    expect(ergebnis.gameState.seasonState.loans!.some((l) => l.lenderTeamId === MENSCH)).toBe(false);
  });

  it("Ablehnen: das KI-Team leiht sich bei der Bank, der Mensch verliert nichts", () => {
    const angefragt = frage(spielstand()).gameState;
    const vorher = angefragt.teams.find((t) => t.teamId === MENSCH)!.cash;
    const ergebnis = beantworteKiKreditAnfrage(angefragt, "kka:season-3:C-C", "ablehnen", MENSCH);
    expect(ergebnis.ok).toBe(true);
    expect(ergebnis.anfrage).toMatchObject({ status: "abgelehnt", ergebnis: "anderswo", anderswoVon: "Bank" });
    const kredit = ergebnis.gameState.seasonState.loans!.find((l) => l.loanId === ergebnis.anfrage!.loanId)!;
    expect(kredit).toMatchObject({ borrowerTeamId: KI, lenderType: "bank", principalOriginal: 20 });
    expect(ergebnis.gameState.teams.find((t) => t.teamId === MENSCH)!.cash).toBe(vorher);
  });

  it("Ablehnen, obwohl der Bedarf weggefallen ist: kein Kredit", () => {
    const angefragt = frage(spielstand()).gameState;
    entscheidung.wert = { shouldBorrow: false, loanAmount: 0, termSeasons: 0, reason: "cash_sufficient" };
    const ergebnis = beantworteKiKreditAnfrage(angefragt, "kka:season-3:C-C", "ablehnen", MENSCH);
    expect(ergebnis.anfrage).toMatchObject({ status: "abgelehnt", ergebnis: "bedarf_entfallen" });
    expect(ergebnis.gameState.seasonState.loans).toHaveLength(0);
  });
});

describe("KI-Kreditanfrage: Verfall am Spieltagsabschluss und Postfach", () => {
  beforeEach(() => {
    entscheidung.wert = { shouldBorrow: true, loanAmount: 20, termSeasons: 3, reason: "need_driven_borrow" };
  });

  it("unbeantwortet verfaellt sie mit dem Abschluss des Spieltags, an dem sie gestellt wurde; andere Spieltage lassen sie offen", () => {
    const angefragt = frage(spielstand()).gameState;
    expect(verfalleKiKreditAnfragen(angefragt, "matchday-2")).toBe(angefragt);
    const danach = verfalleKiKreditAnfragen(angefragt, "matchday-1");
    expect(danach.seasonState.kiKreditAnfragen![0]).toMatchObject({ status: "verfallen", ergebnis: "anderswo", anderswoVon: "Bank" });
    expect(danach.seasonState.loans).toHaveLength(1);
  });

  it("ohne offene Anfrage kommt dieselbe Referenz zurueck", () => {
    const gs = spielstand();
    expect(verfalleKiKreditAnfragen(gs, "matchday-1")).toBe(gs);
  });

  it("Postfach: offen als Handeln-Meldung mit den Bedingungen, beantwortet unter Erledigt; nur beim Geber, nie beim KI-Team", () => {
    const angefragt = frage(spielstand()).gameState;
    const eingabe = (teamId: string, gs: GameState) => ({
      saveId: "save-1",
      gameState: gs,
      team: gs.teams.find((t) => t.teamId === teamId)!,
      roster: [],
      playerById: new Map(),
      controlMode: "manual",
      createdAt: "2028-01-01T00:00:00.000Z",
    });
    const offen = buildKiKreditAnfrageMeldungen(eingabe(MENSCH, angefragt));
    expect(offen).toHaveLength(1);
    expect(offen[0]).toMatchObject({ status: "open", severity: "info", source: "ki_kredit_anfrage", category: "finance" });
    expect(offen[0]!.targetParams).toMatchObject({ anfrageId: "kka:season-3:C-C", betrag: 20, laufzeit: 3 });
    expect(buildKiKreditAnfrageMeldungen(eingabe(KI, angefragt))).toHaveLength(0);
    const beantwortet = beantworteKiKreditAnfrage(angefragt, "kka:season-3:C-C", "ablehnen", MENSCH).gameState;
    const erledigt = buildKiKreditAnfrageMeldungen(eingabe(MENSCH, beantwortet));
    expect(erledigt[0]).toMatchObject({ status: "done" });
    expect(erledigt[0]!.description).toContain("Du hast abgelehnt");
    expect(kiKreditAnfragenFuerGeber(beantwortet, MENSCH)).toHaveLength(1);
  });
});
