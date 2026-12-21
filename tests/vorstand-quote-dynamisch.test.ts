import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/finance/sponsor-erwartung", () => ({ erwarteterSponsorFuerPlanung: () => 80, erwarteterSponsorFuerKaufplanung: () => 100 }));

import { berechneQuote, haltungFuer, polsterAnteilFuerHaltung, polsterBonusFuer, quoteObergrenzeFuer, friereVorstandQuoteEin, vorstandQuoteFuer, QUOTE_FALL_KRISE, QUOTE_FALL_SCHRITT, QUOTE_MIN, QUOTE_SCHRITT, ANTEIL_AGGRESSIV, ANTEIL_NORMAL, ANTEIL_SICHERHEIT, WUCHT_ANTEIL, type QuoteEingabe } from "@/lib/finance/vorstand-quote-dynamisch";
import { stempleVorstandGehaltBasisNeuesSpiel, vorstandQuoteDynamischAktivFuer } from "@/lib/resolve/vorstand-gehalt-basis";

const basis: QuoteEingabe = { vertrauen: 6, polsterC: 20, zielgehalt: 80, betriebsergebnisC: 0, finanzwert: 5, ehrgeiz: 5, weltFaktor: 1, feste: 80, planbar: 100, festeVorjahr: 80, quoteVorher: 100 };
const normal = { ...basis, grundVorher: 100 };

describe("Polster-Bonus: Cash zuerst, rollierend", () => {
  it("Anteil nach Haltung: Sicherheit 15 %, normal 33 %, aggressiv 50 %, dazwischen linear", () => {
    expect(polsterAnteilFuerHaltung(-1)).toBeCloseTo(ANTEIL_SICHERHEIT, 6);
    expect(polsterAnteilFuerHaltung(0)).toBeCloseTo(ANTEIL_NORMAL, 6);
    expect(polsterAnteilFuerHaltung(1)).toBeCloseTo(ANTEIL_AGGRESSIV, 6);
    expect(polsterAnteilFuerHaltung(haltungFuer(8, 3))).toBeGreaterThan(0.47);
    expect(polsterAnteilFuerHaltung(haltungFuer(2, 10))).toBeCloseTo(ANTEIL_SICHERHEIT, 2);
  });
  it("Bonus = 100 x Anteil x Polster / feste, hoechstens das Grundbudget noch einmal (Notbremse 2 x)", () => {
    expect(polsterBonusFuer(100, 80, 40, 0.5)).toBeCloseTo(25, 6);
    expect(polsterBonusFuer(100, 80, 400, 0.5)).toBeCloseTo(100, 6);
    expect(quoteObergrenzeFuer(100)).toBe(200);
    expect(polsterBonusFuer(100, 0, 40, 0.5)).toBe(0);
    expect(polsterBonusFuer(100, 80, -5, 0.5)).toBe(0);
  });
  it("Chris' Fall Liga 2: Grundbudget 30, Polster 80, normal 33 %: Rahmen 30 + 26 = 56 (Quote ohne Daempfung nach oben)", () => {
    const q = berechneQuote({ ...normal, feste: 30, planbar: 42, zielgehalt: 30, festeVorjahr: 30, polsterC: 80 });
    expect(q.grund).toBe(100);
    expect(q.boost).toBeCloseTo((100 * ANTEIL_NORMAL * 80) / 30 > 100 ? 100 : (100 * ANTEIL_NORMAL * 80) / 30, 1);
    expect(q.punkte).toBeLessThanOrEqual(200);
  });
  it("kein Anstieg-Daempfer: ein grosses Polster hebt die Quote schon in der ersten Saison um mehr als 10 Punkte", () => {
    const q = berechneQuote({ ...normal, polsterC: 60, ehrgeiz: 9, finanzwert: 2, quoteVorher: 100, boostVorher: 0 });
    expect(q.boost).toBeGreaterThan(QUOTE_SCHRITT);
  });
  it("jede Saison neu: ein hoeheres Polster gibt mehr Rahmen, ein tieferes weniger (derselbe Eingang, nur das Polster aendert sich)", () => {
    const arm = berechneQuote({ ...normal, polsterC: 20 });
    const reich = berechneQuote({ ...normal, polsterC: 60 });
    expect(reich.boost).toBeGreaterThan(arm.boost);
    expect(arm.boost).toBeGreaterThan(0);
  });
  it("die Haltung bestimmt den Anteil: gleiche Lage, aggressiv > normal > Sicherheit", () => {
    const lage = { ...normal, polsterC: 40 };
    const agg = berechneQuote({ ...lage, ehrgeiz: 9, finanzwert: 2 });
    const nor = berechneQuote({ ...lage });
    const sich = berechneQuote({ ...lage, ehrgeiz: 3, finanzwert: 6 });
    expect(agg.boost).toBeGreaterThan(nor.boost);
    expect(nor.boost).toBeGreaterThan(sich.boost);
  });
  it("Kasse unter der Ruecklage: Grundquote hoechstens 90, kein Bonus", () => {
    const q = berechneQuote({ ...basis, polsterC: -5, ehrgeiz: 9, finanzwert: 2 });
    expect(q.grund).toBeLessThanOrEqual(90);
    expect(q.boost).toBe(0);
  });
  it("die Grundquote kommt aus dem Vertrauen und ist nicht pauschal 110: Vertrauen 4 gibt weniger, Vertrauen 8 mehr", () => {
    const f = (v: number) => berechneQuote({ ...basis, vertrauen: v, quoteVorher: 100, grundVorher: 100 });
    expect(f(4).grund).toBeLessThan(f(6).grund);
    expect(f(8).grund).toBeGreaterThan(f(6).grund);
    expect(f(6).grund).toBeLessThan(110);
  });
  it("Rueckzug gedaempft: Quote faellt je Saison um hoechstens 15 Punkte (Polster 0), in der Krise um hoechstens 25", () => {
    const q = berechneQuote({ ...basis, polsterC: 0, quoteVorher: 150, grundVorher: 100, boostVorher: 50 });
    expect(q.punkte).toBe(150 - QUOTE_FALL_SCHRITT);
    expect(q.boost).toBeCloseTo(q.punkte - q.grund, 6);
    const krise = berechneQuote({ ...basis, polsterC: -10, quoteVorher: 150, grundVorher: 100, boostVorher: 50 });
    expect(krise.punkte).toBe(150 - QUOTE_FALL_KRISE);
    const crash = berechneQuote({ ...basis, polsterC: 20, feste: 60, festeVorjahr: 80, quoteVorher: 150, grundVorher: 100, boostVorher: 50 });
    expect(crash.punkte).toBe(150 - QUOTE_FALL_KRISE);
  });
  it("Absturz-Schutz: feste Einnahmen um mehr als 10 % gefallen halbiert die Abschlaege aus Vertrauen und Ergebnis und sperrt den Bonus", () => {
    const e = { ...basis, vertrauen: 4, betriebsergebnisC: -20, polsterC: 24 };
    const zeile = (q: ReturnType<typeof berechneQuote>, k: string) => q.zeilen.find((z) => z.schluessel === k)!.punkte;
    const ohne = berechneQuote({ ...e, festeVorjahr: 80 });
    const mit = berechneQuote({ ...e, festeVorjahr: 100 });
    expect(zeile(mit, "vertrauen")).toBe(zeile(ohne, "vertrauen") / 2);
    expect(zeile(mit, "guv")).toBe(zeile(ohne, "guv") / 2);
    expect(mit.boost).toBe(0);
  });
  it("Quote liegt immer zwischen 75 und dem Doppelten der Grundquote", () => {
    for (const polsterC of [-50, 0, 30, 500]) for (const v of [1, 4, 8]) for (const q0 of [75, 100, 150]) {
      const q = berechneQuote({ ...basis, polsterC, vertrauen: v, quoteVorher: q0, grundVorher: Math.min(q0, 110), boostVorher: Math.max(0, q0 - 110), ehrgeiz: 9, finanzwert: 2 });
      expect(q.punkte).toBeGreaterThanOrEqual(QUOTE_MIN);
      expect(q.punkte).toBeLessThanOrEqual(quoteObergrenzeFuer(q.grund) + 1e-9);
    }
  });
});

describe("Aufsteiger: im ersten Jahr Anteil wie aggressiv", () => {
  it("normale Haltung: als Aufsteiger 50 % statt 33 % des Polsters", () => {
    const lage = { ...normal, polsterC: 40 };
    const norm = berechneQuote(lage);
    const auf = berechneQuote({ ...lage, aufsteiger: true });
    expect(auf.boost).toBeCloseTo((100 * ANTEIL_AGGRESSIV * 40) / 80, 1);
    expect(auf.boost).toBeGreaterThan(norm.boost);
    expect(auf.zeilen.some((z) => z.schluessel === "boost" && z.text.startsWith("Aufsteiger"))).toBe(true);
  });
  it("ohne Polster kein Bonus: der Aufstieg allein gibt kein Geld", () => {
    expect(berechneQuote({ ...normal, polsterC: 0, aufsteiger: true }).boost).toBe(0);
  });
  it("eine aggressive Haltung wird durch den Aufstieg nicht gesenkt", () => {
    const lage = { ...normal, polsterC: 40, ehrgeiz: 9, finanzwert: 2 };
    expect(berechneQuote({ ...lage, aufsteiger: true }).boost).toBeGreaterThanOrEqual(berechneQuote(lage).boost - 1e-9);
  });
});

describe("Sonderregel: nur die Cash Creators greifen bei grossem Polster mit 50 % an", () => {
  const cc: QuoteEingabe = { ...basis, sonderAngriff: true, finanzwert: 10, ehrgeiz: 2, quoteVorher: 110, grundVorher: 100, boostVorher: 10, feste: 80, planbar: 100 };
  it("ohne grosses Polster (unter 1 Saison feste) gilt der Sicherheits-Anteil 15 %, keine Marke", () => {
    const q = berechneQuote({ ...cc, polsterC: 60 });
    expect(q.wucht).toBe(false);
    expect(q.boost).toBeCloseTo((100 * ANTEIL_SICHERHEIT * 60) / 80, 0);
  });
  it("mit grossem Polster (ab 1 Saison feste) 50 %: Marke wucht", () => {
    const q = berechneQuote({ ...cc, polsterC: 90 });
    expect(q.wucht).toBe(true);
    expect(q.boost).toBeCloseTo((100 * WUCHT_ANTEIL * 90) / 80, 0);
    expect(q.punkte).toBeLessThanOrEqual(quoteObergrenzeFuer(q.grund));
  });
  it("andere sparsame Teams (Finanzwert 10, nicht die Cash Creators) bleiben bei 15 %, auch mit grossem Polster", () => {
    const q = berechneQuote({ ...cc, sonderAngriff: false, polsterC: 90 });
    expect(q.wucht).toBe(false);
    expect(q.boost).toBeCloseTo((100 * ANTEIL_SICHERHEIT * 90) / 80, 0);
  });
  it("auch die Cash Creators greifen nicht direkt nach einem schlechten Jahr an (Betriebsergebnis der Vorsaison unter 0)", () => {
    const q = berechneQuote({ ...cc, polsterC: 90, betriebsergebnisC: -5 });
    expect(q.wucht).toBe(false);
    expect(q.boost).toBeCloseTo((100 * ANTEIL_SICHERHEIT * 90) / 80, 0);
  });
  it("Halte-Schwelle: ein Team, das schon angreift, bleibt bei 0,6 Saisons Polster dabei, ein neues nicht", () => {
    const polster = 0.7 * 80;
    expect(berechneQuote({ ...cc, polsterC: polster, wuchtVorher: false }).wucht).toBe(false);
    expect(berechneQuote({ ...cc, polsterC: polster, wuchtVorher: true }).wucht).toBe(true);
    expect(berechneQuote({ ...cc, polsterC: 0.5 * 80, wuchtVorher: true }).wucht).toBe(false);
  });
  it("Krise (feste um mehr als 10 % gefallen) sperrt auch den Angriff", () => {
    const q = berechneQuote({ ...cc, polsterC: 120, festeVorjahr: 120 });
    expect(q.wucht).toBe(false);
    expect(q.boost).toBe(0);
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

