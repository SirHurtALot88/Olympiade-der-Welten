/**
 * VERHANDLUNG-KLAUSELN (S8, 21.12., Stempel `verhandlungKlauseln`, Doku `docs/regeln/verhandlung-klauseln.md`): Forderungen des Spielers im Gespraech (Ausstiegsklausel nur bei staerkerer
 * Herkunft, Einsatzpraemie), Gehaltsfaktor, Wirkung nach dem Wechsel (Klausel am Kadereintrag, Praemie als Vertrag), Ausloesung der Klausel ohne Verhandlung. Zahlen sind Vorschlaege.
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

import { AUSSTIEG, ausstiegBetragAus, ausstiegRabatt, ausstiegVielfachesBegrenzen } from "@/lib/market/klauseln";
import { pronomen } from "@/lib/text/pronomen";
import { rollenNameFuer } from "@/lib/market/kaderrolle";
import { ausstiegBasisFuer, ausstiegBetragFuer, ausstiegGilt, forderungSatz, herkunftStaerker, klauselFaktor, mitGewaehrterForderung, praemieJeEinsatz, SPIELER_KLAUSELN, spielerForderungFuer } from "@/lib/market/spieler-klauseln";

function mitLigen(gs: GS, ligen: Record<string, string> | null): GS {
  const g = gs as unknown as { seasonState: Record<string, unknown> };
  return { ...(gs as object), seasonState: { ...g.seasonState, ...(ligen ? { leagueByTeamId: ligen } : {}) } } as never;
}

/** Sucht einen Spieler, bei dem die gewuenschte Forderung herauskommt (die Wahl ist ein stabiler Hash, kein Wuerfel). */
function findeForderung(art: "ausstieg" | "praemie" | null, ligen: Record<string, string> | null, traits: string[] = []) {
  for (let i = 0; i < 400; i += 1) {
    const base = spielstand() as unknown as { players: Array<Record<string, unknown>> };
    const gs = mitLigen({ ...(base as object), players: base.players.map((p) => (p.id === "p1" ? { ...p, id: `p1-${i}`, traitsPositive: traits } : p)) } as never, ligen);
    const rosters = (gs as unknown as { rosters: Array<Record<string, unknown>> }).rosters.map((r) => (r.playerId === "p1" ? { ...r, playerId: `p1-${i}` } : r));
    const mit = { ...(gs as object), rosters } as never as GS;
    const f = spielerForderungFuer(mit, `p1-${i}`, "M1", "V1");
    if ((f?.art ?? null) === art) return { gs: mit, id: `p1-${i}`, f };
  }
  throw new Error(`keine Forderung ${art} gefunden`);
}

describe("Spieler-Forderung: wer was fordert", () => {
  it("Ausstiegsklausel nur bei staerkerer Herkunft (Liga 1 nach Liga 2), sonst nie", () => {
    let ausstiege = 0;
    for (let i = 0; i < 200; i += 1) {
      const gs = mitLigen(spielstand(), { V1: "liga2", M1: "liga2" });
      const f = spielerForderungFuer({ ...(gs as object), players: (gs as unknown as { players: unknown[] }).players.map((p) => ((p as { id: string }).id === "p1" ? { ...(p as object), id: `x${i}` } : p)) } as never, `x${i}`, "M1", "V1");
      if (f?.art === "ausstieg") ausstiege += 1;
    }
    expect(ausstiege).toBe(0);
    expect(herkunftStaerker(mitLigen(spielstand(), { V1: "liga1", M1: "liga2" }), "V1", "M1")).toBe(true);
    expect(herkunftStaerker(mitLigen(spielstand(), { V1: "liga2", M1: "liga1" }), "V1", "M1")).toBe(false);
    expect(findeForderung("ausstieg", { V1: "liga1", M1: "liga2" }).f?.art).toBe("ausstieg");
  });

  it("ohne Liga-Split zaehlt die Staerke der besten sechs; der Verkaeufer mit mehr als 1,2-fach ist die staerkere Herkunft", () => {
    const gs = spielstand() as unknown as { players: Array<Record<string, unknown>>; rosters: Array<Record<string, unknown>> };
    // V1 hat nur Pia (25); M1 hat vier Spieler (zusammen mehr): nicht staerker.
    expect(herkunftStaerker(gs as never, "V1", "M1")).toBe(false);
    expect(herkunftStaerker(gs as never, "M1", "V1")).toBe(true);
  });

  it("hoechstens eine Forderung, und die Forderung ist stabil (gleiche Frage, gleiche Antwort)", () => {
    const { gs, id } = findeForderung("praemie", null);
    const a = spielerForderungFuer(gs, id, "M1", "V1");
    const b = spielerForderungFuer(gs, id, "M1", "V1");
    expect(a).toEqual(b);
    expect(a?.art).toBe("praemie");
  });

  it("Traits erhoehen die Chance: Soeldner und Ehrgeizige fordern deutlich oefter", () => {
    const zaehle = (traits: string[]) => {
      let n = 0;
      for (let i = 0; i < 200; i += 1) {
        const base = spielstand() as unknown as { players: Array<Record<string, unknown>>; rosters: Array<Record<string, unknown>> };
        const gs = {
          ...(base as object),
          players: base.players.map((p) => (p.id === "p1" ? { ...p, id: `t${i}`, traitsPositive: traits } : p)),
          rosters: base.rosters.map((r) => (r.playerId === "p1" ? { ...r, playerId: `t${i}` } : r)),
        } as never;
        if (spielerForderungFuer(gs, `t${i}`, "M1", "V1")) n += 1;
      }
      return n;
    };
    expect(zaehle(["mercenary"])).toBeGreaterThan(zaehle([]));
  });

  it("Gehaltsfaktor: gewaehrt unter 1, abgelehnt 4 bis 8 % darueber, ohne Forderung 1", () => {
    const { f } = findeForderung("praemie", null);
    expect(klauselFaktor(f, true)).toBeCloseTo(1 - SPIELER_KLAUSELN.rabatt, 5);
    const ab = klauselFaktor(f, false);
    expect(ab).toBeGreaterThanOrEqual(1 + SPIELER_KLAUSELN.aufschlagMin - 1e-9);
    expect(ab).toBeLessThanOrEqual(1 + SPIELER_KLAUSELN.aufschlagMin + SPIELER_KLAUSELN.aufschlagSpanne + 1e-9);
    expect(klauselFaktor(null, true)).toBe(1);
    expect(klauselFaktor(null, false)).toBe(1);
  });

  it("Praemie je Einsatz ist ein Anteil seines Gehalts, mindestens 0,05 C; der Satz nennt den Klauselbetrag", () => {
    expect(praemieJeEinsatz(10)).toBeCloseTo(0.05, 2);
    expect(praemieJeEinsatz(40)).toBeCloseTo(0.2, 2);
    expect(praemieJeEinsatz(1)).toBe(SPIELER_KLAUSELN.praemieMin);
    const { f, gs, id } = findeForderung("ausstieg", { V1: "liga1", M1: "liga2" });
    const player = (gs as unknown as { players: Array<{ id: string }> }).players.find((p) => p.id === id)!;
    expect(f?.ausstiegBasis).toBe(ausstiegBasisFuer(gs, player as never, null));
    expect(forderungSatz(f!, 2, pronomen("f"))).toContain("Sie ");
    expect(forderungSatz(f!, 2, pronomen("m"))).toContain("Er ");
    expect(forderungSatz(f!, 2, pronomen("f"))).not.toMatch(/\b(Er|er|ihn|seinen)\b/);
    const pr = findeForderung("praemie", null).f!;
    expect(forderungSatz(pr, 2, pronomen("f"))).toContain("ihren Platz");
    expect(forderungSatz(pr, 2, pronomen("m"))).toContain("seinen Platz");
  });
});

describe("Ausstiegsklausel: Hoehe", () => {
  it("liegt immer ueber Marktwert und gezahlter Abloese (mindestens das 1,3-fache der groesseren Zahl), sein Wunsch 1,3 bis 2,0", () => {
    const { f, gs, id } = findeForderung("ausstieg", { V1: "liga1", M1: "liga2" });
    const player = (gs as unknown as { players: Array<{ id: string }> }).players.find((p) => p.id === id)!;
    const mw = ausstiegBasisFuer(gs, player as never, null);
    // Wird mehr als der Marktwert gezahlt, zaehlt die Abloese.
    const teuer = spielerForderungFuer(gs, id, "M1", "V1", mw * 3)!;
    expect(teuer.ausstiegBasis).toBe(mw * 3);
    expect(f!.ausstiegWunsch!).toBeGreaterThanOrEqual(AUSSTIEG.vielfachesMin);
    expect(f!.ausstiegWunsch!).toBeLessThanOrEqual(AUSSTIEG.vielfachesMax);
    for (const v of [1.3, 1.6, 2]) expect(ausstiegBetragFuer(teuer, v)).toBeGreaterThanOrEqual(mw * 3 * 1.3 - 0.5);
    expect(ausstiegBetragFuer(teuer, 0.5)).toBe(ausstiegBetragAus(mw * 3, 1.3));
    expect(ausstiegVielfachesBegrenzen(9, 1.5)).toBe(2);
    expect(ausstiegVielfachesBegrenzen(null, 1.5)).toBe(1.5);
  });

  it("die Verhandlung ueber die Hoehe: ueber seinem Wunsch mehr Rabatt, darunter weniger, nie negativ", () => {
    expect(ausstiegRabatt(1.6, 1.6)).toBeCloseTo(AUSSTIEG.rabatt, 5);
    expect(ausstiegRabatt(1.9, 1.6)).toBeGreaterThan(ausstiegRabatt(1.6, 1.6));
    expect(ausstiegRabatt(1.4, 1.6)).toBeLessThan(ausstiegRabatt(1.6, 1.6));
    expect(ausstiegRabatt(1.3, 2)).toBe(0);
    expect(ausstiegRabatt(2, 1.3)).toBeLessThanOrEqual(AUSSTIEG.rabattMax);
    const { f } = findeForderung("ausstieg", { V1: "liga1", M1: "liga2" });
    expect(klauselFaktor(f, true, 2)).toBeLessThanOrEqual(klauselFaktor(f, true, f!.ausstiegWunsch));
    expect(klauselFaktor(f, true, 1.3)).toBeGreaterThanOrEqual(klauselFaktor(f, true, f!.ausstiegWunsch));
  });

  it("Rollenname nach Geschlecht: Stammspielerin, Star bleibt", () => {
    expect(rollenNameFuer("Stammspieler", "f")).toBe("Stammspielerin");
    expect(rollenNameFuer("Schlüsselspieler", { gender: "f" })).toBe("Schlüsselspielerin");
    expect(rollenNameFuer("Stammspieler", "m")).toBe("Stammspieler");
    expect(rollenNameFuer("Star", "f")).toBe("Star");
  });
});

describe("Spieler-Forderung: Wirkung nach dem Wechsel", () => {
  it("Ausstiegsklausel steht am Kadereintrag des neuen Klubs, Praemie als Vertrag des Kaeufers", () => {
    const a = findeForderung("ausstieg", { V1: "liga1", M1: "liga2" });
    const rosters = (a.gs as unknown as { rosters: Array<Record<string, unknown>> }).rosters.map((r) => (r.playerId === a.id ? { ...r, teamId: "M1" } : r));
    const nach = mitGewaehrterForderung({ ...(a.gs as object), rosters } as never, { angebotId: "a1", playerId: a.id, kaeuferTeamId: "M1", forderung: a.f!, gehalt: 3 }) as unknown as { rosters: Array<{ playerId: string; ausstiegsKlausel?: { betrag: number } }> };
    const eintrag = nach.rosters.find((r) => r.playerId === a.id)!;
    expect(eintrag.ausstiegsKlausel?.betrag).toBe(ausstiegBetragFuer(a.f!));
    expect(ausstiegGilt(a.gs, eintrag as never)).toBe(true);
    expect(ausstiegGilt(a.gs, { ausstiegsKlausel: { betrag: 5, bisSaisonNr: 0, seasonId: "season-2" } })).toBe(false);

    const p = findeForderung("praemie", null);
    const mit = asGs(mitGewaehrterForderung(p.gs, { angebotId: "a2", playerId: p.id, kaeuferTeamId: "M1", forderung: p.f!, gehalt: 20 }));
    const v = mit.seasonState.klauselVertraege!.find((x) => x.id === "praemie:a2")!;
    expect(v.art).toBe("einsatz_praemie");
    expect(v.zahlerTeamId).toBe("M1");
    expect(v.einsaetze).toBe(SPIELER_KLAUSELN.praemieEinsaetze);
    expect(v.betrag).toBeCloseTo(0.1, 2);
  });

  it("die Einsatzpraemie wird je Einsatz vom Kaeufer bezahlt, hoechstens fuer die ersten 10", () => {
    const p = findeForderung("praemie", null);
    const mit = mitGewaehrterForderung(p.gs, { angebotId: "a2", playerId: p.id, kaeuferTeamId: "M1", forderung: p.f!, gehalt: 20 });
    const rosters = (mit as unknown as { rosters: Array<Record<string, unknown>> }).rosters.map((r) => (r.playerId === p.id ? { ...r, teamId: "M1" } : r));
    const bereit = { ...(mit as object), rosters } as never;
    dienst.einsaetze[p.id] = 0;
    const erster = bucheKlauseln(bereit, MD[3]);
    dienst.einsaetze[p.id] = 14;
    const zweiter = asGs(bucheKlauseln(erster, MD[4]));
    const kasse = zweiter.teams.find((t) => t.teamId === "M1")!.cash;
    expect(kasse).toBeCloseTo(100 - 10 * 0.1, 2);
    const v = zweiter.seasonState.klauselVertraege!.find((x) => x.id === "praemie:a2")!;
    expect(v.erledigt).toBe(true);
  });
});

describe("Ausstiegsklausel: Wechsel ohne Verhandlung", () => {
  const mitKlausel = (betrag: number, bisSaisonNr = 99, klauseln: "neu" | "alt" = "neu") => {
    const gs = spielstand({ klauseln });
    const g = gs as unknown as { rosters: Array<Record<string, unknown>> };
    return { ...(gs as object), rosters: g.rosters.map((r) => (r.playerId === "p1" ? { ...r, ausstiegsKlausel: { betrag, bisSaisonNr, seasonId: "season-2" } } : r)) } as never as GS;
  };

  it("bietet der Kaeufer mindestens die Klausel (alles sofort), ist das Angebot sofort angenommen", () => {
    const erg = legeAngebotAn(mitKlausel(12), { kaeuferTeamId: "M1", playerId: "p1", betrag: 12 });
    expect(erg.ok).toBe(true);
    if (!erg.ok) return;
    expect(erg.angebot.status).toBe("angenommen");
    expect(erg.angebot.ausstieg).toBe(true);
  });

  it("unter der Klausel, mit Raten oder nach Ablauf bleibt es ein normales offenes Angebot", () => {
    const unter = legeAngebotAn(mitKlausel(12), { kaeuferTeamId: "M1", playerId: "p1", betrag: 11.5 });
    expect(unter.ok && unter.angebot.status).toBe("offen");
    const abgelaufen = legeAngebotAn(mitKlausel(12, 0), { kaeuferTeamId: "M1", playerId: "p1", betrag: 12 });
    expect(abgelaufen.ok && abgelaufen.angebot.status).toBe("offen");
    expect(abgelaufen.ok && abgelaufen.angebot.ausstieg).toBeFalsy();
  });

  it("Rueckweg: mit Stempel alt bleibt die Klausel wirkungslos", () => {
    const erg = legeAngebotAn(mitKlausel(12, 99, "alt"), { kaeuferTeamId: "M1", playerId: "p1", betrag: 12 });
    expect(erg.ok && erg.angebot.status).toBe("offen");
    expect(verhandlungKlauselnAktiv(mitKlausel(12, 99, "alt"))).toBe(false);
  });

  it("der Wunsch nennt die Klausel, damit der Kasten sie zeigen kann", () => {
    const wunsch = verhandlungsWunschFuer(mitKlausel(12), "M1", "p1", null);
    expect(wunsch.ok && wunsch.ausstieg).toEqual({ betrag: 12, bisSaisonNr: 99 });
  });
});
