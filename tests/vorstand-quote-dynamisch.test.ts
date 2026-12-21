import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/finance/sponsor-erwartung", () => ({ erwarteterSponsorFuerPlanung: () => 80, erwarteterSponsorFuerKaufplanung: () => 100 }));

import { boostGrenzeFuer, berechneQuote, friereVorstandQuoteEin, vorstandQuoteFuer, QUOTE_MAX, QUOTE_MIN, QUOTE_SCHRITT, type QuoteEingabe } from "@/lib/finance/vorstand-quote-dynamisch";
import { stempleVorstandGehaltBasisNeuesSpiel, vorstandQuoteDynamischAktivFuer } from "@/lib/resolve/vorstand-gehalt-basis";

const basis: QuoteEingabe = { vertrauen: 6, polsterC: 20, zielgehalt: 80, betriebsergebnisC: 0, finanzwert: 5, ehrgeiz: 5, weltFaktor: 1, feste: 80, planbar: 100, festeVorjahr: 80, quoteVorher: 100 };

describe("Boost-Grenze", () => {
  it("haelt Polster plus 30 % des Puffers: Liga 1 (80, Puffer 20) bei 30 C Polster 126 %, bei 80 C 150 %", () => {
    expect(boostGrenzeFuer(80, 100, 30)).toBeCloseTo(126.25, 2);
    expect(boostGrenzeFuer(80, 100, 80)).toBe(QUOTE_MAX);
    expect(boostGrenzeFuer(80, 100, 500)).toBe(QUOTE_MAX);
  });
  it("ohne Polster nur 30 % des Puffers, ohne feste Einnahmen kein Boost", () => {
    expect(boostGrenzeFuer(80, 100, -10)).toBeCloseTo(107.5, 2);
    expect(boostGrenzeFuer(0, 100, 50)).toBe(100);
  });
});

describe("berechneQuote", () => {
  it("normales Team ohne Polster: Quote bleibt bei 100 bis 110, nie ueber dem, was das Polster traegt", () => {
    const q = berechneQuote({ ...basis, polsterC: 0, vertrauen: 5, betriebsergebnisC: 0 });
    expect(q.punkte).toBeLessThanOrEqual(110);
    expect(q.punkte).toBeGreaterThanOrEqual(QUOTE_MIN);
  });
  it("Daempfung: hoechstens 10 Punkte je Saison, rauf wie runter", () => {
    const hoch = berechneQuote({ ...basis, polsterC: 80, ehrgeiz: 9, finanzwert: 2, quoteVorher: 100 });
    expect(hoch.ziel).toBeGreaterThan(130);
    expect(hoch.punkte).toBe(100 + QUOTE_SCHRITT);
    const tief = berechneQuote({ ...basis, polsterC: -10, vertrauen: 2, betriebsergebnisC: -30, quoteVorher: 100 });
    expect(tief.punkte).toBe(100 - QUOTE_SCHRITT);
  });
  it("Kasse unter der Ruecklage: Ziel hoechstens 90, kein Boost", () => {
    const q = berechneQuote({ ...basis, polsterC: -5, ehrgeiz: 9, finanzwert: 2 });
    expect(q.ziel).toBeLessThanOrEqual(90);
    expect(q.zeilen.some((z) => z.schluessel === "boost")).toBe(false);
  });
  it("Boost nur fuer gesunde Teams: Vertrauen unter 5 oder eingebrochene feste Einnahmen sperren ihn", () => {
    const voll = { ...basis, polsterC: 70, ehrgeiz: 9, finanzwert: 2 };
    expect(berechneQuote({ ...voll, quoteVorher: 140 }).punkte).toBeGreaterThan(110);
    expect(berechneQuote({ ...voll, vertrauen: 4, quoteVorher: 140 }).punkte).toBeLessThanOrEqual(110);
    expect(berechneQuote({ ...voll, festeVorjahr: 120, quoteVorher: 140 }).punkte).toBeLessThanOrEqual(110);
  });
  it("Angriffslust: bescheiden und sparsam bekommen keinen Boost, ehrgeizig und draengend den vollen", () => {
    const reich = { ...basis, polsterC: 70, quoteVorher: 150 };
    const sparsam = berechneQuote({ ...reich, ehrgeiz: 2, finanzwert: 9 });
    const draengend = berechneQuote({ ...reich, ehrgeiz: 9, finanzwert: 2 });
    const normal = berechneQuote({ ...reich });
    expect(sparsam.punkte).toBeLessThanOrEqual(110);
    expect(draengend.ziel).toBeGreaterThan(normal.ziel);
    expect(normal.ziel).toBeGreaterThan(110);
  });
  it("faellt das Polster, faellt die Boost-Grenze und die Quote sofort mit (auch gegen die Daempfung)", () => {
    const q = berechneQuote({ ...basis, polsterC: 0, ehrgeiz: 9, finanzwert: 2, quoteVorher: 150 });
    expect(q.punkte).toBeLessThanOrEqual(Math.max(110, q.boostMax));
    expect(q.punkte).toBeLessThan(150);
  });
  it("Absturz-Schutz: feste Einnahmen um mehr als 10 % gefallen halbiert die Abschlaege aus Vertrauen und Ergebnis", () => {
    const e = { ...basis, vertrauen: 4, betriebsergebnisC: -20, polsterC: 24 };
    const zeile = (q: ReturnType<typeof berechneQuote>, k: string) => q.zeilen.find((z) => z.schluessel === k)!.punkte;
    const ohne = berechneQuote({ ...e, festeVorjahr: 80 });
    const mit = berechneQuote({ ...e, festeVorjahr: 100 });
    expect(zeile(mit, "vertrauen")).toBe(zeile(ohne, "vertrauen") / 2);
    expect(zeile(mit, "guv")).toBe(zeile(ohne, "guv") / 2);
  });
  it("Quote liegt immer zwischen 75 und 150", () => {
    for (const polsterC of [-50, 0, 30, 500]) for (const v of [1, 4, 8]) for (const q0 of [75, 100, 150]) {
      const q = berechneQuote({ ...basis, polsterC, vertrauen: v, quoteVorher: q0, ehrgeiz: 9, finanzwert: 2 });
      expect(q.punkte).toBeGreaterThanOrEqual(QUOTE_MIN);
      expect(q.punkte).toBeLessThanOrEqual(QUOTE_MAX);
    }
  });
});

function spielstand(marke: boolean, saison = 2) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: `season-${saison}`, matchdayIds: ["md-1"] },
    seasonState: {
      seasonId: `season-${saison}`,
      matchdayResults: [],
      boardConfidence: { t1: { value: 6 } },
      vorstandGehaltBasis: { seasonId: `season-${saison}`, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", ...(marke ? { quote: "dynamisch" } : {}) },
    },
    teams: [{ teamId: "t1", cash: 60 }],
    teamIdentities: [{ teamId: "t1", finances: 5, ambition: 5, playerMin: 8, playerOpt: 10 }],
    rosters: [],
    players: [],
    transferHistory: [],
  } as never;
}

describe("Stempel-Marke und Einfrieren", () => {
  afterEach(() => {
    delete process.env["OLY_VORSTAND_QUOTE"];
    delete process.env["OLY_VORSTAND_GEHALT_BASIS"];
  });
  it("neues Spiel traegt die Marke, mit OLY_VORSTAND_QUOTE=alt nicht; Notbremse alt-sofort schaltet sofort ab", () => {
    const neu = stempleVorstandGehaltBasisNeuesSpiel({ ...(spielstand(false, 1) as object), seasonState: { seasonId: "season-1", matchdayResults: [] } } as never) as never as { seasonState: { vorstandGehaltBasis: { quote?: string } } };
    expect(neu.seasonState.vorstandGehaltBasis.quote).toBe("dynamisch");
    process.env["OLY_VORSTAND_QUOTE"] = "alt";
    const alt = stempleVorstandGehaltBasisNeuesSpiel({ ...(spielstand(false, 1) as object), seasonState: { seasonId: "season-1", matchdayResults: [] } } as never) as never as { seasonState: { vorstandGehaltBasis: { quote?: string } } };
    expect(alt.seasonState.vorstandGehaltBasis.quote).toBeUndefined();
    process.env["OLY_VORSTAND_QUOTE"] = "alt-sofort";
    expect(vorstandQuoteDynamischAktivFuer(spielstand(true))).toBe(false);
  });
  it("ohne Marke (laufendes Spiel) friert nichts ein und liefert keine Quote", () => {
    const gs = spielstand(false);
    expect(friereVorstandQuoteEin(gs)).toBe(gs);
    expect(vorstandQuoteFuer(gs, "t1")).toBeNull();
  });
  it("Saison 1 rechnet nicht; ab Saison 2 wird je Team einmal eingefroren (idempotent)", () => {
    const s1 = spielstand(true, 1);
    expect(friereVorstandQuoteEin(s1)).toBe(s1);
    const s2 = friereVorstandQuoteEin(spielstand(true, 2));
    const e = vorstandQuoteFuer(s2, "t1")!;
    expect(e.seasonId).toBe("season-2");
    expect(e.punkte).toBeGreaterThanOrEqual(QUOTE_MIN);
    expect(e.zeilen.length).toBeGreaterThanOrEqual(6);
    expect(friereVorstandQuoteEin(s2)).toBe(s2);
  });
  it("die naechste Saison baut auf der Vorsaison auf (Daempfung, Betriebsergebnis)", () => {
    const s2 = friereVorstandQuoteEin(spielstand(true, 2)) as never as { seasonState: { vorstandQuote: Record<string, { punkte: number; vorjahr?: unknown }> } };
    const vor = s2.seasonState.vorstandQuote["t1"]!.punkte;
    const s3 = { ...(s2 as object), season: { id: "season-3", matchdayIds: ["md-1"] }, seasonState: { ...s2.seasonState, seasonId: "season-3", vorstandGehaltBasis: { seasonId: "season-3", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", quote: "dynamisch" } } } as never;
    const e = vorstandQuoteFuer(friereVorstandQuoteEin(s3), "t1")!;
    expect(e.seasonId).toBe("season-3");
    expect(Math.abs(e.punkte - vor)).toBeLessThanOrEqual(QUOTE_SCHRITT + 1e-9);
    expect(e.vorjahr?.seasonId).toBe("season-2");
  });
});
