import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const quelle = readFileSync(path.join(process.cwd(), "arena-engine/82-09-tdm-duellsicht.js"), "utf8");
// Die reinen Teile (Regeln, Plan, Abschnitt zur Uhr) ohne Leinwand auswerten.
const rein = quelle.slice(quelle.indexOf("const TDM_DUELL="), quelle.indexOf("// Gezeigtes Paar dieses Bildes"));
const { tdmDuellPlan, tdmDuellBei } = new Function(`${rein}; return {tdmDuellPlan, tdmDuellBei};`)() as {
  tdmDuellPlan: (e: unknown[]) => { von: number; bis: number; zeit: number; a: number; z: number; id: string }[];
  tdmDuellBei: (p: unknown[], uhr: number) => { id: string } | null;
};

const ko = (id: string, zeit: number, a: number, z: number, typ = "ko") => ({ id, zeit, meta: { typ }, ort: { figuren: [a, z] }, text: id });

describe("TDM-Duellsicht: ein Duell nach dem anderen", () => {
  it("bleibt bei einem Paar mindestens 4,5 s, ohne Ueberlappung; dichte Ausschaltungen fallen weg", () => {
    const plan = tdmDuellPlan([ko("a", 6, 0, 5), ko("b", 8.5, 1, 6), ko("c", 9, 2, 7), ko("d", 16, 3, 8)]);
    expect(plan.map((s) => s.id)).toEqual(["a", "d"]);
    for (const s of plan) expect(s.bis - s.von).toBeGreaterThanOrEqual(4.5 - 1e-9);
    for (let i = 1; i < plan.length; i++) expect(plan[i]!.von).toBeGreaterThanOrEqual(plan[i - 1]!.bis);
  });

  it("kurz hintereinander gewinnt das wichtigere Ereignis (Verletzung vor Treffer)", () => {
    const plan = tdmDuellPlan([ko("t", 6, 0, 5, "taumeln"), ko("v", 7, 1, 6, "verletzung")]);
    expect(plan[0]!.id).toBe("v");
  });

  it("ohne zwei verschiedene Figuren kein Abschnitt; vor dem ersten gibt es keinen, in Luecken bleibt das letzte Paar", () => {
    expect(tdmDuellPlan([ko("x", 6, 2, 2), ko("y", 9, 1, 3, "heilen")])).toEqual([]);
    const plan = tdmDuellPlan([ko("a", 10, 0, 5), ko("b", 30, 1, 6)]);
    expect(tdmDuellBei(plan, 1)).toBeNull();
    expect(tdmDuellBei(plan, 18)!.id).toBe("a");
    expect(tdmDuellBei(plan, 27)!.id).toBe("b");
  });
});
