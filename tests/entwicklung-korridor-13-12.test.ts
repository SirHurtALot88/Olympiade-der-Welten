import { afterEach, describe, expect, it } from "vitest";

import {
  aktuellerSpieltagUnberuehrt,
  entwicklungKorridorNeu4Fuer,
  entwicklungMinusBremseNeu5Fuer,
  entwicklungNeuFuer,
  entwicklungVerteilungFuer,
  entwicklungsRegelFuer,
  entwicklungsRegelSchalter,
  stempleEntwicklungsRegelNachLaden,
} from "@/lib/resolve/entwicklung-regel";
import {
  ENTWICKLUNGS_PARAMETER_NEU3,
  ENTWICKLUNGS_PARAMETER_NEU4,
  ENTWICKLUNGS_PARAMETER_NEU5,
  entwicklungsParameterFuer,
  schwungFaktor,
} from "@/lib/training/entwicklung-neu";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";
import { fuehreTagZusammen } from "@/lib/training/entwicklung-tag";
import { kappeZuwachsAufRest, saisonBremsFaktor, saisonMinusBremsFaktor, saisonRestFuer, saisonZuwachsMaxFuer } from "@/lib/training/saison-zuwachs-deckel";

type Regel = "neu2" | "neu3" | "neu4" | "neu5";

/** Eine laufende Battle-Saison mit zwei gebuchten Spieltagen (md-1, md-2); md-3 ist der aktuelle. */
function laufend(regel: Regel, opts: { verlaufHeute?: boolean; status?: string } = {}) {
  const eintrag = (m: string) => ({ m, s: "t", d: "x", z: {}, p: {}, a: {} });
  const verlauf = [eintrag("md-1"), eintrag("md-2"), ...(opts.verlaufHeute ? [eintrag("md-3")] : [])];
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: "season-1", entwicklungsRegel: { seasonId: "season-1", regel } },
    matchdayState: { matchdayId: "md-3", status: opts.status ?? "open", resolvedFixtureIds: [] },
    players: [{ seasonTrainingAccumulator: { seasonId: "season-1", verlauf } }],
    playerProgressionEvents: [],
  } as never;
}

function stand(regel: Regel) {
  return { season: { id: "s" }, seasonState: { seasonId: "s", entwicklungsRegel: { seasonId: "s", regel } } } as never;
}

afterEach(() => {
  delete process.env.OLY_ENTWICKLUNG;
});

describe("Entwicklung neu4 (Korridor, 13.12.)", () => {
  it("Vorgabe ist neu7, Rueckweg ueber OLY_ENTWICKLUNG=neu5, neu4, neu3 und neu2", () => {
    delete process.env.OLY_ENTWICKLUNG;
    expect(entwicklungsRegelSchalter()).toBe("neu7");
    process.env.OLY_ENTWICKLUNG = "neu4";
    expect(entwicklungsRegelSchalter()).toBe("neu4");
    process.env.OLY_ENTWICKLUNG = "neu3";
    expect(entwicklungsRegelSchalter()).toBe("neu3");
    process.env.OLY_ENTWICKLUNG = "neu2";
    expect(entwicklungsRegelSchalter()).toBe("neu2");
    process.env.OLY_ENTWICKLUNG = "alt";
    expect(entwicklungsRegelSchalter()).toBe("alt");
  });

  it("neu4 ist eine Verteilungs-Saison der neuen Entwicklung", () => {
    expect(entwicklungNeuFuer(stand("neu4"))).toBe(true);
    expect(entwicklungVerteilungFuer(stand("neu4"))).toBe(true);
    expect(entwicklungKorridorNeu4Fuer(stand("neu4"))).toBe(true);
    expect(entwicklungKorridorNeu4Fuer(stand("neu3"))).toBe(false);
  });

  it("Parameter: neu4 hat den Deckel 20, neu2 und neu3 behalten 30", () => {
    expect(entwicklungsParameterFuer(stand("neu4")).saisonZuwachsMax).toBe(20);
    expect(entwicklungsParameterFuer(stand("neu3")).saisonZuwachsMax).toBe(30);
    expect(entwicklungsParameterFuer(stand("neu2")).saisonZuwachsMax).toBe(30);
    expect(ENTWICKLUNGS_PARAMETER_NEU4.saisonZuwachsMax).toBe(20);
    expect(ENTWICKLUNGS_PARAMETER_NEU3.saisonZuwachsMax).toBe(30);
  });

  it("Saison-Deckel: der Rest folgt dem Stempel (20 bei neu4, 30 bei neu3)", () => {
    const flach = Object.fromEntries(PROGRESSION_ATTRIBUTE_ORDER.map((a) => [a, 40]));
    const spieler = { attributeSheetStats: { ...flach, stamina: 46 }, seasonTrainingAccumulator: { seasonId: "season-1", startAttribute: flach } } as never;
    const mitDeckel = (regel: Regel) =>
      ({
        scenarioMeta: { gameMode: "battle" },
        season: { id: "season-1" },
        seasonState: {
          seasonId: "season-1",
          entwicklungsRegel: { seasonId: "season-1", regel },
          saisonZuwachsDeckel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] },
        },
      }) as never;
    expect(saisonZuwachsMaxFuer(mitDeckel("neu4"))).toBe(20);
    expect(saisonRestFuer({ gameState: mitDeckel("neu4"), player: spieler })!.summe).toBeCloseTo(14, 5);
    expect(saisonRestFuer({ gameState: mitDeckel("neu3"), player: spieler })!.summe).toBeCloseTo(24, 5);
  });
});

describe("Umstempeln einer laufenden Saison (Live-Stand lief auf neu2)", () => {
  it("neu2 mit gebuchten Spieltagen wird ab dem naechsten Spieltag neu4", () => {
    const geladen = stempleEntwicklungsRegelNachLaden(laufend("neu2"), "neu4");
    expect(entwicklungsRegelFuer(geladen)).toBe("neu4");
    expect(stempleEntwicklungsRegelNachLaden(geladen, "neu4")).toBe(geladen);
  });

  it("Rueckweg: neu4 laeuft ab dem naechsten Spieltag zurueck auf neu3 oder neu2", () => {
    expect(entwicklungsRegelFuer(stempleEntwicklungsRegelNachLaden(laufend("neu4"), "neu3"))).toBe("neu3");
    expect(entwicklungsRegelFuer(stempleEntwicklungsRegelNachLaden(laufend("neu4"), "neu2"))).toBe("neu2");
  });

  it("nicht, sobald der aktuelle Spieltag gebucht oder halb gebucht ist", () => {
    const gebucht = laufend("neu2", { verlaufHeute: true });
    expect(aktuellerSpieltagUnberuehrt(gebucht, "season-1")).toBe(false);
    expect(stempleEntwicklungsRegelNachLaden(gebucht, "neu4")).toBe(gebucht);
    const gewertet = laufend("neu2", { status: "resolved" });
    expect(stempleEntwicklungsRegelNachLaden(gewertet, "neu4")).toBe(gewertet);
  });

  it("alt und neu bleiben, wie sie sind (keine Entwicklung auf die neue Form)", () => {
    const alt = laufend("neu2");
    (alt as { seasonState: { entwicklungsRegel: { regel: string } } }).seasonState.entwicklungsRegel.regel = "neu";
    expect(stempleEntwicklungsRegelNachLaden(alt, "neu4")).toBe(alt);
  });
});

describe("Weiche Bremse vor dem Saison-Deckel (neu4)", () => {
  const p4 = ENTWICKLUNGS_PARAMETER_NEU4;

  it("Faktor 1 bis zum Start, danach fallend, am Deckel 0; neu3 hat keine Bremse", () => {
    expect(saisonBremsFaktor(-5, p4)).toBe(1);
    expect(saisonBremsFaktor(p4.saisonTaperStart, p4)).toBe(1);
    const mitte = saisonBremsFaktor((p4.saisonTaperStart + p4.saisonZuwachsMax) / 2, p4);
    expect(mitte).toBeGreaterThan(0.5);
    expect(mitte).toBeLessThan(1);
    expect(saisonBremsFaktor(p4.saisonZuwachsMax, p4)).toBe(0);
    expect(saisonBremsFaktor(99, p4)).toBe(0);
    expect(saisonBremsFaktor(25, ENTWICKLUNGS_PARAMETER_NEU3)).toBe(1);
  });

  it("der Faktor faellt monoton, je mehr die Saison schon gebracht hat", () => {
    let vorher = 1;
    for (let n = 0; n <= 20; n += 1) {
      const f = saisonBremsFaktor(n, p4);
      expect(f).toBeLessThanOrEqual(vorher + 1e-12);
      vorher = f;
    }
  });

  it("Training und Leistung des Tages werden gebremst, Abbau und negative Leistung nicht", () => {
    const rest = { summe: 5, jeAttribut: { power: 5 }, faktor: 0.5 } as never;
    expect(kappeZuwachsAufRest({ power: 2 }, rest)).toEqual({ power: 1 });
    const ohne = fuehreTagZusammen({ vorher: { power: 40 }, deckel: { power: 90 }, t: {}, a: { power: 1 }, l: { power: 2 }, saisonRest: { summe: 50, jeAttribut: { power: 50 }, faktor: 1 } as never });
    const mit = fuehreTagZusammen({ vorher: { power: 40 }, deckel: { power: 90 }, t: {}, a: { power: 1 }, l: { power: 2 }, saisonRest: { summe: 50, jeAttribut: { power: 50 }, faktor: 0.5 } as never });
    expect(mit.p.power).toBeCloseTo((ohne.p.power ?? 0) / 2, 3);
    expect(mit.a.power).toBe(ohne.a.power);
    const minus = fuehreTagZusammen({ vorher: { power: 40 }, deckel: { power: 90 }, t: {}, a: {}, l: { power: -2 }, saisonRest: { summe: 50, jeAttribut: { power: 50 }, faktor: 0.2 } as never });
    expect(minus.p.power).toBeCloseTo(-2, 3);
  });

  it("ohne Bremse (faktor fehlt oder 1) rechnet alles bit-gleich wie zuvor", () => {
    const zuwachs = { power: 1.234, will: 0.5 };
    expect(kappeZuwachsAufRest(zuwachs, { summe: 99, jeAttribut: { power: 99, will: 99 }, faktor: 1 } as never)).toBe(zuwachs);
  });
});

describe("Weiche Bremse nach unten (neu5, 14.12.)", () => {
  const p5 = ENTWICKLUNGS_PARAMETER_NEU5;

  it("neu5 ist neu4 plus Minus-Bremse; neu4 und aeltere bremsen nach unten nicht", () => {
    expect(entwicklungKorridorNeu4Fuer(stand("neu5"))).toBe(true);
    expect(entwicklungMinusBremseNeu5Fuer(stand("neu5"))).toBe(true);
    expect(entwicklungMinusBremseNeu5Fuer(stand("neu4"))).toBe(false);
    expect(entwicklungsParameterFuer(stand("neu5")).saisonMinusStart).toBe(p5.saisonMinusStart);
    expect(entwicklungsParameterFuer(stand("neu4")).saisonMinusStart).toBeGreaterThanOrEqual(entwicklungsParameterFuer(stand("neu4")).saisonMinusMax);
    expect(saisonMinusBremsFaktor(-40, ENTWICKLUNGS_PARAMETER_NEU4)).toBe(1);
    expect(saisonMinusBremsFaktor(-40, ENTWICKLUNGS_PARAMETER_NEU3)).toBe(1);
  });

  it("neu5 hat keinen negativen Schwung (Faktor 1), neu4 weiter bis 4,6-fach; positiver Schwung bleibt", () => {
    expect(schwungFaktor(-20, -1, p5)).toBe(1);
    expect(schwungFaktor(-20, -1, ENTWICKLUNGS_PARAMETER_NEU4)).toBeGreaterThan(4);
    expect(schwungFaktor(15, 1, p5)).toBe(schwungFaktor(15, 1, ENTWICKLUNGS_PARAMETER_NEU4));
  });

  it("Faktor 1 bis zum Start, danach fallend, am Rand 0; Zuwachs bremst das nie", () => {
    expect(saisonMinusBremsFaktor(5, p5)).toBe(1);
    expect(saisonMinusBremsFaktor(-p5.saisonMinusStart, p5)).toBe(1);
    expect(saisonMinusBremsFaktor(-p5.saisonMinusMax, p5)).toBe(0);
    expect(saisonMinusBremsFaktor(-99, p5)).toBe(0);
    let vorher = 1;
    for (let n = 0; n >= -20; n -= 1) {
      const f = saisonMinusBremsFaktor(n, p5);
      expect(f).toBeLessThanOrEqual(vorher + 1e-12);
      vorher = f;
    }
  });

  it("Abbau und negative Leistung werden gebremst, Zuwachs nicht", () => {
    const rest = (minusFaktor: number) => ({ summe: 50, jeAttribut: { power: 50 }, faktor: 1, minusFaktor }) as never;
    const ohne = fuehreTagZusammen({ vorher: { power: 40 }, deckel: { power: 90 }, t: {}, a: { power: 1 }, l: { power: -2 }, saisonRest: rest(1) });
    const mit = fuehreTagZusammen({ vorher: { power: 40 }, deckel: { power: 90 }, t: {}, a: { power: 1 }, l: { power: -2 }, saisonRest: rest(0.5) });
    expect(mit.a.power).toBeCloseTo((ohne.a.power ?? 0) / 2, 3);
    expect(mit.p.power).toBeCloseTo((ohne.p.power ?? 0) / 2, 3);
    const plus = fuehreTagZusammen({ vorher: { power: 40 }, deckel: { power: 90 }, t: { power: 1 }, a: {}, l: { power: 2 }, saisonRest: rest(0.2) });
    const plusOhne = fuehreTagZusammen({ vorher: { power: 40 }, deckel: { power: 90 }, t: { power: 1 }, a: {}, l: { power: 2 }, saisonRest: rest(1) });
    expect(plus).toEqual(plusOhne);
  });

  it("ohne minusFaktor (alte Rest-Objekte, neu4) rechnet alles wie zuvor", () => {
    const alt = fuehreTagZusammen({ vorher: { power: 40 }, deckel: { power: 90 }, t: {}, a: { power: 1 }, l: { power: -2 }, saisonRest: { summe: 50, jeAttribut: { power: 50 }, faktor: 1 } as never });
    const mit1 = fuehreTagZusammen({ vorher: { power: 40 }, deckel: { power: 90 }, t: {}, a: { power: 1 }, l: { power: -2 }, saisonRest: { summe: 50, jeAttribut: { power: 50 }, faktor: 1, minusFaktor: 1 } as never });
    expect(mit1).toEqual(alt);
  });

  it("Rueckweg: neu5 laeuft ab dem naechsten Spieltag zurueck auf neu4; neu4 wird neu5", () => {
    expect(entwicklungsRegelFuer(stempleEntwicklungsRegelNachLaden(laufend("neu5"), "neu4"))).toBe("neu4");
    expect(entwicklungsRegelFuer(stempleEntwicklungsRegelNachLaden(laufend("neu4"), "neu5"))).toBe("neu5");
  });
});
