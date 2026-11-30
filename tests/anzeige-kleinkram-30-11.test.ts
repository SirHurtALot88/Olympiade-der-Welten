import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { findeFormation, formationFuerSeite, FORMATIONS_DISZIPLINEN } from "@/lib/lineups/formation";

// Anzeige-Kleinkram 30.11.: reine Anzeige, Wertungs-Fingerabdruck unveraendert.
const motor = readFileSync(join(process.cwd(), "public/mockups/battle-mode.engine.js"), "utf8");
const teil = (von: string, bis: string) => {
  const a = motor.indexOf(von);
  expect(a, von).toBeGreaterThan(-1);
  const b = motor.indexOf(bis, a);
  expect(b, bis).toBeGreaterThan(a);
  return motor.slice(a, b);
};

describe("Takeshi-Pod: unteres Burgpunkte-Band nur ohne HUD", () => {
  it("Band, Zaehler und Burgpunkte-Zeile liegen hinter dem HUD-Schalter", () => {
    const k = teil("const bandAus=hudErlebnisTraegtPod();", "if(bahnFalleAnzeige && rennT<bahnFalleAnzeige.bis)");
    expect(k).toContain("if(!bandAus){");
    expect(k).toContain('"noch "+nochN+" im Rennen"');
    const b = teil('if(!bandAus){\n    ctx.fillStyle="rgba(8,10,14,.62)"', "const leg=");
    expect(b).toContain("Burgpunkte  ");
  });
});

describe("Football Goal-Line: Kopfzeile der Aufstellung", () => {
  it("das Format goalline hat eine eigene Kopfzeile, Standard und andere Formate behalten die alte", () => {
    expect(findeFormation("football", "goalline").definition.kopfzeile).toContain("Slot 1 gegen Slot 1");
    expect(findeFormation("football", "goalline").definition.kopfzeile).not.toContain("Quarterback");
    expect(findeFormation("football", null).definition.kopfzeile).toContain("Quarterback");
    expect(findeFormation("football", "spiel").definition.kopfzeile).toContain("Quarterback");
    expect(formationFuerSeite("football", 6, "goalline").definition.variante).toBe("goalline");
    expect(new Set(FORMATIONS_DISZIPLINEN).size).toBe(FORMATIONS_DISZIPLINEN.length);
  });
  it("die Einsatzliste reicht die gezogene Format-Id durch", () => {
    const t = readFileSync(join(process.cwd(), "app/foundation/legacy-lineup-lab/EinsatzlisteModern.tsx"), "utf8");
    expect(t).toContain("formatJeSeite[s]?.formatId ?? null");
  });
});

describe("Buehnen-Blocktafel: gezeigte Uhr steht", () => {
  it("die Pausensekunden werden gesammelt und von der gezeigten Uhr abgezogen, buehneT bleibt", () => {
    expect(motor).toContain("buehneUhrAbzug+=Math.max(0,Math.min(dt,buehneBlockPauseBis-buehneT));");
    expect(motor).toContain("function buehneAnzeigeT(){ return (buehneT-buehneUhrAbzug)*zeitFaktor(); }");
    expect(teil("function updateHudBuehne(){", "if(BB().wettessen){")).toContain("buehneAnzeigeT()");
    expect(motor).toContain("istBuehne(disc)?buehneAnzeigeT():");
  });
});

describe("Climbing: Kachelfuge der Wand wird ueberblendet (30.11.)", () => {
  it("alle Wandzeichnungen laufen durch canyonWandGlatt, Fuge bei y=300", () => {
    expect(motor).toContain("function canyonWandGlatt(im){");
    expect(motor).toContain("N=300, R=16;");
    expect((motor.match(/canyonWandGlatt\(/g) ?? []).length).toBeGreaterThanOrEqual(6);
  });
});
