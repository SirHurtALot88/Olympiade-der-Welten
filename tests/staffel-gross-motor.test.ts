import { readFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

// DIE GROSSE STAFFEL, SCHEIBE 1 (18.12.): reine Rechnung (arena-engine/84-02-staffel-gross-motor.js), nicht angeschlossen.
// Der Motor laeuft ueber den Entwickler-Haken window.__arena.staffelGross; keine Wertung, kein Spielplan, keine Anzeige.
type Haken = {
  lauf: (teams: unknown[][], saat: number, opt?: Record<string, unknown>) => Ergebnis;
  punkte: (platz: number) => number;
  bilanz: (platz: number, n?: number) => string;
  kurs: () => { gesamtM: number; laenge: number };
};
type Ergebnis = {
  dauerSieger: number;
  dauerGesamt: number;
  teams: Array<{ platz: number; zielzeit: number; runden: number; ligaPunkte: number; bilanz: string; ueberrundet: boolean }>;
  ereignisse: Array<{ art: string; rechnungM?: number; abstandM?: number }>;
  statistik: Record<string, number>;
};

function teams16(): unknown[][] {
  const familie = JSON.parse(readFileSync(path.resolve(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8"));
  const m = new Map<string, unknown[]>();
  for (const v of familie.varianten) { if (!m.has(v.heimName)) m.set(v.heimName, v.heim); if (!m.has(v.gastName)) m.set(v.gastName, v.gast); }
  const basis = [...m.values()] as Array<Array<Record<string, unknown>>>;
  const aus: unknown[][] = [];
  for (let i = 0; i < 16; i++) {
    const b = basis[i % basis.length]!;
    const suf = i >= basis.length ? " " + "I".repeat(Math.floor(i / basis.length)) : "";
    aus.push(b.map((p) => ({ ...p, n: `${p.n}${suf}`, id: `${p.id}${suf}` })));
  }
  return aus;
}

describe("Grosse Staffel, Motor (Scheibe 1)", () => {
  let seite: Awaited<ReturnType<typeof oeffneNodeSeite>>;
  const T = teams16();
  beforeAll(async () => {
    seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups"));
  }, 120_000);
  afterAll(() => seite?.schliessen?.());

  const lauf = (k: number, saat: number) =>
    seite.evaluate(([teams, k2, saat2]: [unknown[][], number, number]) => {
      const A = (window as unknown as { __arena: { staffelGross: Haken } }).__arena.staffelGross;
      return A.lauf(teams.map((t) => t.slice(0, k2)), saat2, { k: k2, formSaat: saat2 });
    }, [T, k, saat] as never) as Promise<Ergebnis>;

  it("Punkte-Leiter summiert 36,5, Bilanz in Vierteln", async () => {
    const r = (await seite.evaluate(() => {
      const A = (window as unknown as { __arena: { staffelGross: Haken } }).__arena.staffelGross;
      const p = Array.from({ length: 16 }, (_, i) => A.punkte(i + 1));
      return { p, b: Array.from({ length: 16 }, (_, i) => A.bilanz(i + 1, 16)), len: A.kurs().gesamtM };
    })) as { p: number[]; b: string[]; len: number };
    expect(r.p.reduce((a, b) => a + b, 0)).toBe(36.5);
    expect(r.p[0]).toBe(4.5);
    expect(r.p[15]).toBe(0.5);
    expect(r.b.slice(0, 4).every((x) => x === r.b[0])).toBe(true);
    expect(new Set(r.b).size).toBe(4);
    expect(r.len).toBeGreaterThan(100);
  }, 60_000);

  it("gleiche Saat gibt das gleiche Ergebnis, andere Saat ein anderes", async () => {
    const a = await lauf(6, 11);
    const b = await lauf(6, 11);
    const c = await lauf(6, 12);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    expect(JSON.stringify(c.teams.map((t) => t.zielzeit))).not.toBe(JSON.stringify(a.teams.map((t) => t.zielzeit)));
  }, 120_000);

  for (const k of [6, 2]) {
    it(`k=${k}: alle 16 Teams kommen ins Ziel, Platz 1 bis 16, Dauer im Fenster, Punkte 36,5`, async () => {
      const r = await lauf(k, 11);
      expect(r.teams).toHaveLength(16);
      expect(r.teams.map((t) => t.platz).sort((x, y) => x - y)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
      expect(r.teams.every((t) => Number.isFinite(t.zielzeit) && t.zielzeit > 0)).toBe(true);
      expect(r.dauerSieger).toBeGreaterThanOrEqual(325);
      expect(r.dauerSieger).toBeLessThanOrEqual(400);
      expect(r.dauerGesamt).toBeLessThanOrEqual(430);
      expect(r.teams.reduce((a, t) => a + t.ligaPunkte, 0)).toBeCloseTo(36.5, 6);
    }, 120_000);
  }

  it("Ueberrundungen kommen vor, Kontakt nie ueber 1,4 m, Stab faellt hoechstens selten", async () => {
    const r = await lauf(2, 11);
    expect(r.statistik.ueberrundungen).toBeGreaterThan(0);
    expect(r.ereignisse.some((e) => e.art === "ueberrundung")).toBe(true);
    const kontakte = r.ereignisse.filter((e) => ["ellbogen", "verhaken", "foul", "abprall"].includes(e.art));
    expect(kontakte.length).toBeGreaterThan(0);
    for (const e of kontakte) expect(e.rechnungM ?? 0).toBeLessThanOrEqual(1.4);
    expect(r.statistik.stabStuerze).toBeLessThanOrEqual(8);
    // Uebergabe nur bei echter Naehe (Rechnung = Bild)
    const wechsel = r.ereignisse.filter((e) => e.art === "wechsel");
    expect(wechsel.length).toBeGreaterThan(50);
    const fern = wechsel.filter((e) => (e.abstandM ?? 0) > 1.4).length;
    expect(fern / wechsel.length).toBeLessThanOrEqual(0.03);
  }, 120_000);
});
