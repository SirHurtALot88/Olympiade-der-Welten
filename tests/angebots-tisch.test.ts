/**
 * VERHANDLUNGSTISCH (Stempel `angebotsTisch`, Doku `docs/regeln/angebots-tisch.md`): Preis steht vor dem Klick und wird genau so gebucht,
 * Runden, letztes Angebot, Platzen, Handschlag, Tauschspieler, Gehaltszuschuss. Am Tisch sitzt nur eine KI.
 */
import { describe, expect, it, vi } from "vitest";

const dienst = vi.hoisted(() => ({ preis: { ok: true, richtpreis: 20, marktwert: 18, richtpreisNormal: 20, sicht: null } as Record<string, unknown>, schild: null as number | null }));
vi.mock("@/lib/market/transferliste-markt", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  ausgeschriebenerPreis: () => dienst.schild,
}));
vi.mock("@/lib/market/angebot-preis", () => ({ verkaeuferPreis: () => dienst.preis }));
vi.mock("@/lib/finance/vorstand-budgetfreigabe", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  kaufRahmen: () => ({ gedeckelt: false, pflichtKader: 0, abloeseFrei: Infinity, gehaltFrei: Infinity, grenzeFuer: () => ({ fee: Infinity, salary: Infinity }) }),
}));

import { TISCH, tischBetrag, tischNeinFolge, tischPaketWert, tischPreis, type TischPaket, type TischWerte } from "@/lib/market/angebots-tisch";
import { tischAnsicht as ansichtMit, tischLage, tischZug as zugMit, type WechselWille } from "@/lib/market/angebots-tisch-zug";
import { bucheKlauseln, registriereGehaltZuschuss } from "@/lib/finance/klauseln-buchung";

const willig: WechselWille = () => null;
const tischAnsicht = (gs: Parameters<typeof ansichtMit>[0], team: string, ziel: Parameters<typeof ansichtMit>[2], will: WechselWille = willig) => ansichtMit(gs, team, ziel, will);
const tischZug = (gs: Parameters<typeof zugMit>[0], team: string, ziel: Parameters<typeof zugMit>[2], zug: Parameters<typeof zugMit>[3], will: WechselWille = willig) => zugMit(gs, team, ziel, zug, will);

const MD = Array.from({ length: 20 }, (_, i) => `season-2-md-${i + 1}`);
const stempel = () => ({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });

function spielstand(opt: { tisch?: boolean; angebote?: unknown[]; cashK?: number; cashM?: number } = {}) {
  const aktuell = 4;
  const team = (teamId: string, cash: number, mensch = false) => ({ teamId, name: `Team ${teamId}`, shortCode: teamId, cash, humanControlled: mensch });
  const spieler = ["p1", "p2", "k1", "k2", "k3", "m1", "m2", "k4", "k5"].map((id, i) => ({ id, name: id.toUpperCase(), marketValue: 18 - i, className: "Sprinter" }));
  const platz = (playerId: string, teamId: string, contractLength = 3) => ({ id: `r-${playerId}`, playerId, teamId, contractLength, salary: 4 });
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: aktuell, matchdayIds: MD },
    matchdayState: { matchdayId: MD[aktuell - 1], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: MD.slice(0, aktuell - 1).map((matchdayId) => ({ seasonId: "season-2", matchdayId })),
      verhandlungRegel: stempel(),
      transferMitte: stempel(),
      transferWechsel: stempel(),
      transferImmer: stempel(),
      angebotVorgang: stempel(),
      verhandlungGeduld: stempel(),
      verhandlungSpielraum: stempel(),
      verhandlungKlauseln: stempel(),
      abloeseRaten: stempel(),
      finanzenJeSpieltag: { seasonId: "season-2", version: "v1" },
      ...(opt.tisch === false ? {} : { angebotsTisch: stempel() }),
      kaufVormerkungen: [],
      angebote: opt.angebote ?? [],
    },
    rosters: [platz("p1", "V1"), platz("p2", "M1"), platz("k1", "K1"), platz("k2", "K1", 1), platz("k3", "K1"), platz("k4", "K1"), platz("k5", "K1"), platz("m1", "M1"), platz("m2", "M1")],
    teams: [team("M1", opt.cashM ?? 200, true), team("K1", opt.cashK ?? 200), team("V1", 80)],
    players: spieler,
    teamIdentities: [],
    transferHistory: [],
    logs: [],
  } as never;
}

/** Ein KI-Angebot an mich (M1) für meinen Spieler p2: bietet 10, zahlt bis 16. */
const kiAngebot = (extra: Record<string, unknown> = {}) => ({
  id: "angebot-season-2-K1-p2-1",
  seasonId: "season-2",
  anbieterart: "ki",
  kaeuferTeamId: "K1",
  verkaeuferTeamId: "M1",
  playerId: "p2",
  activePlayerId: "r-p2",
  betrag: 10,
  kiZahlung: 16,
  gestelltAm: MD[3],
  status: "offen",
  reserviert: 10,
  fristAbschluesse: 2,
  ...extra,
});

const paket = (abloese: number, extra: Partial<TischPaket> = {}): TischPaket => ({ abloese, raten: 0, weiterverkauf: 0, bonus: 0, zuschuss: false, tausch: null, ...extra });
const angebote = (gs: unknown) => (gs as { seasonState: { angebote: Array<Record<string, any>> } }).seasonState.angebote;
const ziel = { angebotId: "angebot-season-2-K1-p2-1" };

describe("Verhandlungstisch: Regeln", () => {
  const werte: TischWerte = { ratenFaktor: [1, 0.95, 0.9], wvJeProzent: 0.1, bonusJeC: 0.5, klauselMax: 5, zuschussWert: 2, bonusMax: 4, ratenErlaubt: true, klauselnErlaubt: true };

  it("der Preis steigt mit dem Abstand, Sturheit kostet einen Punkt mehr", () => {
    expect(tischPreis("verkauf", 10, 10, null).preis).toBe(0);
    expect(tischPreis("verkauf", 10.5, 10, null).preis).toBe(1);
    expect(tischPreis("verkauf", 11.5, 10, null).preis).toBe(2);
    expect(tischPreis("verkauf", 14, 10, null).preis).toBe(3);
    expect(tischPreis("verkauf", 11.5, 10, 11.5).preis).toBe(3);
    expect(tischPreis("kauf", 9.5, 10, null).preis).toBe(1);
    expect(tischPreis("kauf", 10, 10, null).preis).toBe(0);
  });

  it("ohne Punkte: nah dran letztes Angebot, weit weg geplatzt", () => {
    expect(tischNeinFolge(3, tischPreis("verkauf", 12, 10, null))).toBe("weiter");
    expect(tischNeinFolge(2, tischPreis("verkauf", 12, 10, null))).toBe("letztes");
    expect(tischNeinFolge(2, tischPreis("verkauf", 14, 10, null))).toBe("geplatzt");
  });

  it("Raten: Tauschspieler zählt sofort, Raten nur auf das Bargeld", () => {
    expect(tischBetrag(paket(12, { raten: 1 }))).toEqual({ betrag: 12, sofort: 6, raten: 1 });
    expect(tischBetrag(paket(12, { raten: 2, tausch: { playerId: "k1", wert: 5 } }))).toEqual({ betrag: 17, sofort: 9, raten: 2 });
    expect(tischBetrag(paket(-2, { raten: 1, tausch: { playerId: "k1", wert: 5 } }))).toEqual({ betrag: 3, sofort: 3, raten: 0 });
  });

  it("Wert: Klauseln gedeckelt, Zuschuss zieht nur beim Kauf ab", () => {
    expect(tischPaketWert(paket(10, { weiterverkauf: 30, bonus: 4 }), werte, "verkauf")).toBe(15);
    expect(tischPaketWert(paket(10, { zuschuss: true }), werte, "kauf")).toBe(8);
    expect(tischPaketWert(paket(10, { zuschuss: true }), werte, "verkauf")).toBe(10);
  });
});

describe("Verhandlungstisch: Verkauf an eine KI", () => {
  it("nur in Verhandlungstisch-Spielen und nur mit KI als Gegenüber", () => {
    expect(tischLage(spielstand({ tisch: false, angebote: [kiAngebot()] }), "M1", ziel)).toMatchObject({ ok: false, grund: "regel_aus" });
    expect(tischLage(spielstand({ angebote: [kiAngebot()] }), "M1", ziel)).toMatchObject({ ok: true });
    expect(tischLage(spielstand({ angebote: [kiAngebot({ kiZahlung: null })] }), "M1", ziel)).toMatchObject({ ok: false });
  });

  it("die Ansicht zeigt fünf Punkte und ihr Angebot, nie ihr Limit", () => {
    const a = tischAnsicht(spielstand({ angebote: [kiAngebot()] }), "M1", ziel);
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    expect(a.ansicht.stand.punkte).toBe(TISCH.punkte);
    expect(a.ansicht.stand.ihr).toBe(10);
    expect(JSON.stringify(a.ansicht)).not.toContain('"kiZahlung"');
    expect(a.ansicht.kandidaten.map((k) => k.playerId).sort()).toEqual(["k1", "k2", "k3", "k4", "k5"]);
  });

  it("Gegenangebot: der angezeigte Preis wird gebucht, ihr Angebot sinkt nie", () => {
    const gs = spielstand({ angebote: [kiAngebot()] });
    const preis = tischPreis("verkauf", 15, 10, null);
    const r = tischZug(gs, "M1", ziel, { art: "legen", paket: paket(15) });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const a = angebote(r.gameState)[0]!;
    expect(a.status).toBe("offen");
    expect(a.tisch.punkte).toBe(TISCH.punkte - preis.preis);
    expect(a.tisch.runde).toBe(2);
    expect(a.betrag).toBeGreaterThan(10);
    expect(a.betrag).toBeLessThan(15);
  });

  it("Forderung im Limit: Handschlag, Angebot angenommen", () => {
    const gs = spielstand({ angebote: [kiAngebot()] });
    const r = tischZug(gs, "M1", ziel, { art: "legen", paket: paket(12.5) });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(angebote(r.gameState)[0]).toMatchObject({ status: "angenommen", betrag: 12.5 });
  });

  it("was er schon zurückgelegt hat, kann er zahlen, auch wenn seine Kasse heute knapper ist", () => {
    const gs = spielstand({ angebote: [kiAngebot()], cashK: 3 });
    const r = tischZug(gs, "M1", ziel, { art: "legen", paket: paket(10) });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(angebote(r.gameState)[0]).toMatchObject({ status: "angenommen", betrag: 10 });
  });

  it("Einschlagen nimmt ihr Angebot an", () => {
    const r = tischZug(spielstand({ angebote: [kiAngebot()] }), "M1", ziel, { art: "einschlagen" });
    expect(r.ok && angebote(r.gameState)[0]!.status).toBe("angenommen");
  });

  it("weit über dem Limit ohne Punkte: geplatzt mit Sperre", () => {
    let gs = spielstand({ angebote: [kiAngebot()] });
    for (let i = 0; i < 4; i += 1) {
      const r = tischZug(gs, "M1", ziel, { art: "legen", paket: paket(40) });
      if (!r.ok) break;
      gs = r.gameState as never;
    }
    const a = angebote(gs)[0]!;
    expect(a.status).toBe("abgelehnt");
    expect(a.grund).toBe("tisch_geplatzt");
    const stand = (gs as never as { seasonState: { verhandlungsStaende: Array<{ sperreBis: number | null }> } }).seasonState.verhandlungsStaende[0]!;
    expect(stand.sperreBis).toBeGreaterThan(4);
  });

  it("Nachfragen: erst frei, einmal je Runde", () => {
    const r = tischZug(spielstand({ angebote: [kiAngebot()] }), "M1", ziel, { art: "nachfragen", frage: "spielraum" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(angebote(r.gameState)[0]!.tisch).toMatchObject({ punkte: 5, fragen: 1 });
    expect(tischZug(r.gameState, "M1", ziel, { art: "nachfragen", frage: "zahlung" })).toMatchObject({ ok: false, grund: "schon_gefragt" });
  });

  it("Druck ohne zweiten Bieter kostet einen Punkt und hebt ihr Angebot", () => {
    const r = tischZug(spielstand({ angebote: [kiAngebot()] }), "M1", ziel, { art: "druck" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const a = angebote(r.gameState)[0]!;
    expect(a.tisch.punkte).toBe(4);
    expect(a.betrag).toBeGreaterThan(10);
  });

  it("Tauschspieler: die Antwort steht mit der Chance fest, ein Nein kostet einen Punkt", () => {
    let gs = spielstand({ angebote: [kiAngebot()] });
    for (const playerId of ["k4", "k5"]) {
      const vorher = angebote(gs)[0]!.tisch?.punkte ?? 5;
      const r = tischZug(gs, "M1", ziel, { art: "tausch_fragen", playerId });
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      gs = r.gameState as never;
      const t = angebote(gs)[0]!.tisch;
      expect(t.ja.includes(playerId) !== t.nein.includes(playerId)).toBe(true);
      expect(t.punkte).toBe(t.ja.includes(playerId) ? vorher : vorher - 1);
    }
  });

  it("ein Tauschspieler, der nicht zugesagt hat, kommt nicht ins Paket", () => {
    const r = tischZug(spielstand({ angebote: [kiAngebot()] }), "M1", ziel, { art: "legen", paket: paket(8, { tausch: { playerId: "k4", wert: 99 } }) });
    expect(r.ok && angebote(r.gameState)[0]!.tauschAbgangPlayerId).toBeFalsy();
  });
});

describe("Verhandlungstisch: Scouting-Nebel", () => {
  it("nennt das Gehalt nur für eigene Spieler", () => {
    const stand = spielstand({ angebote: [kiAngebot()] });
    const verkauf = tischAnsicht(stand, "M1", ziel);
    if (!verkauf.ok) throw new Error(verkauf.grund);
    expect(verkauf.ansicht.spieler.gehalt).toBe(4);
    const kauf = tischAnsicht(spielstand(), "M1", { playerId: "p1" });
    if (!kauf.ok) throw new Error(kauf.grund);
    expect(kauf.ansicht.spieler.gehalt).toBeNull();
  });
});

describe("Verhandlungstisch: Tauschspieler im KI-Angebot", () => {
  it("nennt ihn nicht, wenn der Käufer ihn nur abgibt und er nicht zu mir kommt", () => {
    const stand = spielstand({ angebote: [kiAngebot({ tauschAbgangPlayerId: "k4" })] }) as unknown as { seasonState: Record<string, unknown> };
    const tausch = () => {
      const r = tischAnsicht(stand as never, "M1", ziel);
      if (!r.ok) throw new Error(r.grund);
      return r.ansicht.ihrTausch;
    };
    expect(tausch()?.name).toBe("K4");
    stand.seasonState.kiOhneTausch = stempel();
    expect(tausch()).toBeNull();
  });
});

describe("Verhandlungstisch: Tauschspieler", () => {
  /** Ein Ja zu k4 steht schon fest. */
  const mitJa = (opt: Parameters<typeof spielstand>[0] = {}) =>
    spielstand({ ...opt, angebote: [kiAngebot({ tisch: { richtung: "verkauf", punkte: 5, runde: 1, ihr: 10, start: 10, letzterWert: null, letztes: false, fragen: 0, gefragtRunde: 0, weiss: [], druck: false, druckPlus: 0, nein: [], ja: ["k4"], zuschussAnteil: 0, log: [], spruch: "", ausgang: null } })] });
  const k4 = paket(-10, { tausch: { playerId: "k4", wert: 0 } });
  const weigert: WechselWille = (team, playerId) => (playerId === "k4" && team === "M1" ? "will nicht wechseln" : null);

  it("die drei Besten ihres Klubs sind unverkäuflich", () => {
    const a = tischAnsicht(mitJa(), "M1", ziel);
    if (!a.ok) throw new Error(a.grund);
    expect(a.ansicht.kandidaten.filter((k) => k.gesperrt).map((k) => k.playerId).sort()).toEqual(["k1", "k2", "k3"]);
    expect(tischZug(mitJa(), "M1", ziel, { art: "tausch_fragen", playerId: "k1" })).toMatchObject({ ok: false, grund: "tausch_will_nicht" });
  });

  it("ihr Spieler zählt so viel, wie sie beim normalen Kauf verlangen, nicht den Marktwert", () => {
    const r = tischZug(mitJa(), "M1", ziel, { art: "legen", paket: k4 });
    if (!r.ok) throw new Error(r.grund);
    // Marktwert 11, verlangter Preis 20 (Verkäufer-KI): gebucht wird mit 20.
    expect(angebote(r.gameState)[0]!.tisch.tauschWert).toBe(20);
  });

  it("wer nicht will, ist grau, nicht wählbar und kommt nicht ins Paket", () => {
    const a = tischAnsicht(mitJa(), "M1", ziel, weigert);
    if (!a.ok) throw new Error(a.grund);
    expect(a.ansicht.kandidaten.find((k) => k.playerId === "k4")).toMatchObject({ gesperrt: "will nicht wechseln", chance: 0 });
    expect(tischZug(mitJa(), "M1", ziel, { art: "legen", paket: k4 }, weigert)).toMatchObject({ ok: false, grund: "tausch_will_nicht" });
  });

  it("beim Handschlag wird noch einmal gefragt", () => {
    const hingelegt = tischZug(mitJa(), "M1", ziel, { art: "legen", paket: paket(5, { tausch: { playerId: "k4", wert: 0 } }) });
    if (!hingelegt.ok || angebote(hingelegt.gameState)[0]!.status !== "offen") throw new Error("kein offenes Paket");
    expect(tischZug(hingelegt.gameState, "M1", ziel, { art: "einschlagen" }, weigert)).toMatchObject({ ok: false, grund: "tausch_will_nicht" });
    expect(tischZug(hingelegt.gameState, "M1", ziel, { art: "einschlagen" })).toMatchObject({ ok: true });
  });

  it("draufzahlen geht nur mit Geld in der Kasse", () => {
    expect(tischZug(mitJa({ cashM: 2 }), "M1", ziel, { art: "legen", paket: k4 })).toMatchObject({ ok: false, grund: "budget_reicht_nicht" });
  });

  it("mein Spieler zählt nur, soweit sie ihn brauchen; beim Kauf zahlt nie der andere Klub drauf", () => {
    const gs = spielstand();
    const a = tischAnsicht(gs, "M1", { playerId: "p1" });
    if (!a.ok) throw new Error(a.grund);
    for (const k of a.ansicht.kandidaten) {
      const marktwert = (k.mwVon + k.mwBis) / 2;
      expect(k.wert).toBeLessThanOrEqual(Math.round(marktwert * TISCH.tauschFaktor * 2) / 2);
      expect(k.wert).toBeGreaterThanOrEqual(Math.floor(marktwert * TISCH.tauschMindest));
    }
  });
});

describe("Verhandlungstisch: Kauf von einer KI", () => {
  const kauf = { playerId: "p1" };

  it("erstes Gebot legt ein Angebot an; Preis und Geduld wie angezeigt", () => {
    const gs = spielstand();
    const a = tischAnsicht(gs, "M1", kauf);
    expect(a.ok && a.ansicht.stand.ihr).toBeGreaterThan(0);
    if (!a.ok) return;
    const preis = tischPreis("kauf", 17, a.ansicht.stand.ihr, null);
    const r = tischZug(gs, "M1", kauf, { art: "legen", paket: paket(17) });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const angebot = angebote(r.gameState)[0]!;
    expect(["gegenforderung", "angenommen"]).toContain(angebot.status);
    if (angebot.status === "gegenforderung") {
      expect(angebot.tisch.punkte).toBe(TISCH.punkte - preis.preis);
      expect(angebot.gegenBetrag).toBeGreaterThanOrEqual(17);
    }
  });

  it("steht er zum Preis in der Liste, fordert der Tisch nicht mehr als diesen Preis und nimmt ihn an", () => {
    dienst.schild = 15;
    try {
      const a = tischAnsicht(spielstand(), "M1", kauf);
      expect(a.ok && a.ansicht.stand.ihr).toBe(15);
      const r = tischZug(spielstand(), "M1", kauf, { art: "legen", paket: paket(15) });
      expect(r.ok && angebote(r.gameState)[0]!.status).toBe("angenommen");
    } finally {
      dienst.schild = null;
    }
  });

  it("den Richtpreis zahlen heißt Handschlag", () => {
    const r = tischZug(spielstand(), "M1", kauf, { art: "legen", paket: paket(20) });
    expect(r.ok && angebote(r.gameState)[0]!.status).toBe("angenommen");
  });

  it("Einschlagen nach einer Gegenforderung", () => {
    const r = tischZug(spielstand(), "M1", kauf, { art: "legen", paket: paket(17) });
    if (!r.ok || angebote(r.gameState)[0]!.status !== "gegenforderung") throw new Error("kein Gegenangebot");
    const e = tischZug(r.gameState, "M1", kauf, { art: "einschlagen" });
    expect(e.ok && angebote(e.gameState)[0]!.status).toBe("angenommen");
  });

  it("zu wenig Geld: kein Gebot", () => {
    expect(tischZug(spielstand({ cashM: 3 }), "M1", kauf, { art: "legen", paket: paket(17) })).toMatchObject({ ok: false, grund: "budget_reicht_nicht" });
  });
});

describe("Verhandlungstisch: Gehaltszuschuss", () => {
  it("wird je Spieltag einmal gebucht, der Verkäufer zahlt, der Käufer bekommt", () => {
    const gs = spielstand() as never as { rosters: Array<Record<string, unknown>> };
    const mitKauf = { ...gs, rosters: [...gs.rosters.filter((r) => r.playerId !== "p1"), { id: "r-neu", playerId: "p1", teamId: "M1", salary: 4, contractLength: 3 }] } as never;
    const angelegt = registriereGehaltZuschuss(mitKauf, { id: "a1", playerId: "p1", kaeuferTeamId: "M1", verkaeuferTeamId: "V1" }, { anteil: 0.5, gehalt: 4 });
    const einmal = bucheKlauseln(angelegt, MD[4]!);
    const noch = bucheKlauseln(einmal, MD[4]!);
    const kasse = (x: unknown, id: string) => (x as { teams: Array<{ teamId: string; cash: number }> }).teams.find((t) => t.teamId === id)!.cash;
    expect(kasse(einmal, "M1")).toBeCloseTo(200.1, 2);
    expect(kasse(einmal, "V1")).toBeCloseTo(79.9, 2);
    expect(noch).toBe(einmal);
  });
});
