/**
 * VERLETZUNG ALS MOMENT IM FOOTBALL (arena-engine 33-06), Spiel und Goal Line: mit `vm` passiert die Verletzung genau einmal, ein Verursacher steht
 * höchstens 2 m daneben (sonst Unfall ohne Fremdeinwirkung), schwer scheidet aus; angeschlagen ins Spiel gibt keinen zweiten Moment, ohne `vm` nichts.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

type Vorfall = { n: string; von: string | null; art: string; raus: boolean; abstandM: number | null };
type Ergebnis = { verletzungen?: Vorfall[]; seiten: number[] };
type Spieler = { n: string; vm?: unknown };

const familie = (JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: Spieler[]; gast: Spieler[] }>)[0]!;
const skripte = ladeMotorSkripte(path.resolve(process.cwd(), "public", "mockups"));

async function spiele(format: "standard" | "goalline", heim: Spieler[], saat: number) {
  const kontext = baueMotorKontext();
  kontext.fenster.__olyNodeUebergabe = JSON.stringify({ heim, gast: familie.gast.slice(0, 6), formatByDisciplineId: { footballFormat: format } });
  vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  const arena = kontext.fenster.__arena as { spieleFeldspiel: (d: string, s: number) => Ergebnis };
  return arena.spieleFeldspiel("football", saat);
}

function kader(index: number, faktor: number, ab: number): Spieler[] {
  const heim = JSON.parse(JSON.stringify(familie.heim.slice(0, 6))) as Spieler[];
  heim[index]!.vm = { football: { ab, faktor, name: "Knieprellung", schwere: faktor ? "mittel" : "schwer", ursache: "einsatz" } };
  return heim;
}

describe.each(["standard", "goalline"] as const)("Verletzung als Moment im Motor: Football (%s)", (format) => {
  it("ohne vm keine Verletzung", async () => {
    const r = await spiele(format, familie.heim.slice(0, 6), 7);
    expect(r.verletzungen).toBeUndefined();
  }, 60000);

  it("genau ein Vorfall je Wurf, Verursacher höchstens 2 m, schwer scheidet aus; angeschlagen ins Spiel gibt keinen zweiten Moment", async () => {
    const arten: Record<string, number> = {};
    for (const [i, faktor] of [[0, 0.5], [1, 0], [2, 0.5], [3, 0], [4, 0.5], [5, 0]] as const) {
      for (const [saat, ab] of [[7 + i, 0.15], [21 + i, 0.6], [33 + i, 0.95]] as const) {
        const heim = kader(i, faktor, ab);
        const r = await spiele(format, heim, saat);
        expect(r.verletzungen, `${i}/${faktor}/${ab}`).toHaveLength(1);
        const v = r.verletzungen![0]!;
        arten[v.art] = (arten[v.art] ?? 0) + 1;
        expect(v.n).toBe(heim[i]!.n);
        expect(v.raus).toBe(faktor === 0);
        if (v.von) expect(v.abstandM!).toBeLessThanOrEqual(2);
      }
      expect((await spiele(format, kader(i, faktor, 0), 5 + i)).verletzungen).toBeUndefined();
    }
    console.log(format, arten);
    expect(arten.treffer ?? 0).toBeGreaterThan(0);
  }, 600000);
});
