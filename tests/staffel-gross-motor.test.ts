import { readFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

// DIE GROSSE STAFFEL, SCHEIBE 1 (18.12.): reine Rechnung (arena-engine/84-02-staffel-gross-motor.js), nicht angeschlossen.
// Der Motor laeuft ueber den Entwickler-Haken window.__arena.staffelGross; keine Wertung, kein Spielplan, keine Anzeige.
type Haken = {
  lauf: (teams: unknown[][], saat: number, opt?: Record<string, unknown>) => Ergebnis;
  punkte: (platz: number, n?: number) => number | null;
  bilanz: (platz: number, n?: number) => string | null;
  kurs: () => {
    gesamtM: number; laenge: number; linieS: number; breiteBei: (s: number) => number;
    startPlatz: (i: number, n?: number) => { s: number; d: number };
    wartePlatz: (i: number, x: number) => { s: number; d: number };
    ortBei: (s: number, d: number) => { x: number; y: number };
  };
};
type Ergebnis = {
  dauerSieger: number;
  dauerGesamt: number;
  teams: Array<{ platz: number; zielzeit: number; runden: number; ligaPunkte: number | null; bilanz: string | null; ueberrundet: boolean }>;
  ereignisse: Array<{ art: string; rechnungM?: number; abstandM?: number }>;
  statistik: Record<string, number>;
};

function teamsN(n: number): unknown[][] {
  const familie = JSON.parse(readFileSync(path.resolve(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8"));
  const m = new Map<string, unknown[]>();
  for (const v of familie.varianten) { if (!m.has(v.heimName)) m.set(v.heimName, v.heim); if (!m.has(v.gastName)) m.set(v.gastName, v.gast); }
  const basis = [...m.values()] as Array<Array<Record<string, unknown>>>;
  const aus: unknown[][] = [];
  for (let i = 0; i < n; i++) {
    const b = basis[i % basis.length]!;
    const suf = i >= basis.length ? " " + "I".repeat(Math.floor(i / basis.length)) : "";
    aus.push(b.map((p) => ({ ...p, n: `${p.n}${suf}`, id: `${p.id}${suf}` })));
  }
  return aus;
}

describe("Grosse Staffel, Motor (Scheibe 1)", () => {
  let seite: Awaited<ReturnType<typeof oeffneNodeSeite>>;
  const T = teamsN(20);
  beforeAll(async () => {
    seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups"));
  }, 120_000);
  afterAll(() => seite?.schliessen?.());

  const lauf = (k: number, saat: number, n = 16) =>
    seite.evaluate(([teams, k2, saat2]: [unknown[][], number, number]) => {
      const A = (window as unknown as { __arena: { staffelGross: Haken } }).__arena.staffelGross;
      return A.lauf(teams.map((t) => t.slice(0, k2)), saat2, { k: k2, formSaat: saat2 });
    }, [T.slice(0, n), k, saat] as never) as Promise<Ergebnis>;

  it("Punkte-Leiter summiert 36,5, Bilanz in Vierteln", async () => {
    const r = (await seite.evaluate(() => {
      const A = (window as unknown as { __arena: { staffelGross: Haken } }).__arena.staffelGross;
      const p = Array.from({ length: 16 }, (_, i) => A.punkte(i + 1, 16));
      return { p, b: Array.from({ length: 16 }, (_, i) => A.bilanz(i + 1, 16)), len: A.kurs().gesamtM };
    })) as { p: number[]; b: string[]; len: number };
    expect(r.p.reduce((a, b) => a + b, 0)).toBe(36.5);
    expect(r.p[0]).toBe(4.5);
    expect(r.p[15]).toBe(0.5);
    expect(r.b.slice(0, 4).every((x) => x === r.b[0])).toBe(true);
    expect(new Set(r.b).size).toBe(4);
    expect(r.len).toBeGreaterThan(100);
  }, 60_000);

  it("Leiter nur als Tabelle je Teamzahl: fuer jede andere Teamzahl als 16 und 20 null, nichts erfunden", async () => {
    const r = (await seite.evaluate(() => {
      const A = (window as unknown as { __arena: { staffelGross: Haken } }).__arena.staffelGross;
      const aus: Record<string, unknown> = {};
      for (const n of [2, 4, 8, 15, 17]) aus[n] = { p: Array.from({ length: n }, (_, i) => A.punkte(i + 1, n)), b: Array.from({ length: n }, (_, i) => A.bilanz(i + 1, n)) };
      aus.ohneN = A.punkte(1);
      aus.ausserhalb = [A.punkte(0, 16), A.punkte(17, 16), A.bilanz(17, 16)];
      return aus;
    })) as Record<string, { p: unknown[]; b: unknown[] } | unknown[] | null>;
    for (const n of [2, 4, 8, 15, 17]) {
      const e = r[n] as { p: unknown[]; b: unknown[] };
      expect(e.p.every((x) => x === null)).toBe(true);
      expect(e.b.every((x) => x === null)).toBe(true);
    }
    expect(r.ohneN).toBeNull();
    expect(r.ausserhalb).toEqual([null, null, null]);
  }, 60_000);

  it("Startplaetze und Wartepunkte: fuer N=2 bis 20 innerhalb der Strecke und paarweise mindestens 0,8 m auseinander", async () => {
    const r = (await seite.evaluate(() => {
      const K = (window as unknown as { __arena: { staffelGross: Haken } }).__arena.staffelGross.kurs();
      const aus: Array<{ n: number; minAbstand: number; drausen: number; hinterLinie: boolean; anzahl: number }> = [];
      for (let n = 2; n <= 20; n++) {
        const pts: Array<{ x: number; y: number }> = []; let drausen = 0, vorLinie = true;
        for (let i = 0; i < n; i++) {
          const sp = K.startPlatz(i, n); const o = K.ortBei(sp.s, sp.d); pts.push(o);
          if (Math.abs(sp.d) > K.breiteBei(sp.s) - 0.6 || sp.s > K.linieS) { drausen++; vorLinie = false; }
          const w = K.wartePlatz(i, K.linieS + K.laenge); pts.push(K.ortBei(w.s, w.d));
          if (Math.abs(w.d) > K.breiteBei(w.s) - 0.4) drausen++;
        }
        let min = 1e9;
        for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) min = Math.min(min, Math.hypot(pts[a]!.x - pts[b]!.x, pts[a]!.y - pts[b]!.y));
        aus.push({ n, minAbstand: min, drausen, hinterLinie: vorLinie, anzahl: pts.length });
      }
      return aus;
    })) as Array<{ n: number; minAbstand: number; drausen: number; hinterLinie: boolean; anzahl: number }>;
    expect(r).toHaveLength(19);
    for (const e of r) {
      expect(e.minAbstand, `N=${e.n}`).toBeGreaterThanOrEqual(0.8);
      expect(e.drausen, `N=${e.n}`).toBe(0);
      expect(e.hinterLinie, `N=${e.n}`).toBe(true);
      expect(e.anzahl).toBe(2 * e.n);
    }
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

  // Teamzahl frei: jede Zahl von 2 bis 20 laeuft, alle kommen ins Ziel, Plaetze lueckenlos, gleiche Saat gleiches Ergebnis; Punkte nur bei 16
  for (const n of [2, 4, 8, 16, 20]) {
    it(`N=${n}: alle kommen ins Ziel, Plaetze 1 bis ${n} lueckenlos, Siegerzeit plausibel, ${n === 16 ? "Punkte 36,5" : n === 20 ? "Punkte 45,5, Bilanz 3P-2P-U-N" : "Punkte und Bilanz null"}, gleiche Saat gleiches Ergebnis`, async () => {
      const r = await lauf(6, 11, n);
      expect(r.teams).toHaveLength(n);
      expect(r.teams.map((t) => t.platz).sort((x, y) => x - y)).toEqual(Array.from({ length: n }, (_, i) => i + 1));
      expect(r.teams.every((t) => Number.isFinite(t.zielzeit) && t.zielzeit > 0)).toBe(true);
      // N=16 und N=20 (volles Feld, k=6): Siegerzeit 330 bis 390 s; kleine Felder nur plausibel
      if (n >= 16) { expect(r.dauerSieger).toBeGreaterThanOrEqual(330); expect(r.dauerSieger).toBeLessThanOrEqual(390); }
      else { expect(r.dauerSieger).toBeGreaterThanOrEqual(300); expect(r.dauerSieger).toBeLessThanOrEqual(420); }
      if (n === 16) {
        expect(r.teams.reduce((a, t) => a + (t.ligaPunkte ?? 0), 0)).toBeCloseTo(36.5, 6);
        expect(r.teams.every((t) => t.bilanz !== null)).toBe(true);
      } else if (n === 20) {
        // Leiter 20 (Chris 18.12., arena-engine/84-02): Summe 45,5; Bilanz 8 x 3P, 4 x 2P, 4 x U, 4 x N.
        expect(r.teams.reduce((a, t) => a + (t.ligaPunkte ?? 0), 0)).toBeCloseTo(45.5, 6);
        expect(r.teams.every((t) => t.bilanz !== null)).toBe(true);
        const bilanz = r.teams.map((t) => t.bilanz);
        expect(bilanz.filter((b) => b === "3P")).toHaveLength(8);
        expect(bilanz.filter((b) => b === "2P")).toHaveLength(4);
        expect(bilanz.filter((b) => b === "U")).toHaveLength(4);
        expect(bilanz.filter((b) => b === "N")).toHaveLength(4);
      } else {
        expect(r.teams.every((t) => t.ligaPunkte === null && t.bilanz === null)).toBe(true);
      }
      const r2 = await lauf(6, 11, n);
      expect(JSON.stringify(r2)).toBe(JSON.stringify(r));
    }, 120_000);
  }

  it("N=20: Uebergabe nur bei echter Naehe (alle Wechsel bis 1,4 m), Kontakt nie ueber 1,4 m, 11 Wechsel je Team", async () => {
    for (const saat of [11, 13]) {
      const r = await lauf(6, saat, 20);
      const wechsel = r.ereignisse.filter((e) => e.art === "wechsel");
      expect(wechsel.length).toBeGreaterThan(200);
      for (const e of wechsel) expect(e.abstandM ?? 0).toBeLessThanOrEqual(1.4);
      for (const e of r.ereignisse.filter((x) => ["ellbogen", "verhaken", "foul", "abprall"].includes(x.art))) expect(e.rechnungM ?? 0).toBeLessThanOrEqual(1.4);
      expect(r.dauerSieger).toBeGreaterThanOrEqual(330);
      expect(r.dauerSieger).toBeLessThanOrEqual(390);
    }
  }, 180_000);

  it("Anzeige im Zieleinlauf: ein fertiges ueberrundetes Team steht nie vor einem Team, das noch mehr Runden bekommt", async () => {
    const r = (await seite.evaluate(([teams]: [unknown[][]]) => {
      type S = { t: number; sieger: number | null };
      const A = (window as unknown as { __arena: { staffelGross: Haken & { stand: (s: S) => { teams: Array<{ team: number; fertig: boolean }> } } } }).__arena.staffelGross;
      let pruefFaelle = 0, falsch = 0;
      for (const saat of [1, 2, 3, 4]) {
        const bilder: Array<Array<{ team: number; fertig: boolean }>> = [];
        let n = 0;
        const e = A.lauf(teams.map((t) => t.slice(0, 2)), saat, { k: 2, formSaat: saat, beiSchritt: (s: S) => { if (s.sieger != null && n++ % 30 === 0) bilder.push(A.stand(s).teams.map((t) => ({ team: t.team, fertig: t.fertig }))); } });
        for (const bild of bilder) {
          const runden = bild.map((z) => e.teams[z.team]!.runden);
          for (let i = 1; i < runden.length; i++) if (runden[i]! > runden[i - 1]!) falsch++;
          if (bild.some((z) => z.fertig && e.teams[z.team]!.ueberrundet) && bild.some((z) => !z.fertig && !e.teams[z.team]!.ueberrundet)) pruefFaelle++;
        }
      }
      return { pruefFaelle, falsch };
    }, [T] as never)) as { pruefFaelle: number; falsch: number };
    expect(r.pruefFaelle).toBeGreaterThan(0);
    expect(r.falsch).toBe(0);
  }, 120_000);

  it("zu kleine und zu grosse Teamzahl wird abgewiesen", async () => {
    const r = (await seite.evaluate(([teams]: [unknown[][]]) => {
      const A = (window as unknown as { __arena: { staffelGross: Haken } }).__arena.staffelGross;
      const f = (n: number) => { try { A.lauf(Array.from({ length: n }, (_, i) => teams[i % teams.length]!.slice(0, 2)), 1, { k: 2 }); return "ok"; } catch (e) { return String((e as Error).message); } };
      return [f(1), f(21)];
    }, [T] as never)) as string[];
    expect(r[0]).toMatch(/2 bis 20/);
    expect(r[1]).toMatch(/2 bis 20/);
  }, 60_000);
});
