import { describe, expect, it } from "vitest";

import voelker from "@/data/source/voelker-verhaeltnis.json";
import {
  PASSUNG_AEHNLICH_BIS,
  PASSUNG_ANDERS_AB,
  passungAusWerten,
  passungGeschichten,
  passungVon,
  passungWortFuer,
  type PassungGrundId,
  type PassungSeite,
} from "@/lib/beziehungen/passung";
import { loreBeziehungPaare, type LorePaar } from "@/lib/beziehungen/lore-beziehungen";
import { PERSOENLICHKEITS_WERTE, type PersoenlichkeitsWerte } from "@/lib/persoenlichkeit/persoenlichkeit-kern";

const werte = (w: Partial<PersoenlichkeitsWerte> = {}, mitte = 50): PersoenlichkeitsWerte =>
  Object.fromEntries(PERSOENLICHKEITS_WERTE.map((k) => [k, w[k] ?? mitte])) as PersoenlichkeitsWerte;
/** Alle neun Werte um `d` versetzt: Abstand genau `d`, ohne eine Schwelle zu reissen (50 gegen 50 + d). */
const versetzt = (d: number): PassungSeite => ({ werte: werte({}, 50 + d) });
/**
 * Zwei Seiten mit mittlerem Abstand (weder aehnlich noch ganz anders), damit nur die gepruefte Zeile zaehlt. Aufgefuellt wird ueber
 * Professionalitaet, Nervenstaerke und Loyalitaet, die in keiner Regel vorkommen.
 */
const paar = (a: Partial<PersoenlichkeitsWerte>, b: Partial<PersoenlichkeitsWerte>, restA: Omit<PassungSeite, "werte"> = {}, restB: Omit<PassungSeite, "werte"> = {}, optionen = {}) => {
  const [x, y] = [werte(a), werte(b)];
  const offen = 140 - PERSOENLICHKEITS_WERTE.reduce((s, k) => s + Math.abs(x[k] - y[k]), 0);
  const fuellung = { PRO: 50 + offen / 3, NER: 50 + offen / 3, LOY: 50 + offen / 3 };
  return passungAusWerten({ werte: x, ...restA }, { werte: { ...y, ...fuellung }, ...restB }, optionen);
};
const ids = (p: { gruende: Array<{ id: PassungGrundId }> }) => p.gruende.map((g) => g.id);

describe("passung: Charakter", () => {
  it("der Hilfsaufbau allein ergibt keinen Grund", () => {
    expect(ids(paar({}, {}))).toEqual([]);
  });

  it("ticken ähnlich bzw. ganz anders nach dem Abstand", () => {
    expect(ids(passungAusWerten(versetzt(0), versetzt(Math.floor(PASSUNG_AEHNLICH_BIS))))).toEqual(["aehnlich"]);
    expect(ids(passungAusWerten(versetzt(0), versetzt(15)))).toEqual([]);
    expect(ids(passungAusWerten(versetzt(-10), versetzt(PASSUNG_ANDERS_AB - 10)))).toEqual(["ganz-anders"]);
  });

  it("beide teamdienlich zählt erst ab 63 bei beiden", () => {
    expect(ids(paar({ TEA: 63 }, { TEA: 63 }))).toEqual(["teamdienlich"]);
    expect(ids(paar({ TEA: 63 }, { TEA: 62 }))).toEqual([]);
  });

  it("zwei Hitzköpfe ab Aggressivität 63", () => {
    expect(ids(paar({ AGG: 63 }, { AGG: 63 }))).toEqual(["hitzkoepfe"]);
    expect(ids(paar({ AGG: 90 }, { AGG: 62 }))).toEqual([]);
  });

  it("einer führt, der andere folgt: in beide Richtungen, ab 63 gegen 37", () => {
    expect(ids(paar({ FUE: 63 }, { FUE: 37 }))).toEqual(["fuehrt-folgt"]);
    expect(ids(paar({ FUE: 30 }, { FUE: 80 }))).toEqual(["fuehrt-folgt"]);
    expect(ids(paar({ FUE: 80 }, { FUE: 38 }))).toEqual([]);
  });

  it("Rampenlicht braucht bei beiden RAM 63 und dazu Ehrgeiz oder Führung", () => {
    expect(ids(paar({ RAM: 63, EHR: 63 }, { RAM: 63, FUE: 63 }))).toEqual(["rampenlicht"]);
    expect(ids(paar({ RAM: 90, EHR: 90 }, { RAM: 90 }))).toEqual([]);
  });

  it("fair gegen dreckig: in beide Richtungen", () => {
    expect(ids(paar({ FAI: 70 }, { FAI: 37 }))).toEqual(["fair-dreckig"]);
    expect(ids(paar({ FAI: 20 }, { FAI: 63 }))).toEqual(["fair-dreckig"]);
    expect(ids(paar({ FAI: 20 }, { FAI: 20 }))).toEqual([]);
  });

  it("Gesinnung gut gegen böse; neutral trennt nicht", () => {
    expect(ids(paar({}, {}, { alignment: "R-G" }, { alignment: "C-B" }))).toEqual(["gut-boese"]);
    for (const alignment of ["C-G", "N", "Neutral", "R-N", null]) {
      expect(ids(paar({}, {}, { alignment: "R-G" }, { alignment }))).toEqual([]);
    }
  });
});

describe("passung: Volk", () => {
  const volk = (a: string | null, b: string | null) => paar({}, {}, { race: a }, { race: b });

  it("gleiches Volk zählt +1, auch bei Voidborn und Menschen", () => {
    expect(volk("Dwarf", "Dwarf").gruende).toEqual([{ id: "volk-gleich", punkte: 1, text: "gleiches Volk (beide Zwerge)" }]);
    expect(volk("Voidborn", "Voidborn").punkte).toBe(1);
    expect(volk("Human", "Human").punkte).toBe(1);
  });

  it("jede Zeile der Völker-Tabelle, in beide Richtungen", () => {
    for (const [a, b] of voelker.feindlich) {
      for (const p of [volk(a!, b!), volk(b!, a!)]) expect(ids(p), `${a}/${b}`).toEqual(["volk-feindlich"]);
    }
    for (const gruppe of voelker.verbunden) {
      for (const a of gruppe) {
        for (const b of gruppe) if (a !== b) expect(ids(volk(a, b)), `${a}/${b}`).toEqual(["volk-verbunden"]);
      }
    }
    expect(volk("Elf", "Dwarf").gruende[0]!.text).toBe("Elfen und Zwerge mögen sich nicht");
  });

  it("Voidborn mag keiner; Menschen sind zu allen anderen neutral", () => {
    for (const andere of Object.keys(voelker.mehrzahl).filter((v) => v !== "Voidborn")) {
      expect(volk(andere, "Voidborn").punkte, andere).toBe(-1);
      if (andere !== "Human") expect(volk("Human", andere).punkte, andere).toBe(0);
    }
  });

  it("ohne Volk kein Punkt, und nie mehr als einer", () => {
    expect(volk(null, "Elf").gruende).toEqual([]);
    for (const a of Object.keys(voelker.mehrzahl)) {
      for (const b of Object.keys(voelker.mehrzahl)) expect(volk(a, b).gruende.length).toBeLessThanOrEqual(1);
    }
  });
});

describe("passung: Vorgeschichte", () => {
  const geschichte = (aZuB: LorePaar["aZuB"], bZuA: LorePaar["bZuA"]) => ({ aZuB, bZuA, anlass: "alte Sache" });
  /** Paar mit einem reinen Charakter-Urteil von +3, 0 oder -3, dazu die Geschichte. */
  const mit = (charakter: -3 | 0 | 3, aZuB: LorePaar["aZuB"], bZuA: LorePaar["bZuA"]) => {
    const g = { geschichte: geschichte(aZuB, bZuA) };
    if (charakter === 3) return paar({ TEA: 70, FUE: 70 }, { TEA: 70, FUE: 30 }, { race: "Elf" }, { race: "Elf" }, g);
    if (charakter === -3) return paar({ AGG: 70, FAI: 70 }, { AGG: 70, FAI: 30 }, { alignment: "R-G" }, { alignment: "C-B" }, g);
    return paar({}, {}, {}, {}, g);
  };

  it("Feindschaft heißt reibt sich, auch wenn das Wesen passt", () => {
    expect(mit(0, "erzfeind", "rivale")).toMatchObject({ punkte: -2, wort: "reibt-sich" });
    expect(mit(3, "rivale", "rivale").wort).toBe("reibt-sich");
    expect(mit(3, "rivale", null).wort).toBe("reibt-sich");
    expect(mit(3, "erzfeind", "freund").wort).toBe("reibt-sich");
    expect(mit(-3, "rivale", "rivale").punkte).toBe(-3);
  });

  it("Liebe, Familie und Freundschaft heißen passt, auch wenn das Wesen reibt", () => {
    expect(mit(-3, "bund", "bund")).toMatchObject({ punkte: 2, wort: "passt" });
    expect(mit(-3, "freund", null).wort).toBe("passt");
    expect(mit(-3, "freund", "bekannter").wort).toBe("passt");
    expect(mit(3, "freund", "freund").punkte).toBe(3);
  });

  it("einseitig (einer mag, der andere reibt sich) bleibt neutral", () => {
    for (const gegen of ["rivale", "reibung"] as const) {
      for (const charakter of [-3, 0, 3] as const) expect(mit(charakter, "freund", gegen).wort, `${gegen} ${charakter}`).toBe("neutral");
    }
  });

  it("Bekanntschaft verhindert nur „reibt sich“, Reibung nur „passt“", () => {
    expect(mit(-3, "bekannter", "bekannter").wort).toBe("neutral");
    expect(mit(3, "bekannter", null).wort).toBe("passt");
    expect(mit(3, "reibung", "reibung").wort).toBe("neutral");
    expect(mit(-3, "reibung", null).wort).toBe("reibt-sich");
    expect(mit(-3, "bekannter", "reibung").wort).toBe("reibt-sich");
  });

  it("steht als Satz dabei, und ein Volk-Punkt dagegen entfällt", () => {
    expect(mit(0, "freund", "freund").geschichte).toBe("Ihre Geschichte verbindet: alte Sache");
    expect(mit(0, "rivale", null).geschichte).toBe("Ihre Geschichte trennt: alte Sache");
    expect(mit(0, "freund", "rivale").geschichte).toBe("Ihre Geschichte ist einseitig: alte Sache");
    expect(mit(0, null, null).geschichte).toBeNull();
    const volk = (a: string, b: string, stufe: LorePaar["aZuB"]) => paar({}, {}, { race: a }, { race: b }, { geschichte: geschichte(stufe, stufe) });
    expect(volk("Elf", "Dwarf", "bund").gruende).toEqual([]);
    expect(volk("Elf", "Elf", "erzfeind").gruende).toEqual([]);
    const vonChris = { aZuB: "bund" as const, bZuA: "bund" as const, anlass: "Aus der Vorgeschichte: Verlobt." };
    expect(paar({}, {}, {}, {}, { geschichte: vonChris }).geschichte).toBe("Ihre Geschichte verbindet: Verlobt.");
  });

  it("echte Paare: die Feinde reiben sich, die Verlobten passen", () => {
    const paare = loreBeziehungPaare();
    const nachschlagen = passungGeschichten(paare);
    const leer = { werte: werte() };
    const wort = (a: string, b: string) => passungAusWerten(leer, leer, { geschichte: nachschlagen(a, b) }).wort;
    expect(wort("player-0705-shadowhunter", "player-1001-the-dark-lady")).toBe("reibt-sich");
    const verlobt = paare.find((p) => p.anlass === "Aus der Vorgeschichte: Verlobt.")!;
    expect(wort(verlobt.a, verlobt.b)).toBe("passt");
  });

  it("wird je Paar in beliebiger Reihenfolge gefunden und richtig herum gedreht", () => {
    const nachschlagen = passungGeschichten([{ a: "x", b: "y", aZuB: "freund", bZuA: null, anlass: "Anlass" }]);
    expect(nachschlagen("x", "y")).toEqual({ aZuB: "freund", bZuA: null, anlass: "Anlass" });
    expect(nachschlagen("y", "x")).toEqual({ aZuB: null, bZuA: "freund", anlass: "Anlass" });
    expect(nachschlagen("x", "z")).toBeNull();
    expect(passungGeschichten(loreBeziehungPaare())("y", "z")).toBeNull();
  });
});

describe("passung: Wort und echte Spielerdaten", () => {
  it("ab +2 passt, ab −2 reibt sich", () => {
    expect([2, 1, 0, -1, -2].map(passungWortFuer)).toEqual(["passt", "neutral", "neutral", "neutral", "reibt-sich"]);
  });

  it("rechnet aus Traits, ist symmetrisch und nennt keine Zahlen", () => {
    const a = { race: "Elf", alignment: "R-G", className: "Paladin", subclasses: [], traitsPositive: ["Fair", "Altruistic"], traitsNegative: [] };
    const b = { race: "Orc", alignment: "C-B", className: "Berserker", subclasses: [], traitsPositive: ["FiredUp"], traitsNegative: ["Renegade", "ColdBlooded"] };
    const hin = passungVon(a, b);
    expect(passungVon(b, a)).toEqual(hin);
    expect(hin.wort).toBe("reibt-sich");
    expect(hin.gruende.map((g) => g.text).join(" ")).not.toMatch(/\d/);
  });
});
