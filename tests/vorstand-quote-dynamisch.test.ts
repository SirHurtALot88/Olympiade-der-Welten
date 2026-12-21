import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/finance/sponsor-erwartung", () => ({ erwarteterSponsorFuerPlanung: () => 80, erwarteterSponsorFuerKaufplanung: () => 100 }));

import { boostGrenzeFuer, berechneQuote, deckungFuerHaltung, deckungPunkteFuer, haltungFuer, vorschauGrenzeFuer, DECKUNG_WUCHT, WUCHT_MIN_BOOST, friereVorstandQuoteEin, vorstandQuoteFuer, QUOTE_FALL_KRISE, QUOTE_FALL_SCHRITT, QUOTE_MAX, QUOTE_MIN, QUOTE_SCHRITT, type QuoteEingabe } from "@/lib/finance/vorstand-quote-dynamisch";
import { stempleVorstandGehaltBasisNeuesSpiel, vorstandQuoteDynamischAktivFuer } from "@/lib/resolve/vorstand-gehalt-basis";

const basis: QuoteEingabe = { vertrauen: 6, polsterC: 20, zielgehalt: 80, betriebsergebnisC: 0, finanzwert: 5, ehrgeiz: 5, weltFaktor: 1, feste: 80, planbar: 100, festeVorjahr: 80, quoteVorher: 100 };

describe("Boost-Grenze (sitzt auf der Grundquote)", () => {
  it("Liga 1 (80, Puffer 20): Grundquote 100 traegt bei 30 C Polster 126 %, bei 80 C 150 % (80 -> 120)", () => {
    expect(boostGrenzeFuer(100, 80, 100, 30)).toBeCloseTo(126.25, 2);
    expect(boostGrenzeFuer(100, 80, 100, 80)).toBe(QUOTE_MAX);
    expect(deckungPunkteFuer(80, 100, 30)).toBeCloseTo(26.25, 2);
  });
  it("hoechstens 50 % der Grundquote: Grundquote 90 kommt nie ueber 135, Grundquote 80 nie ueber 120", () => {
    expect(boostGrenzeFuer(90, 80, 100, 500)).toBeCloseTo(135, 6);
    expect(boostGrenzeFuer(80, 80, 100, 500)).toBeCloseTo(120, 6);
  });
  it("ohne Polster nur 30 % des Puffers, ohne feste Einnahmen kein Boost", () => {
    expect(boostGrenzeFuer(100, 80, 100, -10)).toBeCloseTo(107.5, 2);
    expect(boostGrenzeFuer(100, 0, 100, 50)).toBe(100);
  });
});

describe("berechneQuote", () => {
  it("normales Team ohne Polster: Quote bleibt nahe der Grundquote, nie ueber dem, was Puffer und Polster tragen", () => {
    const q = berechneQuote({ ...basis, polsterC: 0, vertrauen: 5, betriebsergebnisC: 0 });
    expect(q.punkte).toBeLessThanOrEqual(q.boostMax + 1e-9);
    expect(q.punkte).toBeGreaterThanOrEqual(QUOTE_MIN);
    expect(q.boost).toBe(0);
  });
  it("die Grundquote kommt aus dem Vertrauen und ist nicht pauschal 110: Vertrauen 4 gibt weniger, Vertrauen 8 mehr", () => {
    const tief = berechneQuote({ ...basis, vertrauen: 4, quoteVorher: 100, grundVorher: 100 });
    const mittel = berechneQuote({ ...basis, vertrauen: 6, quoteVorher: 100, grundVorher: 100 });
    const hoch = berechneQuote({ ...basis, vertrauen: 8, quoteVorher: 100, grundVorher: 100 });
    expect(tief.grund).toBeLessThan(mittel.grund);
    expect(hoch.grund).toBeGreaterThan(mittel.grund);
    expect(mittel.grund).toBeLessThan(110);
  });
  it("Daempfung: Grundquote und Boost bewegen sich hoechstens 10 Punkte je Saison nach oben", () => {
    const hoch = berechneQuote({ ...basis, polsterC: 80, ehrgeiz: 9, finanzwert: 2, quoteVorher: 100, grundVorher: 100, boostVorher: 0 });
    expect(hoch.ziel).toBeGreaterThan(125);
    expect(hoch.grund).toBeLessThanOrEqual(100 + QUOTE_SCHRITT);
    expect(hoch.boost).toBeLessThanOrEqual(QUOTE_SCHRITT);
    const tief = berechneQuote({ ...basis, polsterC: -10, vertrauen: 2, betriebsergebnisC: -30, quoteVorher: 100, grundVorher: 100 });
    expect(tief.punkte).toBe(100 - QUOTE_SCHRITT);
  });
  it("Kasse unter der Ruecklage: Grundquote hoechstens 90, kein Boost", () => {
    const q = berechneQuote({ ...basis, polsterC: -5, ehrgeiz: 9, finanzwert: 2 });
    expect(q.grund).toBeLessThanOrEqual(90);
    expect(q.boost).toBe(0);
    expect(q.zeilen.some((z) => z.schluessel === "boost")).toBe(false);
  });
  it("Boost nur fuer gesunde Teams: Grundquote unter 90 oder eingebrochene feste Einnahmen sperren ihn, der Rueckzug ist gedaempft (hoechstens 15, in der Krise 25 Punkte je Saison)", () => {
    const voll = { ...basis, polsterC: 70, ehrgeiz: 9, finanzwert: 2, quoteVorher: 130, grundVorher: 105, boostVorher: 25 };
    expect(berechneQuote(voll).boost).toBeGreaterThan(0);
    const krise = berechneQuote({ ...voll, festeVorjahr: 120 });
    expect(krise.punkte).toBeGreaterThanOrEqual(130 - QUOTE_FALL_KRISE);
    expect(krise.punkte).toBeLessThan(130);
    expect(krise.zeilen.some((z) => z.schluessel === "boost")).toBe(krise.boost > 0);
    const schwach = berechneQuote({ ...voll, vertrauen: 1, betriebsergebnisC: -40 });
    expect(schwach.punkte).toBeGreaterThanOrEqual(130 - QUOTE_FALL_SCHRITT);
  });
  it("Angriffslust: bescheiden und sparsam bekommen keinen Boost, ehrgeizig und draengend den vollen, normal die Haelfte", () => {
    const reich = { ...basis, polsterC: 70, quoteVorher: 130, grundVorher: 105, boostVorher: 45 };
    const sparsam = berechneQuote({ ...reich, ehrgeiz: 2, finanzwert: 9 });
    const draengend = berechneQuote({ ...reich, ehrgeiz: 9, finanzwert: 2 });
    const normal = berechneQuote({ ...reich });
    expect(sparsam.punkte).toBeGreaterThanOrEqual(130 - QUOTE_FALL_SCHRITT);
    expect(sparsam.boost).toBeLessThan(draengend.boost);
    expect(draengend.boost).toBeGreaterThan(normal.boost);
    expect(normal.boost).toBeGreaterThan(0);
    expect(draengend.boost).toBeLessThanOrEqual(0.5 * draengend.grund + 1e-9);
  });
  it("Rueckzug gedaempft: Quote faellt je Saison um hoechstens 15 Punkte (Polster 0), in der Krise (Kasse unter der Ruecklage) um hoechstens 25", () => {
    const q = berechneQuote({ ...basis, polsterC: 0, ehrgeiz: 9, finanzwert: 2, quoteVorher: 150, grundVorher: 100, boostVorher: 50 });
    expect(q.punkte).toBe(150 - QUOTE_FALL_SCHRITT);
    expect(q.boost).toBeCloseTo(q.punkte - q.grund, 6);
    const krise = berechneQuote({ ...basis, polsterC: -10, ehrgeiz: 9, finanzwert: 2, quoteVorher: 150, grundVorher: 100, boostVorher: 50 });
    expect(krise.punkte).toBe(150 - QUOTE_FALL_KRISE);
    const crash = berechneQuote({ ...basis, polsterC: 20, feste: 60, festeVorjahr: 80, ehrgeiz: 9, finanzwert: 2, quoteVorher: 150, grundVorher: 100, boostVorher: 50 });
    expect(crash.punkte).toBe(150 - QUOTE_FALL_KRISE);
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
      const q = berechneQuote({ ...basis, polsterC, vertrauen: v, quoteVorher: q0, grundVorher: Math.min(q0, 110), boostVorher: Math.max(0, q0 - 110), ehrgeiz: 9, finanzwert: 2 });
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

describe("Haltung: Ambition und Finanzstil bestimmen, wie viel Polster fuer hohe Prozente noetig ist", () => {
  it("Haltung: ehrgeizig und draengend positiv, bescheiden und sparsam negativ, normal 0", () => {
    expect(haltungFuer(5.5, 5.5)).toBeCloseTo(0, 6);
    expect(haltungFuer(8, 3)).toBeGreaterThan(0.4);
    expect(haltungFuer(2, 10)).toBeLessThan(-0.8);
    expect(haltungFuer(10, 1)).toBe(1);
  });
  it("gleiche Lage, gleiche Grundquote: das aggressive Team erreicht eine hoehere Grenze als das normale, das Sicherheitsteam eine niedrigere", () => {
    const agg = boostGrenzeFuer(100, 80, 100, 20, deckungFuerHaltung(haltungFuer(8, 3)));
    const norm = boostGrenzeFuer(100, 80, 100, 20);
    const sich = boostGrenzeFuer(100, 80, 100, 20, deckungFuerHaltung(haltungFuer(3, 8)));
    expect(agg).toBeGreaterThan(norm);
    expect(norm).toBeGreaterThan(sich);
  });
  it("das aggressive Team braucht fuer dieselbe Quote weniger Polster", () => {
    const polsterFuer = (h: number, ziel: number) => {
      let p = 0;
      while (boostGrenzeFuer(100, 80, 100, p, deckungFuerHaltung(h)) < ziel && p < 500) p += 0.5;
      return p;
    };
    expect(polsterFuer(0.8, 125)).toBeLessThan(polsterFuer(0, 125));
    expect(polsterFuer(0, 125)).toBeLessThan(polsterFuer(-0.8, 125));
  });
  it("Grundquote, 50-%-Grenze und 150 bleiben fuer jede Haltung", () => {
    expect(boostGrenzeFuer(90, 80, 100, 900, deckungFuerHaltung(1))).toBeCloseTo(135, 6);
    expect(boostGrenzeFuer(100, 80, 100, 900, deckungFuerHaltung(1))).toBe(QUOTE_MAX);
  });
});

describe("Sonderregel: sparsames Team (Cash Creators) mit grossem Polster greift voll an", () => {
  const cc: QuoteEingabe = { ...basis, finanzwert: 10, ehrgeiz: 2, quoteVorher: 110, grundVorher: 100, boostVorher: 10, feste: 80, planbar: 100 };
  it("ohne grosses Polster (unter 1 Saison feste) gibt es keinen Boost", () => {
    expect(berechneQuote({ ...cc, polsterC: 60 }).boost).toBe(0);
    expect(berechneQuote({ ...cc, polsterC: 60 }).wucht).toBe(false);
  });
  it("mit grossem Polster (ab 1 Saison feste) greift es an: Boost ueber 0, Marke wucht", () => {
    const q = berechneQuote({ ...cc, polsterC: 90 });
    expect(q.wucht).toBe(true);
    expect(q.boost).toBeGreaterThan(0);
    expect(q.boostMax).toBeGreaterThan(q.grund + WUCHT_MIN_BOOST);
    expect(q.punkte).toBeLessThanOrEqual(QUOTE_MAX);
    expect(q.zeilen.some((z) => z.schluessel === "boost" && z.text.includes("voller Angriff"))).toBe(true);
  });
  it("ein sparsames Team ohne Sonderregel (normale Haltung) bekommt dasselbe nicht: nur Finanzwert 5", () => {
    expect(berechneQuote({ ...cc, finanzwert: 5, ehrgeiz: 2, polsterC: 90 }).wucht).toBe(false);
  });
  it("Vorschau ueber 3 Saisons deckelt den Angriff: bei knappem Polster traegt die Vorschau weniger als die Deckung, bei dichtem Verbrauch zieht sich das Team zurueck", () => {
    const polster = 0.62 * 80;
    const q = berechneQuote({ ...cc, polsterC: polster, wuchtVorher: true, quoteVorher: 130, grundVorher: 106, boostVorher: 24 });
    expect(q.wucht).toBe(true);
    expect(q.boostMax).toBeCloseTo(vorschauGrenzeFuer(80, 100, polster), 1);
    expect(q.boostMax).toBeLessThan(boostGrenzeFuer(q.grund, 80, 100, polster, DECKUNG_WUCHT));
    // Polster verbraucht (unter 0,6 Saisons): Rueckzug, Boost faellt sofort auf 0.
    const rueck = berechneQuote({ ...cc, polsterC: 0.5 * 80, wuchtVorher: true, quoteVorher: 130, grundVorher: 106, boostVorher: 24 });
    expect(rueck.wucht).toBe(false);
    expect(rueck.punkte).toBeGreaterThanOrEqual(130 - QUOTE_FALL_SCHRITT);
    expect(rueck.punkte).toBeLessThan(130);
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
  it("Deckel +50 % von G und 150 bleiben, Daempfung +10 je Saison bleibt", () => {
    const q = berechneQuote({ ...cc, polsterC: 400, quoteVorher: 100, grundVorher: 100, boostVorher: 0 });
    expect(q.boost).toBeLessThanOrEqual(QUOTE_SCHRITT);
    expect(q.boostMax).toBeLessThanOrEqual(QUOTE_MAX);
    expect(q.boostMax - q.grund).toBeLessThanOrEqual(0.5 * q.grund + 1e-9);
    expect(DECKUNG_WUCHT.laufzeit).toBeLessThan(2);
  });
});
