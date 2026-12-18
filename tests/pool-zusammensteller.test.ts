import { describe, expect, it } from "vitest";
import {
  karteiblatt,
  poolVersuchSaat,
  ziehePool,
  type PoolEintrag,
  type PoolRegeln,
} from "@/lib/resolve/pool-zusammensteller";

const FAMILIEN = ["koerper", "kopf", "leute", "wille"];
const POOL: PoolEintrag[] = Array.from({ length: 12 }, (_, i) => ({
  id: `h${String(i + 1).padStart(2, "0")}`,
  familie: FAMILIEN[i % 4] as string,
  spanne: 5 + (i % 6) * 2,
  tags: i % 4 === 1 ? ["kopf"] : i % 4 === 2 ? ["leute"] : [],
}));

const REGELN: PoolRegeln = { min: 6, max: 8, familieNichtNebeneinander: true, spanneMin: 55, spanneMax: 80, maxProFamilie: 3 };

function pruefeRegeln(auswahl: readonly PoolEintrag[], regeln: PoolRegeln) {
  expect(auswahl.length).toBeGreaterThanOrEqual(regeln.min);
  expect(auswahl.length).toBeLessThanOrEqual(regeln.max);
  expect(new Set(auswahl.map((e) => e.id)).size).toBe(auswahl.length);
  const s = auswahl.reduce((a, e) => a + e.spanne, 0);
  expect(s).toBeGreaterThanOrEqual(regeln.spanneMin);
  expect(s).toBeLessThanOrEqual(regeln.spanneMax);
  if (regeln.familieNichtNebeneinander) {
    for (let i = 1; i < auswahl.length; i += 1) expect(auswahl[i]!.familie).not.toBe(auswahl[i - 1]!.familie);
  }
  if (regeln.maxProFamilie !== undefined) {
    const je = new Map<string, number>();
    for (const e of auswahl) je.set(e.familie, (je.get(e.familie) ?? 0) + 1);
    for (const n of je.values()) expect(n).toBeLessThanOrEqual(regeln.maxProFamilie);
  }
}

describe("pool-zusammensteller", () => {
  it("haelt alle Regeln fuer viele Saaten", () => {
    for (let i = 0; i < 60; i += 1) {
      const r = ziehePool({ pool: POOL, saat: `spiel-${i}`, regeln: REGELN });
      expect(r.regelnErfuellt).toBe(true);
      expect(r.schrankeGehalten).toBe(true);
      pruefeRegeln(r.auswahl, REGELN);
      expect(r.spanneSumme).toBe(r.auswahl.reduce((a, e) => a + e.spanne, 0));
    }
  });

  it("ist deterministisch und unabhaengig von der Pool-Reihenfolge", () => {
    const a = ziehePool({ pool: POOL, saat: "abc", regeln: REGELN });
    const b = ziehePool({ pool: [...POOL].reverse(), saat: "abc", regeln: REGELN });
    const c = ziehePool({ pool: POOL, saat: "abc", regeln: REGELN });
    expect(b.auswahl.map((e) => e.id)).toEqual(a.auswahl.map((e) => e.id));
    expect(c).toEqual(a);
  });

  it("verschiedene Saaten ergeben verschiedene Auswahlen", () => {
    const folgen = new Set<string>();
    for (let i = 0; i < 20; i += 1) folgen.add(ziehePool({ pool: POOL, saat: `s${i}`, regeln: REGELN }).auswahl.map((e) => e.id).join(","));
    expect(folgen.size).toBeGreaterThan(10);
  });

  it("nutzt kein Math.random", () => {
    const orig = Math.random;
    Math.random = () => {
      throw new Error("Math.random verboten");
    };
    try {
      expect(() => ziehePool({ pool: POOL, saat: 1, regeln: REGELN })).not.toThrow();
    } finally {
      Math.random = orig;
    }
  });

  it("zieht neu, bis der Budget-Pruefer unter der Schranke liegt", () => {
    let aufrufe = 0;
    const r = ziehePool({
      pool: POOL,
      saat: "budget",
      regeln: REGELN,
      budgetPruefer: () => {
        aufrufe += 1;
        return { abweichungPp: aufrufe < 4 ? 40 : 12 };
      },
    });
    expect(r.versuche).toBe(4);
    expect(r.schrankeGehalten).toBe(true);
    expect(r.abweichungPp).toBe(12);
    expect(r.optimumErreicht).toBe(true);
    expect(r.protokoll).toHaveLength(4);
  });

  it("liefert die beste Auswahl mit schrankeGehalten:false, wenn nie unter die Schranke", () => {
    const werte = [50, 31, 44, 38];
    let i = 0;
    const r = ziehePool({
      pool: POOL,
      saat: "nie",
      regeln: REGELN,
      maxVersuche: 4,
      budgetPruefer: () => ({ abweichungPp: werte[i++] as number }),
    });
    expect(r.schrankeGehalten).toBe(false);
    expect(r.abweichungPp).toBe(31);
    expect(r.versuche).toBe(4);
    const zweiter = ziehePool({ pool: POOL, saat: "nie", regeln: REGELN, maxVersuche: 2, budgetPruefer: (() => { let k = 0; return () => ({ abweichungPp: [50, 31][k++] as number }); })() });
    expect(r.auswahl.map((e) => e.id)).toEqual(zweiter.auswahl.map((e) => e.id));
  });

  it("behandelt NaN des Pruefers als Verwurf und die Schranke als einschliessend", () => {
    const werte = [Number.NaN, 25];
    let i = 0;
    const r = ziehePool({ pool: POOL, saat: "nan", regeln: REGELN, budgetPruefer: () => ({ abweichungPp: werte[i++] as number }) });
    expect(r.versuche).toBe(2);
    expect(r.schrankeGehalten).toBe(true);
    expect(r.optimumErreicht).toBe(false);
  });

  it("meldet unerfuellbare Regeln ohne Absturz", () => {
    const r = ziehePool({ pool: POOL, saat: "x", regeln: { ...REGELN, spanneMin: 500, spanneMax: 600 }, maxVersuche: 3 });
    expect(r.regelnErfuellt).toBe(false);
    expect(r.schrankeGehalten).toBe(false);
    expect(r.auswahl).toEqual([]);
    expect(karteiblatt(r)[0]).toContain("KEINE");
  });

  it("kann nur eine Familie nicht nebeneinander stellen, wenn der Pool nur eine Familie hat", () => {
    const einFamilie = POOL.map((e) => ({ ...e, familie: "a" }));
    const r = ziehePool({ pool: einFamilie, saat: "x", regeln: REGELN, maxVersuche: 2 });
    expect(r.regelnErfuellt).toBe(false);
    const erlaubt = ziehePool({ pool: einFamilie, saat: "x", regeln: { ...REGELN, familieNichtNebeneinander: false, maxProFamilie: undefined } });
    expect(erlaubt.regelnErfuellt).toBe(true);
  });

  it("haelt erste/letzte Spanne, Pflicht-Tags und minProFamilie", () => {
    const regeln: PoolRegeln = { ...REGELN, ersterMaxSpanne: 8, letzterMinSpanne: 9, pflichtTags: { kopf: 1, leute: 1 }, minProFamilie: 1 };
    for (let i = 0; i < 40; i += 1) {
      const r = ziehePool({ pool: POOL, saat: `t${i}`, regeln });
      expect(r.regelnErfuellt).toBe(true);
      pruefeRegeln(r.auswahl, regeln);
      expect(r.auswahl[0]!.spanne).toBeLessThanOrEqual(8);
      expect(r.auswahl[r.auswahl.length - 1]!.spanne).toBeGreaterThanOrEqual(9);
      expect(r.auswahl.some((e) => e.tags?.includes("kopf"))).toBe(true);
      expect(r.auswahl.some((e) => e.tags?.includes("leute"))).toBe(true);
      expect(new Set(r.auswahl.map((e) => e.familie)).size).toBe(4);
    }
  });

  it("wirft bei kaputter Eingabe", () => {
    expect(() => ziehePool({ pool: [...POOL, POOL[0]!], saat: 1, regeln: REGELN })).toThrow(/doppelte id/);
    expect(() => ziehePool({ pool: POOL, saat: 1, regeln: { ...REGELN, min: 9, max: 8 } })).toThrow(/min\/max/);
    expect(() => ziehePool({ pool: [{ id: "a", familie: "f", spanne: Number.NaN }], saat: 1, regeln: REGELN })).toThrow(/Spanne/);
  });

  it("leitet die Versuchs-Saaten stabil ab", () => {
    expect(poolVersuchSaat("x", 0)).toBe(poolVersuchSaat("x", 0));
    expect(poolVersuchSaat("x", 0)).not.toBe(poolVersuchSaat("x", 1));
    expect(poolVersuchSaat(7, 2)).toBe(poolVersuchSaat("7", 2));
  });

  it("karteiblatt gibt Auswahl, Budget und Protokoll aus", () => {
    const r = ziehePool({ pool: POOL, saat: "k", regeln: REGELN, budgetPruefer: () => ({ abweichungPp: 10 }) });
    const zeilen = karteiblatt(r);
    expect(zeilen[0]).toContain("Pool-Zusammenstellung");
    expect(zeilen.some((z) => z.includes("Optimum erreicht"))).toBe(true);
    expect(zeilen.filter((z) => /^ {2}\d+\. h\d\d/.test(z))).toHaveLength(r.auswahl.length);
    expect(karteiblatt(ziehePool({ pool: POOL, saat: "k", regeln: REGELN })).some((z) => z === "Budget: nicht geprueft")).toBe(true);
  });
});
