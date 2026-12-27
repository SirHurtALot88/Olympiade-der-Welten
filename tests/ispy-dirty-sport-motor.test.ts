import { readFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

// I-SPY AN DEN DIRTY-SPORT-BAUSTEIN ANGESCHLOSSEN (arena-engine/42-03, 27.12.): Stoeren, Duell, Beschuetzen an den Raetselzuegen.
type Bilanz = {
  zuege: number;
  stoesse: number;
  rettungen: number;
  verloren: Record<string, number>;
  ereignisse: Array<{ art: string; zug: number; wer: string | null; gegen: string | null; ausgang: string | null; abstandM: number | null }>;
};

const familie = (
  JSON.parse(readFileSync(path.resolve(process.cwd(), "data", "generated", "kaderfamilie-live-save.json"), "utf8")) as {
    varianten: Array<{ label: string; heim: unknown[]; gast: unknown[] }>;
  }
).varianten.slice(0, 2);

describe("I-Spy mit Dirty Sport (echter Node-Motor)", () => {
  let seite: Awaited<ReturnType<typeof oeffneNodeSeite>>;
  beforeAll(async () => {
    seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups"));
  }, 120_000);
  afterAll(() => seite?.schliessen?.());

  const lauf = (dirty: boolean, gemeinsam = true) =>
    seite.evaluate(
      ([kader, an, gem]) => {
        const A = (window as unknown as { __arena: Record<string, (...a: unknown[]) => any> }).__arena;
        A.ispyRuhe(true);
        A.ispyGemeinsam(gem);
        A.ispyDirtySport(an);
        const spiele: string[] = [];
        const bilanzen: unknown[] = [];
        for (let i = 0; i < 6; i += 1) {
          const x = A.disziplinProbe("i-spy", { n: 1, saat0: 1337 + i * 7919, kaderFamilie: [(kader as unknown[])[i % 2]], jeSeite: 6 });
          spiele.push(JSON.stringify(x.varianten[0].spiele[0]));
          bilanzen.push(A.ispyDirtySportStand());
        }
        A.ispyDirtySport(null);
        A.ispyGemeinsam(null);
        A.ispyRuhe(null);
        return { spiele, bilanzen };
      },
      [familie, dirty, gemeinsam],
    ) as Promise<{ spiele: string[]; bilanzen: Array<Bilanz | null> }>;

  it("ohne die gemeinsamen Raetsel tut die Regel nichts", async () => {
    const mit = await lauf(true, false);
    const ohne = await lauf(false, false);
    expect(mit.spiele).toEqual(ohne.spiele);
    expect(mit.bilanzen.every((b) => b === null)).toBe(true);
  });

  it("ist aus, ohne Regel keine Bilanz; an gibt es Szenen, wiederholbar und nur bei echter Naehe", async () => {
    const aus = await lauf(false);
    expect(aus.bilanzen.every((b) => b === null)).toBe(true);
    const a = await lauf(true);
    const b = await lauf(true);
    expect(b.spiele).toEqual(a.spiele);
    expect(b.bilanzen).toEqual(a.bilanzen);
    expect(a.spiele).not.toEqual(aus.spiele);
    const bilanzen = a.bilanzen as Bilanz[];
    const summe = (f: (x: Bilanz) => number) => bilanzen.reduce((s, x) => s + f(x), 0);
    expect(summe((x) => x.stoesse)).toBeGreaterThan(0);
    expect(summe((x) => x.rettungen)).toBeGreaterThan(0);
    for (const x of bilanzen) {
      expect(x.zuege).toBe(32);
      for (const e of x.ereignisse) if (e.abstandM != null) expect(e.abstandM).toBeLessThanOrEqual(2.01);
      // Kosten in Zuegen: niemand kann mehr Zuege verlieren, als es gibt.
      for (const v of Object.values(x.verloren)) expect(v).toBeLessThanOrEqual(x.zuege);
    }
  }, 60_000);
});
