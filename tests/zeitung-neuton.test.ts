import { describe, expect, it } from "vitest";

import { klartext, klubSatz, satz } from "@/lib/zeitung/sprache";
import { spitzenTexte, spitzenTitel, type SpitzenLage } from "@/lib/zeitung/sport-saetze";
import { VORSCHAU_TEXT } from "@/lib/zeitung/vorschau";

const A = klubSatz("a", "Hell Raisers");
const B = klubSatz("b", "Well Done");
const LAGEN: SpitzenLage[] = ["viele", "gleich", "neu", "start", "geloest", "waechst", "schrumpft", "gleichbleibt"];

describe("Arenabote, neuer Ton", () => {
  it("rechnet die Tabellen-Meldung in allen Lagen ohne Gedankenstrich und mit richtiger Beugung", () => {
    for (const art of LAGEN)
      for (const d of [1, 3]) {
        const s = { A, B, d, davor: d + 1, punkte: 12, alle: [A, B, A] };
        for (const t of [...spitzenTitel(art, s), ...spitzenTexte(art, s)]) expect(klartext(t)).not.toMatch(/[—–]|undefined|object Object|ein Punkt aufholen|sind \w+ Punkten|(liegt|liegen) ein Punkt|(waren|lagen|bleiben) (es )?ein Punkt|[Aa]us ein Punkt|ein Punkt fehlen/);
      }
  });

  it("nennt in der Vorschau Klubnamen statt [object Object]", () => {
    const d = { H: A, G: B, O: A, U: B, rh: 2, rg: 11, ro: 2, ru: 11, ph: 20, pg: 9, po: 20, pu: 9, dz: "Fechten und Hockey" };
    for (const fassungen of Object.values(VORSCHAU_TEXT))
      for (const f of fassungen) expect(klartext(f(d as unknown as Parameters<typeof f>[0]))).not.toContain("object Object");
    expect(klartext(satz`${A.Nom}`)).toBe("Die Hell Raisers");
  });
});
