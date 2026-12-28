/**
 * ANGEBOTE ZWISCHEN TEAMS V1 (Stempel `angebotVorgang`, Doku `docs/regeln/angebote.md`): Anlegen mit Reservierung, Antwort der Verkaeufer-KI ohne
 * Wuerfel, Frist der Menschen, Gegenforderung, Ausfuehrung nur im offenen Fenster (Hoechstgebot zuerst, Rueckabwicklung), Rueckweg.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const dienst = vi.hoisted(() => ({
  staat: null as null | { gameState: Record<string, unknown> },
  kaufGeht: true,
  kaeufe: [] as Array<Record<string, unknown>>,
  vorstandFrei: Infinity,
  preis: { ok: true, richtpreis: 10, marktwert: 10, richtpreisNormal: 10, sicht: null } as Record<string, unknown>,
}));

vi.mock("@/lib/finance/vorstand-budgetfreigabe", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  kaufRahmen: () => ({ gedeckelt: Number.isFinite(dienst.vorstandFrei), pflichtKader: 0, abloeseFrei: dienst.vorstandFrei, gehaltFrei: Infinity, grenzeFuer: () => ({ fee: dienst.vorstandFrei, salary: Infinity }) }),
}));
vi.mock("@/lib/market/angebot-preis", () => ({
  verkaeuferPreis: () => dienst.preis,
}));
vi.mock("@/lib/market/transfermarkt-local-service", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  executeLocalTransfermarktSell: (params: { activePlayerId: string; teamId: string }) => {
    const gs = dienst.staat!.gameState as { rosters: Array<{ id: string }> };
    dienst.staat!.gameState = { ...gs, rosters: gs.rosters.filter((r) => r.id !== params.activePlayerId) };
    return { activePlayerRemoved: true, netProceeds: 5 };
  },
  executeLocalTransfermarktBuy: (params: { teamId: string; playerId: string }) => {
    dienst.kaeufe.push({ ...params });
    if (!dienst.kaufGeht) return { activePlayerCreated: false, blockingReasons: ["insufficient_cash"] };
    const gs = dienst.staat!.gameState as { rosters: Array<Record<string, unknown>> };
    dienst.staat!.gameState = { ...gs, rosters: [...gs.rosters, { id: `neu-${params.playerId}`, playerId: params.playerId, teamId: params.teamId, contractLength: 3 }] };
    return { activePlayerCreated: true, purchasePrice: 9 };
  },
}));

import {
  ANGEBOT_BAND_UNTEN,
  ANGEBOT_FRIST_ABSCHLUESSE,
  ANGEBOT_MAX_OFFEN_JE_KAEUFER,
  angebotVorgangAktiv,
  antworteAlsVerkaeufer,
  antworteAufGegenforderung,
  fuehreAngeboteAus,
  legeAngebotAn,
  nimmAngebotZurueck,
  sortiereAngebote,
  verwalteAngebote,
  vorstandAbloeseFrei,
} from "@/lib/market/angebot-vorgang";
import { mitVollzugsTakt } from "@/lib/market/vollzugs-takt";
import { angebotReserviert } from "@/lib/market/angebot-lesen";
import { kaufReserviert } from "@/lib/market/kauf-vormerkung";
import { vormerkUebersicht } from "@/lib/market/vormerk-liste";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
const stempel = (format: "neu" | "alt" = "neu") => ({ seasonId: "season-2", wechsel: [{ ab: null, format }] });

type Opt = { aktuell?: number; angebot?: "neu" | "alt"; angebote?: unknown[]; mensch?: string[]; cashK?: number; rosters?: unknown[] };

function spielstand(opt: Opt = {}) {
  const aktuell = opt.aktuell ?? 4;
  const mensch = new Set(opt.mensch ?? ["M1"]);
  const team = (teamId: string, cash: number) => ({ teamId, name: `Team ${teamId}`, cash, humanControlled: mensch.has(teamId) });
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
      angebotVorgang: stempel(opt.angebot ?? "neu"),
      kaufVormerkungen: [],
      angebote: opt.angebote ?? [],
    },
    rosters: opt.rosters ?? [
      { id: "r-p1", playerId: "p1", teamId: "V1", contractLength: 3 },
      { id: "r-p2", playerId: "p2", teamId: "V1", contractLength: 2 },
      { id: "r-p3", playerId: "p3", teamId: "V1", contractLength: 0 },
      { id: "r-p4", playerId: "p4", teamId: "M1", contractLength: 3 },
    ],
    teams: [team("M1", 100), team("K1", opt.cashK ?? 100), team("V1", 50)],
    players: ["p1", "p2", "p3", "p4"].map((id) => ({ id, name: id, marketValue: 10 })),
    transferHistory: [],
    logs: [],
  } as never;
}

function angebot(id: string, kaeufer: string, betrag: number, extra: Record<string, unknown> = {}) {
  return {
    id,
    seasonId: "season-2",
    anbieterart: "mensch",
    kaeuferTeamId: kaeufer,
    verkaeuferTeamId: "V1",
    playerId: "p1",
    activePlayerId: "r-p1",
    betrag,
    gestelltAm: MD[2],
    status: "offen",
    reserviert: betrag,
    fristAbschluesse: ANGEBOT_FRIST_ABSCHLUESSE,
    ...extra,
  };
}

const liste = (gs: unknown) => (gs as { seasonState: { angebote: Array<{ id: string; status: string; grund?: string; betrag: number; gegenBetrag?: number | null; reserviert: number; fristAbschluesse?: number }> } }).seasonState.angebote;

afterEach(() => {
  delete process.env.OLY_ANGEBOT_VORGANG;
  dienst.kaufGeht = true;
  dienst.vorstandFrei = Infinity;
  dienst.preis = { ok: true, richtpreis: 10, marktwert: 10, richtpreisNormal: 10, sicht: null };
});

describe("Anlegen", () => {
  it("legt ein Angebot an und reserviert den Betrag; kaufReserviert und die Liste Vorgemerkt sehen ihn", () => {
    const r = legeAngebotAn(spielstand(), { kaeuferTeamId: "M1", playerId: "p1", betrag: 12 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.angebot).toMatchObject({ kaeuferTeamId: "M1", verkaeuferTeamId: "V1", activePlayerId: "r-p1", status: "offen", reserviert: 12 });
    expect(angebotReserviert(r.gameState, "M1")).toBe(12);
    expect(kaufReserviert(r.gameState, "M1")).toBe(12);
    const zeilen = vormerkUebersicht(r.gameState, "M1").zeilen;
    expect(zeilen).toHaveLength(1);
    expect(zeilen[0]).toMatchObject({ art: "angebot", angebotId: r.angebot.id, reserviert: 12 });
  });

  it("ABLOESE-RATEN: mit Stempel zaehlt nur Sofortbetrag + Rate dieser Saison (reserviert und Vorstand), ohne Stempel wird alles sofort gerechnet", () => {
    const mitStempel = (gs: any) => ({ ...gs, seasonState: { ...gs.seasonState, abloeseRaten: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } });
    // 12 C, 6 sofort, drei Raten zu 2. ZEITVERSATZ-FIX (21.12.): ausgefuehrt wird erst im Fenster NACH der Mitte, dort faellt die erste Rate in die naechste Saison,
    // also zaehlt schon bei der Antwort nur der Sofortbetrag (6) in dieser Saison, die 6 Raten folgen spaeter.
    const r = legeAngebotAn(mitStempel(spielstand()), { kaeuferTeamId: "M1", playerId: "p1", betrag: 12, raten: 3, sofort: 6 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.angebot).toMatchObject({ betrag: 12, raten: 3, sofort: 6, reserviert: 6 });
    expect(angebotReserviert(r.gameState, "M1")).toBe(6);
    // Der Vorstand gibt 9 frei: 12 auf einmal scheitert, 6 diese Saison passen.
    dienst.vorstandFrei = 9;
    expect(legeAngebotAn(mitStempel(spielstand()), { kaeuferTeamId: "M1", playerId: "p1", betrag: 12 })).toEqual({ ok: false, grund: "vorstand_budget" });
    expect(legeAngebotAn(mitStempel(spielstand()), { kaeuferTeamId: "M1", playerId: "p1", betrag: 12, raten: 3, sofort: 6 }).ok).toBe(true);
    // Ohne Stempel (altes Spiel) gelten die Raten nicht.
    dienst.vorstandFrei = Infinity;
    const alt = legeAngebotAn(spielstand(), { kaeuferTeamId: "M1", playerId: "p1", betrag: 12, raten: 3, sofort: 6 });
    expect(alt.ok && alt.angebot.reserviert).toBe(12);
    expect(alt.ok && alt.angebot.raten).toBeUndefined();
  });

  it("lehnt ab: Regel aus, eigener Spieler, Vertragsende, Budget, zweites Angebot, mehr als drei offene", () => {
    expect(legeAngebotAn(spielstand({ angebot: "alt" }), { kaeuferTeamId: "M1", playerId: "p1", betrag: 5 })).toEqual({ ok: false, grund: "regel_aus" });
    expect(legeAngebotAn(spielstand(), { kaeuferTeamId: "M1", playerId: "p4", betrag: 5 })).toEqual({ ok: false, grund: "eigenes_team" });
    expect(legeAngebotAn(spielstand(), { kaeuferTeamId: "M1", playerId: "p3", betrag: 5 })).toEqual({ ok: false, grund: "vertrag_endet" });
    expect(legeAngebotAn(spielstand(), { kaeuferTeamId: "M1", playerId: "p1", betrag: 0 })).toEqual({ ok: false, grund: "betrag_ungueltig" });
    expect(legeAngebotAn(spielstand(), { kaeuferTeamId: "M1", playerId: "p1", betrag: 500 })).toEqual({ ok: false, grund: "betrag_zu_hoch" });
    expect(legeAngebotAn(spielstand({ cashK: 8 }), { kaeuferTeamId: "K1", playerId: "p1", betrag: 9 })).toEqual({ ok: false, grund: "budget_reicht_nicht" });
    const eins = legeAngebotAn(spielstand(), { kaeuferTeamId: "M1", playerId: "p1", betrag: 10 });
    if (!eins.ok) throw new Error("erwartet ok");
    expect(legeAngebotAn(eins.gameState, { kaeuferTeamId: "M1", playerId: "p1", betrag: 11 })).toEqual({ ok: false, grund: "schon_offen_fuer_spieler" });
    expect(ANGEBOT_MAX_OFFEN_JE_KAEUFER).toBe(3);
  });

  it("Budget zaehlt Reserviertes mit: ein zweites Angebot muss in Kasse minus Reservierung passen", () => {
    const gs = spielstand({ cashK: 20 });
    const eins = legeAngebotAn(gs, { kaeuferTeamId: "K1", playerId: "p1", betrag: 15 });
    if (!eins.ok) throw new Error("erwartet ok");
    expect(legeAngebotAn(eins.gameState, { kaeuferTeamId: "K1", playerId: "p2", betrag: 6 })).toEqual({ ok: false, grund: "budget_reicht_nicht" });
    expect(legeAngebotAn(eins.gameState, { kaeuferTeamId: "K1", playerId: "p2", betrag: 5 }).ok).toBe(true);
  });

  it("der Vorstand sperrt: ein Gebot ueber dem freien Investitionstopf wird gar nicht erst angelegt", () => {
    dienst.vorstandFrei = 6;
    const zu = legeAngebotAn(spielstand(), { kaeuferTeamId: "M1", playerId: "p1", betrag: 8 });
    expect(zu.ok).toBe(false);
    if (!zu.ok) expect(zu.grund).toBe("vorstand_budget");
    expect(legeAngebotAn(spielstand(), { kaeuferTeamId: "M1", playerId: "p1", betrag: 5 }).ok).toBe(true);
  });

  it("Zuruecknehmen gibt das Geld frei; fremde und erledigte Angebote nicht", () => {
    const gs = spielstand({ angebote: [angebot("a1", "M1", 12)] });
    expect(nimmAngebotZurueck(gs, "K1", "a1")).toEqual({ ok: false, grund: "nicht_dein_angebot" });
    const r = nimmAngebotZurueck(gs, "M1", "a1");
    if (!r.ok) throw new Error("erwartet ok");
    expect(liste(r.gameState)[0]).toMatchObject({ status: "zurueckgenommen", reserviert: 0 });
    expect(angebotReserviert(r.gameState, "M1")).toBe(0);
    expect(nimmAngebotZurueck(r.gameState, "M1", "a1")).toEqual({ ok: false, grund: "nicht_mehr_offen" });
  });
});

describe("Antwort der Verkaeufer-KI (ohne Wuerfel)", () => {
  it("Gebot ab Richtpreis wird angenommen", () => {
    const neu = verwalteAngebote(spielstand({ angebote: [angebot("a1", "M1", 10)] }), { abschluss: true });
    expect(liste(neu)[0]).toMatchObject({ status: "angenommen", reserviert: 10 });
  });

  it("Transferliste: ein Gebot auf oder ueber dem Wunschpreis wird angenommen, auch unter dem Richtpreis", () => {
    const gelistet = (wunschpreis: number | null) => {
      const gs = spielstand({ angebote: [angebot("a1", "M1", 8)] }) as any;
      return {
        ...gs,
        seasonState: {
          ...gs.seasonState,
          transferlisteRegel: stempel(),
          transferliste: [{ id: "tl", teamId: "V1", activePlayerId: "r-p1", playerId: "p1", seasonId: "season-2", seit: null, quelle: "mensch", wunschpreis }],
        },
      } as never;
    };
    expect(liste(verwalteAngebote(gelistet(8), { abschluss: true }))[0]).toMatchObject({ status: "angenommen" });
    // Ohne Wunschpreis darueber bleibt es beim Feilschen.
    expect(liste(verwalteAngebote(gelistet(12), { abschluss: true }))[0]!.status).not.toBe("angenommen");
  });

  it("im Band darunter kommt eine Gegenforderung in Hoehe des Richtpreises, darunter eine Absage", () => {
    const band = verwalteAngebote(spielstand({ angebote: [angebot("a1", "M1", 10 * ANGEBOT_BAND_UNTEN)] }), { abschluss: true });
    expect(liste(band)[0]).toMatchObject({ status: "gegenforderung", gegenBetrag: 10 });
    const zuwenig = verwalteAngebote(spielstand({ angebote: [angebot("a1", "M1", 7)] }), { abschluss: true });
    expect(liste(zuwenig)[0]).toMatchObject({ status: "abgelehnt", grund: "zu_niedrig", reserviert: 0 });
  });

  it("nicht zu haben und Mindestkader sind Absagen mit Grund", () => {
    dienst.preis = { ok: false, grund: "nicht_zu_haben", detail: "einziger auf diesem Niveau" };
    expect(liste(verwalteAngebote(spielstand({ angebote: [angebot("a1", "M1", 50)] }), { abschluss: true }))[0]).toMatchObject({ status: "abgelehnt", grund: "nicht_zu_haben" });
    dienst.preis = { ok: false, grund: "kader_am_minimum" };
    expect(liste(verwalteAngebote(spielstand({ angebote: [angebot("a1", "M1", 50)] }), { abschluss: true }))[0]).toMatchObject({ status: "abgelehnt", grund: "kader_am_minimum" });
  });

  it("ist der Spieler nicht mehr beim Verkaeufer, verfaellt das Angebot", () => {
    const gs = spielstand({ angebote: [angebot("a1", "M1", 12)], rosters: [{ id: "r-p4", playerId: "p4", teamId: "M1", contractLength: 3 }] });
    expect(liste(verwalteAngebote(gs, { abschluss: false }))[0]).toMatchObject({ status: "verfallen", grund: "spieler_nicht_mehr_im_kader", reserviert: 0 });
  });

  it("dieselbe Eingabe, dasselbe Ergebnis; ohne Vorgaenge dieselbe Referenz", () => {
    const gs = spielstand({ angebote: [angebot("a1", "M1", 9)] });
    expect(JSON.stringify(verwalteAngebote(gs, { abschluss: true }))).toBe(JSON.stringify(verwalteAngebote(gs, { abschluss: true })));
    const leer = spielstand();
    expect(verwalteAngebote(leer, { abschluss: true })).toBe(leer);
  });
});

describe("ABLOESE-RATEN: die Verkaeufer-KI bewertet Raten (Football-Manager-Logik)", () => {
  const mitRatenRegel = (gs: any, cashV1?: number) => ({
    ...gs,
    seasonState: { ...gs.seasonState, abloeseRaten: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } },
    teams: cashV1 == null ? gs.teams : gs.teams.map((t: any) => (t.teamId === "V1" ? { ...t, cash: cashV1 } : t)),
  });
  const ratenAngebot = (betrag: number, sofort: number, raten: number) => angebot("a1", "M1", betrag, { raten, sofort, reserviert: 0 });

  it("Raten mit Aufschlag im Band: Gegenforderung mit gleichem Sofortbetrag und gleicher Ratenzahl, aber hoeherer Gesamtforderung", () => {
    const neu = verwalteAngebote(mitRatenRegel(spielstand({ angebote: [ratenAngebot(10.5, 3, 4)] })), { abschluss: true });
    const e = liste(neu)[0] as Record<string, unknown>;
    expect(e).toMatchObject({ status: "gegenforderung", gegenSofort: 3, gegenRaten: 4 });
    expect(e.gegenBetrag as number).toBeGreaterThan(10.5);
  });

  it("Geldnot des Verkaeufers: er besteht auf Sofortzahlung zum Richtpreis", () => {
    const neu = verwalteAngebote(mitRatenRegel(spielstand({ angebote: [ratenAngebot(14, 0, 4)] }), 0), { abschluss: true });
    expect(liste(neu)[0]).toMatchObject({ status: "gegenforderung", gegenBetrag: 10, gegenSofort: 10, gegenRaten: 0 });
  });

  it("genug Sofortgeld wird auch bei Raten angenommen; ohne Raten-Regel zaehlt der ganze Betrag als Sofortgeld", () => {
    expect(liste(verwalteAngebote(mitRatenRegel(spielstand({ angebote: [ratenAngebot(14, 10, 2)] })), { abschluss: true }))[0]).toMatchObject({ status: "angenommen" });
    expect(liste(verwalteAngebote(spielstand({ angebote: [ratenAngebot(10.5, 3, 4)] }), { abschluss: true }))[0]).toMatchObject({ status: "angenommen" });
  });

  it("der Kaeufer nimmt die Gegenforderung an: neue Zahlweise (hier „alles sofort“), Reservierung nach der neuen Zahlweise", () => {
    const gs = mitRatenRegel(
      spielstand({ angebote: [angebot("a1", "K1", 12, { raten: 4, sofort: 0, status: "gegenforderung", gegenBetrag: 10, gegenSofort: 10, gegenRaten: 0, reserviert: 3 })] }),
    );
    const r = antworteAufGegenforderung(gs, "K1", "a1", "annehmen");
    if (!r.ok) throw new Error("erwartet ok");
    expect(liste(r.gameState)[0]).toMatchObject({ status: "angenommen", betrag: 10, reserviert: 10, raten: null, sofort: null, gegenRaten: null });
  });

  it("die Gegenforderung eines Menschen behaelt die Zahlweise des Gebots", () => {
    const gs = mitRatenRegel(spielstand({ mensch: ["M1", "V1"], angebote: [ratenAngebot(11, 3, 4)] }));
    const r = antworteAlsVerkaeufer(gs, "V1", "a1", { art: "gegenfordern", betrag: 13 });
    if (!r.ok) throw new Error("erwartet ok");
    expect(liste(r.gameState)[0]).toMatchObject({ status: "gegenforderung", gegenBetrag: 13, gegenSofort: 3, gegenRaten: 4 });
  });
});

describe("Mensch als Verkaeufer", () => {
  const menschV = { mensch: ["M1", "V1"] };

  it("das Angebot bleibt offen, die Frist laeuft nur im Abschluss und verfaellt nach zwei Abschluessen", () => {
    const gs = spielstand({ ...menschV, angebote: [angebot("a1", "M1", 12)] });
    expect(verwalteAngebote(gs, { abschluss: false })).toBe(gs);
    const eins = verwalteAngebote(gs, { abschluss: true });
    expect(liste(eins)[0]).toMatchObject({ status: "offen", fristAbschluesse: 1 });
    const zwei = verwalteAngebote(eins, { abschluss: true });
    expect(liste(zwei)[0]).toMatchObject({ status: "verfallen", grund: "keine_antwort", reserviert: 0 });
  });

  it("annehmen, ablehnen und gegenfordern (nur ueber dem Gebot) gehen nur dem eigenen Team", () => {
    const gs = spielstand({ ...menschV, angebote: [angebot("a1", "K1", 12)] });
    expect(antworteAlsVerkaeufer(gs, "K1", "a1", { art: "annehmen" })).toEqual({ ok: false, grund: "nicht_dein_angebot" });
    const ja = antworteAlsVerkaeufer(gs, "V1", "a1", { art: "annehmen" });
    if (!ja.ok) throw new Error("erwartet ok");
    expect(liste(ja.gameState)[0]!.status).toBe("angenommen");
    expect(antworteAlsVerkaeufer(ja.gameState, "V1", "a1", { art: "ablehnen" })).toEqual({ ok: false, grund: "nicht_mehr_offen" });
    expect(antworteAlsVerkaeufer(gs, "V1", "a1", { art: "gegenfordern", betrag: 11 })).toEqual({ ok: false, grund: "betrag_ungueltig" });
    const gegen = antworteAlsVerkaeufer(gs, "V1", "a1", { art: "gegenfordern", betrag: 15 });
    if (!gegen.ok) throw new Error("erwartet ok");
    expect(liste(gegen.gameState)[0]).toMatchObject({ status: "gegenforderung", gegenBetrag: 15, fristAbschluesse: ANGEBOT_FRIST_ABSCHLUESSE });
  });

  it("delegiert der Mensch seine Transfers an die KI, antwortet die KI fuer ihn", () => {
    const gs = spielstand({ ...menschV, angebote: [angebot("a1", "K1", 10)] }) as unknown as { seasonState: Record<string, unknown> };
    gs.seasonState.teamControlSettings = { V1: { teamId: "V1", controlMode: "manual", ownerId: null, delegation: { stufe: "teilweise", bereiche: { transfers: "ki" } } } };
    const neu = verwalteAngebote(gs as never, { abschluss: false });
    expect(liste(neu)[0]!.status).toBe("angenommen");
    // Ohne Delegation bleibt dasselbe Angebot beim Menschen liegen.
    const ohne = spielstand({ ...menschV, angebote: [angebot("a1", "K1", 10)] });
    expect(liste(verwalteAngebote(ohne, { abschluss: false }))[0]!.status).toBe("offen");
  });
});

describe("Gegenforderung beantworten (Kaeufer)", () => {
  const mitGegen = (cash = 100) =>
    spielstand({ cashK: cash, angebote: [angebot("a1", "K1", 10, { status: "gegenforderung", gegenBetrag: 14 })] });

  it("annehmen setzt den Betrag auf die Gegenforderung und reserviert ihn, wenn das Budget reicht", () => {
    const r = antworteAufGegenforderung(mitGegen(), "K1", "a1", "annehmen");
    if (!r.ok) throw new Error("erwartet ok");
    expect(liste(r.gameState)[0]).toMatchObject({ status: "angenommen", betrag: 14, reserviert: 14, gegenBetrag: null });
    expect(antworteAufGegenforderung(mitGegen(12), "K1", "a1", "annehmen")).toEqual({ ok: false, grund: "budget_reicht_nicht" });
  });

  it("ablehnen beendet den Vorgang und gibt das Geld frei", () => {
    const r = antworteAufGegenforderung(mitGegen(), "K1", "a1", "ablehnen");
    if (!r.ok) throw new Error("erwartet ok");
    expect(liste(r.gameState)[0]).toMatchObject({ status: "abgelehnt", reserviert: 0 });
  });
});

describe("Ausfuehrung im Fenster", () => {
  function lauf(gs: unknown, abschluss = false) {
    const staat = { gameState: gs as Record<string, unknown> };
    dienst.staat = staat;
    const persistence = {
      getSaveById: () => ({ saveId: "s", status: "active", gameState: staat.gameState }),
      saveSingleplayerState: (_id: string, neu: Record<string, unknown>) => {
        staat.gameState = neu;
      },
    };
    const ergebnisse = fuehreAngeboteAus({ saveId: "s", persistence: persistence as never, abschluss });
    return { ergebnisse, nachher: staat.gameState as unknown as { rosters: Array<{ teamId: string; playerId: string }>; logs: Array<{ message: string }> } };
  }

  it("Vollzugs-Takt: ein weiteres reines KI-Geschäft wartet bis zum nächsten Schritt, ein Mensch wartet nie", () => {
    const ki = (id: string, playerId: string) => angebot(id, "K1", 12, { anbieterart: "ki", status: "angenommen", playerId, activePlayerId: `r-${playerId}` });
    const gs = spielstand({ aktuell: 11, angebote: [ki("a1", "p1"), ki("a2", "p2"), angebot("a3", "M1", 12, { status: "angenommen", playerId: "p3", activePlayerId: "r-p3" })] });
    const { ergebnisse, nachher } = mitVollzugsTakt(2, () => lauf(gs));
    expect(ergebnisse.filter((e) => e.angebotId !== "a3").map((e) => e.ergebnis)).toEqual(["ausgefuehrt"]);
    expect(ergebnisse.some((e) => e.angebotId === "a3")).toBe(true);
    expect(liste(nachher).filter((a) => a.status === "angenommen")).toHaveLength(1);
    expect(mitVollzugsTakt(null, () => lauf(nachher)).ergebnisse.map((e) => e.ergebnis)).toEqual(["ausgefuehrt"]);
  });

  it("ausserhalb des Fensters wird beantwortet, aber nichts gebucht", () => {
    const { ergebnisse, nachher } = lauf(spielstand({ aktuell: 4, angebote: [angebot("a1", "M1", 12)] }), true);
    expect(ergebnisse).toEqual([]);
    expect(liste(nachher)[0]!.status).toBe("angenommen");
    expect(nachher.rosters.find((r) => r.playerId === "p1")!.teamId).toBe("V1");
  });

  it("im offenen Fenster gewinnt das Hoechstgebot, der Verlierer faellt mit Grund weg, Verlauf nennt den Menschen", () => {
    const gs = spielstand({ aktuell: 11, angebote: [angebot("a1", "K1", 11, { anbieterart: "ki" }), angebot("a2", "M1", 14)] });
    const { ergebnisse, nachher } = lauf(gs, true);
    expect(ergebnisse.map((e) => [e.angebotId, e.ergebnis, e.grund])).toEqual([
      ["a2", "ausgefuehrt", undefined],
      ["a1", "gescheitert", "ueberboten"],
    ]);
    expect(nachher.rosters.find((r) => r.playerId === "p1")!.teamId).toBe("M1");
    expect(liste(nachher).map((a) => [a.id, a.status, a.reserviert])).toEqual([
      ["a1", "gescheitert", 0],
      ["a2", "ausgefuehrt", 0],
    ]);
    expect(nachher.logs.map((l) => l.message).join(" ")).toContain("Team M1");
  });

  it("der Kauf ist als Klubkauf mit Abloese gekennzeichnet (kein Handgeld obendrauf, `handgeldNurFrei`)", () => {
    dienst.kaeufe = [];
    lauf(spielstand({ aktuell: 11, angebote: [angebot("a1", "M1", 14)] }), true);
    expect(dienst.kaeufe).toHaveLength(1);
    expect(dienst.kaeufe[0]).toMatchObject({ purchasePriceOverride: 14, klubAbloese: true });
  });

  it("geht der Kauf nicht, wird der Verkauf zurueckgenommen und der Vorgang scheitert mit Grund", () => {
    dienst.kaufGeht = false;
    const gs = spielstand({ aktuell: 11, angebote: [angebot("a1", "M1", 14)] });
    const { ergebnisse, nachher } = lauf(gs, true);
    expect(ergebnisse).toEqual([{ angebotId: "a1", ergebnis: "gescheitert", grund: "budget_reicht_nicht" }]);
    expect(liste(nachher)[0]).toMatchObject({ status: "gescheitert", grund: "budget_reicht_nicht", reserviert: 0 });
    // Der Verkauf wurde zurueckgenommen: der Stand vor der Buchung ist wieder da.
    expect((nachher as unknown as { rosters: Array<{ playerId: string; teamId: string }> }).rosters.find((r) => r.playerId === "p1")!.teamId).toBe("V1");
  });

  it("Rueckweg alt: keine Regel, nichts passiert", () => {
    const gs = spielstand({ aktuell: 11, angebot: "alt", angebote: [angebot("a1", "M1", 14)] });
    expect(angebotVorgangAktiv(gs)).toBe(false);
    const { ergebnisse, nachher } = lauf(gs, true);
    expect(ergebnisse).toEqual([]);
    expect(nachher.rosters.find((r) => r.playerId === "p1")!.teamId).toBe("V1");
  });

  it("sortiert Hoechstgebot zuerst, bei Gleichstand der Mensch vor der KI", () => {
    const a = (id: string, betrag: number, art: "mensch" | "ki") => angebot(id, "M1", betrag, { anbieterart: art });
    expect(sortiereAngebote([a("x", 10, "ki"), a("y", 12, "ki"), a("z", 10, "mensch")] as never).map((e) => e.id)).toEqual(["y", "z", "x"]);
  });
});

describe("VERKAEUFER_WICHTIGKEIT: der KI-Verkaeufer haelt wichtige Spieler fester", () => {
  const mitStempeln = (gs: any, wichtigkeit: boolean) => ({
    ...gs,
    seasonState: {
      ...gs.seasonState,
      mehrWechsel: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      ...(wichtigkeit ? { verkaeuferWichtigkeit: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } : {}),
    },
    // Kader ueber dem Mindestkader, sonst gibt es keine Annahme "klar ueber Marktwert".
    rosters: [...gs.rosters, ...Array.from({ length: 14 }, (_, i) => ({ id: `r-f${i}`, playerId: `f${i}`, teamId: "V1", contractLength: 2 }))],
  });
  // 16 C fuer 10 C Marktwert: ueber 1,2 x Marktwert, aber unter dem Preis, den ein Leistungstraeger kostet.
  const gebot = () => angebot("a1", "K1", 16, { anbieterart: "ki" });
  const teuer = { ok: true, richtpreis: 40, marktwert: 10, richtpreisNormal: 25, sicht: null, wichtigkeit: { stufe: "leistungstraeger", punktwert: 0.9, faktor: 1.6, satz: "Er ist unser Leistungsträger." } };

  it("ohne Regel nimmt er ein Gebot klar ueber Marktwert an, mit Regel nicht und sagt warum", () => {
    dienst.preis = teuer;
    expect(liste(verwalteAngebote(mitStempeln(spielstand({ angebote: [gebot()] }), false), { abschluss: false }))[0]!.status).toBe("angenommen");
    const neu = liste(verwalteAngebote(mitStempeln(spielstand({ angebote: [gebot()] }), true), { abschluss: false }))[0]! as { status: string; verkaeuferWichtigkeitSatz?: string };
    expect(neu.status).not.toBe("angenommen");
    expect(neu.verkaeuferWichtigkeitSatz).toBe("Er ist unser Leistungsträger.");
  });

  it("ist das Gebot hoch genug, gibt er auch den Leistungstraeger ab", () => {
    dienst.preis = teuer;
    const gs = mitStempeln(spielstand({ angebote: [angebot("a1", "K1", 40, { anbieterart: "ki" })] }), true);
    expect(liste(verwalteAngebote(gs, { abschluss: false }))[0]!.status).toBe("angenommen");
  });
});

describe("Angebote: was der Vorstand für die Ablöse freigibt (Anzeige am Tisch)", () => {
  afterEach(() => {
    dienst.vorstandFrei = Infinity;
  });

  it("ohne Deckel nichts anzuzeigen, mit Deckel die Grenze der Anlege-Prüfung", () => {
    expect(vorstandAbloeseFrei(spielstand() as never, "M1")).toBeNull();
    dienst.vorstandFrei = 7.8;
    expect(vorstandAbloeseFrei(spielstand() as never, "M1")).toBe(7.8);
    expect(legeAngebotAn(spielstand() as never, { kaeuferTeamId: "M1", playerId: "p1", betrag: 8 })).toMatchObject({ ok: false, grund: "vorstand_budget" });
  });
});
