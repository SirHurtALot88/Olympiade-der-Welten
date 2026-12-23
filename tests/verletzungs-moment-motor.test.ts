/**
 * VERLETZUNG ALS MOMENT IM MOTOR (arena-engine 82-02 TDM, 64-09 Zeitfahren): mit `vm` am Kaderspieler passiert die Verletzung genau einmal, ein Verursacher steht
 * in Rechnung und Bild direkt daneben (höchstens 2 m), schwer scheidet aus; ohne `vm` gibt es nichts.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

type Vorfall = { n: string; von: string | null; art: string; raus: boolean; abstandM: number | null };
type Ergebnis = { verletzungen?: Vorfall[]; seiten: number[]; boxscore: Array<{ name: string; wert: number }> };
type Spieler = { n: string; vm?: unknown };

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const familie = (JSON.parse(readFileSync(path.join(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten as Array<{ heim: Spieler[]; gast: Spieler[] }>)[0]!;
const skripte = ladeMotorSkripte(MOCKUPS);

async function spiele(einstieg: string, disziplin: string, heim: Spieler[], saat: number, format: Record<string, unknown> = {}) {
  const kontext = baueMotorKontext();
  kontext.fenster.__olyNodeUebergabe = JSON.stringify({ heim, gast: familie.gast.slice(0, 6), formatByDisciplineId: format });
  vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  const arena = kontext.fenster.__arena as Record<string, (d: string, s: number) => Ergebnis>;
  return arena[einstieg]!(disziplin, saat);
}

function kader(index: number, disziplin: string, faktor: number, ab: number): Spieler[] {
  const heim = JSON.parse(JSON.stringify(familie.heim.slice(0, 6))) as Spieler[];
  heim[index]!.vm = { [disziplin]: { ab, faktor, name: "Knieprellung", schwere: faktor ? "mittel" : "schwer", ursache: "einsatz" } };
  return heim;
}

describe.each([
  ["tdm", "spieleTdmGefechtMitBeziehungen", {}],
  ["time-trial", "spieleBahnMitSupport", { bahnKontakt: "neu" }],
])("Verletzung als Moment im Motor: %s", (disziplin, einstieg, format) => {
  it("ohne vm keine Verletzung", async () => {
    const r = await spiele(einstieg, disziplin, familie.heim.slice(0, 6), 7, format);
    expect(r.verletzungen).toBeUndefined();
  }, 60000);

  it("genau ein Vorfall je Wurf; ein Verursacher steht direkt daneben; schwer scheidet aus", async () => {
    for (const [i, [ab, faktor]] of ([[0.2, 0.5], [0.6, 0.5], [0.4, 0], [0, 0.5], [0.9, 0]] as const).entries()) {
      const heim = kader(i, disziplin, faktor, ab);
      const r = await spiele(einstieg, disziplin, heim, 7 + i, format);
      expect(r.verletzungen).toHaveLength(1);
      const v = r.verletzungen![0]!;
      expect(v.n).toBe(heim[i]!.n);
      expect(v.raus).toBe(faktor === 0);
      if (v.von) expect(v.abstandM).not.toBeNull();
      if (v.von) expect(v.abstandM!).toBeLessThanOrEqual(2);
    }
  }, 120000);
});
