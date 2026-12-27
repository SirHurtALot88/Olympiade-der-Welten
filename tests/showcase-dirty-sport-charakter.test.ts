import { readFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

// SHOWCASE: kommt der Charakter des Kader-Eintrags beim Streit an? (arena-engine/46-17, 27.12.)
// Zweimal derselbe Kader, nur `cw` vertauscht: einmal ist das Heimteam streitsuechtig, einmal das Gastteam.
type Spieler = { n: string; cw?: Record<string, number>; [k: string]: unknown };
type Bilanz = {
  figuren: Array<{ name: string; seite: number; lust: number }>;
  ereignisse: Array<{ art: string; wer: string | null }>;
};

const familie = (
  JSON.parse(readFileSync(path.resolve(process.cwd(), "data", "generated", "kaderfamilie-live-save.json"), "utf8")) as {
    varianten: Array<{ label: string; heim: Spieler[]; gast: Spieler[] }>;
  }
).varianten[0]!;

const SUCHT = { TEA: 30, PRO: 30, AGG: 95, NER: 30, FAI: 30, LOY: 50, EHR: 85, FUE: 50, RAM: 80 };
const MEIDET = { TEA: 60, PRO: 75, AGG: 5, NER: 80, FAI: 80, LOY: 50, EHR: 30, FUE: 50, RAM: 30 };

describe("Showcase mit Dirty Sport: Charakter wirkt (echter Node-Motor)", () => {
  let seite: Awaited<ReturnType<typeof oeffneNodeSeite>>;
  beforeAll(async () => {
    seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups"));
  }, 120_000);
  afterAll(() => seite?.schliessen?.());

  const lauf = (heim: Record<string, number>, gast: Record<string, number>) =>
    seite.evaluate(
      ([kader]) => {
        const A = (window as unknown as { __arena: Record<string, (...a: unknown[]) => any> }).__arena;
        A.showcaseRegel("neu");
        A.showcaseDirtySport(true);
        const bilanzen: unknown[] = [];
        for (let i = 0; i < 24; i += 1) {
          A.disziplinProbe("showcase", { n: 1, saat0: 1337 + i * 7919, kaderFamilie: [kader], jeSeite: 6 });
          bilanzen.push(A.showcaseDirtySportStand());
        }
        A.showcaseDirtySport(null);
        A.showcaseRegel(null);
        return bilanzen;
      },
      [
        {
          label: familie.label,
          heim: familie.heim.map((p) => ({ ...p, cw: heim })),
          gast: familie.gast.map((p) => ({ ...p, cw: gast })),
        },
      ],
    ) as Promise<Bilanz[]>;

  const zaehle = (bilanzen: Bilanz[]) => {
    const angefangen = [0, 0];
    const lust = [0, 0];
    for (const b of bilanzen) {
      const seiteVon = new Map(b.figuren.map((f) => [f.name, f.seite]));
      for (const e of b.ereignisse) {
        if (e.art !== "tackling" && e.art !== "rangelei" && e.art !== "duell") continue;
        const s = e.wer == null ? undefined : seiteVon.get(e.wer);
        if (s != null) angefangen[s]! += 1;
      }
    }
    for (const f of bilanzen[0]!.figuren) lust[f.seite]! += f.lust;
    return { angefangen, lust };
  };

  it("wer Streit sucht, faengt ihn oefter an als wer ihn meidet", async () => {
    const heimSucht = zaehle(await lauf(SUCHT, MEIDET));
    const gastSucht = zaehle(await lauf(MEIDET, SUCHT));
    expect(heimSucht.lust[0]!).toBeGreaterThan(heimSucht.lust[1]!);
    expect(gastSucht.lust[1]!).toBeGreaterThan(gastSucht.lust[0]!);
    // Derselbe Kader auf derselben Seite, einmal streitsuechtig, einmal friedlich.
    expect(heimSucht.angefangen[0]!).toBeGreaterThan(gastSucht.angefangen[0]! * 1.5);
    expect(gastSucht.angefangen[1]!).toBeGreaterThan(heimSucht.angefangen[1]! * 1.5);
  }, 120_000);
});
