import { readFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

// EISKUNSTLAUF mit Dirty Sport (arena-engine/46-19): Szenen entstehen, sind saatfest und buchen nur ganze Punkte.
type Bilanz = { szenen: Array<{ art: string }>; verloren: Record<string, number>; verhindert: Record<string, number> };

const roh = (
  JSON.parse(readFileSync(path.resolve(process.cwd(), "data", "generated", "kaderfamilie-live-save.json"), "utf8")) as {
    varianten: Array<{ label: string; heim: object[]; gast: object[] }>;
  }
).varianten[0]!;
// Die Messfamilie traegt keine Charakterwerte; ohne sie entsteht kaum Streit. Hier: ein streitlustiger Kader.
const cw = { TEA: 30, PRO: 30, AGG: 95, NER: 30, FAI: 30, LOY: 50, EHR: 85, FUE: 50, RAM: 80 };
const familie = { label: roh.label, heim: roh.heim.map((p) => ({ ...p, cw })), gast: roh.gast.map((p) => ({ ...p, cw })) };

describe("Eiskunstlauf mit Dirty Sport (echter Node-Motor)", () => {
  let seite: Awaited<ReturnType<typeof oeffneNodeSeite>>;
  beforeAll(async () => {
    seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups"));
  }, 120_000);
  afterAll(() => seite?.schliessen?.());

  const lauf = () =>
    seite.evaluate(
      ([kader]) => {
        const A = (window as unknown as { __arena: Record<string, (...a: unknown[]) => any> }).__arena;
        A.dauerBloecke("neu2");
        A.eiskunstlaufDirtySport(true);
        const bilanzen: unknown[] = [];
        for (let i = 0; i < 12; i += 1) {
          A.disziplinProbe("eiskunstlauf", { n: 1, saat0: 1337 + i * 7919, kaderFamilie: [kader], jeSeite: 6 });
          bilanzen.push(A.eiskunstlaufDirtySportStand());
        }
        A.eiskunstlaufDirtySport(null);
        return bilanzen;
      },
      [familie],
    ) as Promise<Bilanz[]>;

  it("liefert Szenen, bleibt saatfest und bucht ganze Punkte", async () => {
    const a = await lauf();
    const b = await lauf();
    expect(b).toEqual(a);
    expect(a.reduce((s, x) => s + x.szenen.length, 0)).toBeGreaterThan(0);
    for (const x of a) for (const p of [...Object.values(x.verloren), ...Object.values(x.verhindert)]) expect(Number.isInteger(p)).toBe(true);
  }, 120_000);
});
