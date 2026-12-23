/**
 * BATTLEFIELD-BUND (23.12., arena-engine/82-07): Einnahme durch Ueberzahl, Buendnis und Verrat im Gefecht selbst.
 * Echter Motor im Node-Kontext: mit der Regel bleiben kaum noch zwei Teams ohne Punkte, jeder Verrat trifft ein
 * Buendnis-Mitglied aus naechster Naehe, und ohne Regel gibt es weder Buendnis noch Verrat.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

type Ereignis = { typ: string; wer?: number; ziel?: number; a?: number; b?: number; gegen?: number; side?: number; opfer?: number };
type Gefecht = {
  kaempfer: Array<{ side: number }>;
  takte: Array<{ t: number; ereignisse: Ereignis[]; plaetze?: Array<{ x: number; y: number } | null> }>;
  rollen?: string[];
};
type Lauf = { punkte: number[]; g: Gefecht };

const WURZEL = path.resolve(__dirname, "..");
const fam = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")) as {
  varianten: Array<{ heimName: string; gastName: string; heim: unknown; gast: unknown }>;
};

describe("Battlefield: Ueberzahl, Buendnis und Verrat", () => {
  let neu: Lauf[] = [];
  let alt: Lauf[] = [];

  beforeAll(async () => {
    const teams = new Map<string, unknown>();
    for (const v of fam.varianten) {
      if (!teams.has(v.heimName)) teams.set(v.heimName, v.heim);
      if (!teams.has(v.gastName)) teams.set(v.gastName, v.gast);
    }
    const kader = [...teams.values()];
    const gruppen = [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 0, 4], [1, 5, 8, 2], [3, 6, 9, 7]];
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore -- reines JS-Modul ohne Typen
    const { oeffneNodeSeite } = await import("../scripts/lib/node-arena-seite.mjs");
    const seite = await oeffneNodeSeite(path.join(WURZEL, "public", "mockups"));
    const laufe = async (bund: "an" | "alt") =>
      (await seite.evaluate(
        ([kader, gruppen, bund]: [unknown[], number[][], string]) => {
          const A = (window as unknown as { __arena: Record<string, (...x: unknown[]) => any> }).__arena;
          const aus: unknown[] = [];
          gruppen.forEach((gr, gi) => {
            for (let i = 0; i < 6; i++) {
              const saat = (4242 + gi * 104729 + i * 7919) >>> 0;
              const r = A.spieleBattlefieldPod(gr.map((x) => kader[x]), saat, null, {
                jeSeite: 4, formSaat: saat + 1, kampfRollen: "an", battlefieldBund: bund, protokoll: true,
              });
              aus.push({ punkte: r.teams.map((t: { punkte: number }) => t.punkte), g: r.gefecht });
            }
          });
          return aus;
        },
        [kader, gruppen, bund],
      )) as Lauf[];
    neu = await laufe("an");
    alt = await laufe("alt");
    seite.schliessen();
  }, 240_000);

  const zweiOhnePunkte = (l: Lauf[]) => l.filter((x) => x.punkte.filter((p) => p === 0).length >= 2).length;
  const alle = (l: Lauf[], typ: string) => l.flatMap((x) => x.g.takte.flatMap((tk) => tk.ereignisse.filter((e) => e.typ === typ).map((e) => ({ e, tk, g: x.g }))));

  it("kaum noch zwei Teams ohne Punkte (Ziel: hoechstens etwa 5 %)", () => {
    expect(zweiOhnePunkte(neu)).toBeLessThanOrEqual(2);
    expect(zweiOhnePunkte(neu)).toBeLessThan(zweiOhnePunkte(alt));
  });

  it("ohne die Regel weder Buendnis noch Verrat", () => {
    expect(alle(alt, "bund")).toHaveLength(0);
    expect(alle(alt, "verrat")).toHaveLength(0);
  });

  it("Buendnisse entstehen gegen ein drittes Team, ein Teil wird verraten", () => {
    const buende = alle(neu, "bund");
    const verrat = alle(neu, "verrat");
    expect(buende.length).toBeGreaterThan(10);
    for (const { e } of buende) expect(new Set([e.a, e.b, e.gegen]).size).toBe(3);
    expect(verrat.length).toBeGreaterThan(0);
    expect(verrat.length).toBeLessThan(buende.length);
  });

  it("nach einem Verrat verbuenden sich Verraeter und Opfer in diesem Spiel nicht wieder", () => {
    for (const { g } of neu) {
      const bruch = new Set<string>();
      for (const e of g.takte.flatMap((tk) => tk.ereignisse)) {
        if (e.typ === "verrat") bruch.add([e.side, e.opfer].sort().join("-"));
        if (e.typ === "bund") expect(bruch.has([e.a, e.b].sort().join("-"))).toBe(false);
      }
    }
  });

  it("jeder Verrat trifft den Partner, im Nahkampf hoechstens aus 2 m", () => {
    for (const { e, tk, g } of alle(neu, "verrat")) {
      expect(g.kaempfer[e.wer!]!.side).toBe(e.side);
      expect(g.kaempfer[e.ziel!]!.side).toBe(e.opfer);
      const rolle = g.rollen![e.wer!];
      if (rolle !== "nahkampf" && rolle !== "assassine") continue;
      const a = tk.plaetze![e.wer!]!;
      const b = tk.plaetze![e.ziel!]!;
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThanOrEqual(2.05);
    }
  });
});
