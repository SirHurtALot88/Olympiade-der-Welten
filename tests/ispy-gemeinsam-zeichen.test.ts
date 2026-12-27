import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

// I-Spy, gemeinsame Raetsel (docs/regeln/ispy-gemeinsam.md): Zeichen und Hilferuf in den Runden-Zeilen. Das Bild baut darauf.
type Runde = { hilft: string | null; zeichen: "frage" | "ruf" | null; kommtWegen: string | null; geloest: string | null };
type Arena = {
  ispyRuhe: (an: boolean | null) => boolean;
  ispyGemeinsam: (an: boolean | null) => boolean;
  ispyProbe: (saat: number) => { teilnehmer: Array<{ n: string; side: number; runden: Runde[] }> } | null;
};

const SAATEN = [1337, 9256, 17175, 25094, 33013, 40932];
const mit: Array<Runde & { n: string; side: number; team: Set<string> }> = [];
const ohne: Runde[] = [];

beforeAll(async () => {
  const seite = await oeffneNodeSeite(path.join(process.cwd(), "public/mockups"));
  await seite.evaluate((saaten: number[]) => {
    const A = (globalThis as unknown as { window: { __arena: Arena } }).window.__arena;
    A.ispyRuhe(true);
    const lauf = (an: boolean) => {
      A.ispyGemeinsam(an);
      return saaten.flatMap((s) => {
        const teiln = A.ispyProbe(s)!.teilnehmer;
        return teiln.flatMap((u) => u.runden.map((r) => ({ ...r, n: u.n, side: u.side, team: teiln.filter((q) => q.side === u.side).map((q) => q.n) })));
      });
    };
    const aus = { mit: lauf(true), ohne: lauf(false) };
    A.ispyGemeinsam(null);
    A.ispyRuhe(null);
    return aus;
  }, SAATEN).then((x: any) => {
    mit.push(...x.mit.map((r: any) => ({ ...r, team: new Set<string>(r.team) })));
    ohne.push(...x.ohne);
  });
}, 240_000);

describe("I-Spy gemeinsam: Zeichen und Hilferuf", () => {
  it("es gibt beide Zeichen, Hilferufe und geloeste Knoten", () => {
    expect(mit.filter((r) => r.zeichen === "frage").length).toBeGreaterThan(0);
    expect(mit.filter((r) => r.zeichen === "ruf").length).toBeGreaterThan(0);
    expect(mit.filter((r) => r.kommtWegen).length).toBeGreaterThan(0);
    expect(mit.filter((r) => r.geloest).length).toBeGreaterThan(0);
  });

  it("der Helfer traegt nie ein Zeichen", () => {
    expect(mit.filter((r) => r.hilft && r.zeichen)).toEqual([]);
  });

  it("kommtWegen und geloest nennen einen Teamkameraden, nie sich selbst", () => {
    for (const r of mit) {
      for (const name of [r.kommtWegen, r.geloest]) {
        if (!name) continue;
        expect(name).not.toBe(r.n);
        expect(r.team.has(name)).toBe(true);
      }
    }
  });

  it("ohne die Regel steht nichts davon in den Zeilen", () => {
    expect(ohne.filter((r) => r.hilft || r.zeichen || r.kommtWegen || r.geloest)).toEqual([]);
  });
});
