/**
 * REHA_VERLETZUNG: je Reha-Stufe 6 % weniger Verletzungsdauer und -chance (relativ), Stufe 5 = 30 %.
 * Reine Rechnung (`lib/verletzung/verletzungs-reha.ts`) und der Wurf (`lib/verletzung/verletzungs-wurf.ts`) auf der festen Saat: kein Zufall im Test.
 */
import { describe, expect, it } from "vitest";
import { REHA_PROZENT_JE_STUFE, rehaChanceFaktor, rehaDauer, rehaMinderungPct, rehaWirkungText } from "@/lib/verletzung/verletzungs-reha";
import { NEUTRAL_ALTER } from "@/lib/verletzung/verletzungs-tabelle";
import { wuerfleEinsatzVerletzung, type EinsatzWurfEingabe } from "@/lib/verletzung/verletzungs-wurf";

describe("Reha-Leiter", () => {
  it("6 % je Stufe, Stufe 5 = 30 %, Stufe 0 = nichts", () => {
    expect(REHA_PROZENT_JE_STUFE).toBe(6);
    expect([0, 1, 2, 3, 4, 5].map((s) => rehaMinderungPct(s))).toEqual([0, 6, 12, 18, 24, 30]);
    expect(rehaChanceFaktor(30)).toBeCloseTo(0.7, 10);
    expect(rehaChanceFaktor(0)).toBe(1);
  });

  it("der Gebaeude-Zustand skaliert die Wirkung, ohne harten Schnitt", () => {
    expect(rehaMinderungPct(5, 100)).toBe(30);
    expect(rehaMinderungPct(5, 50)).toBe(15);
    expect(rehaMinderungPct(5, 25)).toBe(7.5);
    expect(rehaMinderungPct(3, 0)).toBe(0);
  });

  it("Anzeigetext mit deutschem Komma, leer bei Stufe 0", () => {
    expect(rehaWirkungText(0)).toBe("");
    expect(rehaWirkungText(3)).toBe("−18 % Verletzungsdauer und -chance");
    expect(rehaWirkungText(5)).toBe("−30 % Verletzungsdauer und -chance");
  });
});

describe("Reha-Dauer", () => {
  const LOSE = Array.from({ length: 1000 }, (_, i) => (i + 0.5) / 1000);

  it("eine Verletzung von 1 Spieltag bleibt 1 Spieltag, auf jeder Stufe und bei jedem Los", () => {
    for (const pct of [6, 12, 18, 24, 30]) for (const los of LOSE) expect(rehaDauer(1, pct, los)).toBe(1);
  });

  it("ohne Reha bleibt jede Dauer, wie sie ist", () => {
    for (const dauer of [1, 2, 5, 16]) for (const los of [0, 0.5, 0.99]) expect(rehaDauer(dauer, 0, los)).toBe(dauer);
  });

  it("Rundung per Los: 3 Spieltage bei Stufe 1 (2,82) sind in 82 % der Faelle 3 und in 18 % der Faelle 2", () => {
    const dreien = LOSE.filter((los) => rehaDauer(3, 6, los) === 3).length / LOSE.length;
    expect(dreien).toBeCloseTo(0.82, 2);
    expect(LOSE.every((los) => [2, 3].includes(rehaDauer(3, 6, los)))).toBe(true);
  });

  it("der Mittelwert folgt dem Faktor, nie unter 1 und nie ueber der Ausgangsdauer", () => {
    for (const dauer of [2, 3, 5, 8, 12, 16]) {
      for (const pct of [6, 18, 30]) {
        const werte = LOSE.map((los) => rehaDauer(dauer, pct, los));
        const mittel = werte.reduce((s, w) => s + w, 0) / werte.length;
        expect(mittel).toBeCloseTo(Math.max(1, dauer * (1 - pct / 100)), 1);
        expect(Math.min(...werte)).toBeGreaterThanOrEqual(1);
        expect(Math.max(...werte)).toBeLessThanOrEqual(dauer);
      }
    }
  });
});

function eingabe(i: number, rest: Partial<EinsatzWurfEingabe> = {}): EinsatzWurfEingabe {
  return { saveId: "reha-test", seasonId: "season-1", matchdayId: `md-${(i % 10) + 1}`, playerId: `p-${i}`, seite: "d1", disziplinId: "tdm", health: 50, erschoepfung: 50, alter: NEUTRAL_ALTER, intensitaet: "normal", ...rest };
}

describe("Reha im Wurf", () => {
  const N = 60000;
  const ohne = Array.from({ length: N }, (_, i) => wuerfleEinsatzVerletzung(eingabe(i)));
  const stufe5 = Array.from({ length: N }, (_, i) => wuerfleEinsatzVerletzung(eingabe(i, { rehaMinderungPct: 30 })));
  const stufe1 = Array.from({ length: N }, (_, i) => wuerfleEinsatzVerletzung(eingabe(i, { rehaMinderungPct: 6 })));

  it("ohne Minderung (fehlt, null, 0) ist der Wurf bit-identisch zu vorher", () => {
    for (let i = 0; i < 3000; i += 1) {
      const basis = JSON.stringify(wuerfleEinsatzVerletzung(eingabe(i)));
      expect(JSON.stringify(wuerfleEinsatzVerletzung(eingabe(i, { rehaMinderungPct: 0 })))).toBe(basis);
      expect(JSON.stringify(wuerfleEinsatzVerletzung(eingabe(i, { rehaMinderungPct: null })))).toBe(basis);
    }
  });

  it("Stufe 5: rund 30 % weniger Einsatzverletzungen, relativ", () => {
    const a = ohne.filter((w) => w.verletzt).length;
    const b = stufe5.filter((w) => w.verletzt).length;
    expect(a).toBeGreaterThan(600);
    expect(b / a).toBeGreaterThan(0.65);
    expect(b / a).toBeLessThan(0.75);
  });

  it("Stufe 1: rund 6 % weniger", () => {
    const a = ohne.filter((w) => w.verletzt).length;
    const b = stufe1.filter((w) => w.verletzt).length;
    expect(b / a).toBeGreaterThan(0.9);
    expect(b / a).toBeLessThan(0.98);
  });

  it("Reha erfindet keine Verletzung: wer mit Reha verletzt ist, war es auch ohne, mit gleicher Schwere, Art und Moment", () => {
    for (let i = 0; i < N; i += 1) {
      const m = stufe5[i];
      if (!m.verletzt) continue;
      const o = ohne[i];
      expect(o.verletzt).toBe(true);
      if (!o.verletzt) continue;
      expect(m.schwere).toBe(o.schwere);
      expect(m.art).toBe(o.art);
      expect(m.moment).toBe(o.moment);
      expect(m.dauerOhneReha).toBe(o.dauer);
      expect(m.dauer).toBeLessThanOrEqual(o.dauer);
      expect(m.dauer).toBeGreaterThanOrEqual(1);
    }
  });

  it("Stufe 5: Verletzungen von 1 Spieltag bleiben 1, laengere werden im Mittel um rund 30 % kuerzer", () => {
    const lang = stufe5.flatMap((w) => (w.verletzt && w.dauerOhneReha > 1 ? [w] : []));
    expect(lang.length).toBeGreaterThan(200);
    const vorher = lang.reduce((s, w) => s + w.dauerOhneReha, 0);
    const nachher = lang.reduce((s, w) => s + w.dauer, 0);
    expect(nachher / vorher).toBeGreaterThan(0.66);
    expect(nachher / vorher).toBeLessThan(0.76);
    for (const w of stufe5) if (w.verletzt && w.schwere === "leicht") expect(w.dauer).toBe(1);
  });

  it("Ausfalltage insgesamt: Stufe 5 spart klar mehr als 30 % (weniger Faelle UND kuerzere Faelle)", () => {
    const tage = (liste: typeof ohne) => liste.reduce((s, w) => s + (w.verletzt ? w.dauer : 0), 0);
    expect(tage(stufe5) / tage(ohne)).toBeLessThan(0.62);
    expect(tage(stufe5) / tage(ohne)).toBeGreaterThan(0.42);
  });
});
