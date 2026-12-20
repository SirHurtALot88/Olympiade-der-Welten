import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Pausen der Arena (30.11., docs/design/arena-pausen-30-11.md). Chris: „die Pausen haben auch nicht funktioniert zum Teil wie bei
// Basketball da gehts einfach weiter“. Zwei Fehler, beide nur Anzeige/Steuerung (Wertungs-Fingerabdruck unveraendert):
//   1. Leertaste: ein fokussierter ANDERER Knopf (Tempo, Vollbild ...) schluckte sie (Browser-Klick statt Pause); Mini-DM hatte gar keine Pause.
//   2. Spielpause (Viertel/Drittel/Halbzeit): die Tafel stand 2-3,6 s Wandzeit, die Simulation pausierte aber nur ~1 s Sendezeit -- das Spiel lief hinter der Tafel weiter.
const lies = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const hud = lies("app/foundation/battle-arena/ArenaHudErlebnis.tsx");
const motor = lies("public/mockups/battle-mode.engine.js");
const teil = (von: string, bis: string) => {
  const a = motor.indexOf(von);
  expect(a, von).toBeGreaterThan(-1);
  const b = motor.indexOf(bis, a);
  expect(b, bis).toBeGreaterThan(a);
  return motor.slice(a, b);
};

describe("Leertaste = Pause, auch mit Fokus auf einem anderen Knopf", () => {
  it("das HUD nimmt die Leertaste in der Fangphase und laesst Knoepfe nicht mehr aus", () => {
    const vorher = hud.slice(hud.indexOf("const vorher = (ev: KeyboardEvent)"), hud.indexOf("const tabLos"));
    expect(vorher).toMatch(/k === " "\) \{[^}]*nimm\(\);[^}]*#mdffaStart[^}]*"#play"/);
    const danach = hud.slice(hud.indexOf("const danach ="), hud.indexOf('window.addEventListener("keydown", vorher, true)'));
    expect(danach).not.toContain('" "');
    expect(danach).not.toContain("BUTTON");
  });
  it("der Browser-Klick beim Loslassen der Leertaste wird abgefangen (Hud und Motor)", () => {
    const hoch = hud.slice(hud.indexOf("const hoch = (ev: KeyboardEvent)"), hud.indexOf("const wechsel"));
    expect(hoch).toMatch(/ev\.key === " "[\s\S]*preventDefault\(\)[\s\S]*stopImmediatePropagation\(\)/);
    const hudTaste = teil("function hudTaste(ev)", "function hudSysInit()");
    expect(hudTaste).not.toContain('tag==="BUTTON"||ev.repeat');
    expect(hudTaste).toContain('hudAktion("play")');
    expect(motor).toContain('document.addEventListener("keyup",hudTasteHoch)');
  });
});

describe("Spielpause (Viertel/Drittel/Halbzeit) haelt das Spiel an", () => {
  it("loop() laesst die Anzeige-Zeit stehen, solange die Tafel eingeblendet ist, und aendert keinen Tick", () => {
    const loop = teil("function loop(ts){", "// VEREINE — Name und Kuerzel");
    expect(loop).toContain("const spielpauseHalt=running&&spielpauseHaelt();");
    expect(loop).toContain("if(!spielpauseHalt)acc+=dt*wirksamesTempo()/anzeigeBremse();");
    expect(loop).toContain("if(!spielpauseHalt)stepFloats();");
    // Die Ticks selbst (Festschritt 1/60) bleiben, die Sondenwege (Wertung) kennen die Haltung nicht.
    expect(loop).toMatch(/while\(acc>=1\/60\)\{anzeigeSechzigstel\(zf\);acc-=1\/60;(rmTicks\+\+;)?\}/);
    const halt = teil("function spielpauseHaelt()", "// SCHIEDSRICHTER");
    expect(halt).toContain("sondenAktiv||done");
  });
  it("haelt der Mensch an, steht auch die Restzeit der Tafel (Wandzeit) und laeuft nach Weiter fort", () => {
    const loop = teil("function loop(ts){", "// VEREINE — Name und Kuerzel");
    expect(loop).toMatch(/if\(!running&&vpSichtbarBis>0&&!sondenAktiv\)vpSichtbarBis\+=dt\*1000;/);
  });
});

describe("Mini-DM: Leertaste haelt die Rundenshow an", () => {
  it("die Schau plant ueber mdffaPlane (Restzeit bleibt), die Buehnenuhr friert ein, der Knopf bleibt als Pause/Weiter", () => {
    expect(motor).not.toMatch(/mdffaOffenbarungsTimer=setTimeout\(\(\)=>\{\s*\n\s*if\(titelkarte/);
    expect(motor).not.toContain("mdffaOffenbarungsTimer=setTimeout(()=>spieleTakte");
    expect(motor).not.toContain("mdffaOffenbarungsTimer=setTimeout(()=>enthuelleSchritt");
    expect(motor).not.toContain("mdffaOffenbarungsTimer=setTimeout(()=>naechsteRunde");
    expect(motor).toContain("const jetzt=()=>((mdffaPausiertSeit||mdffaWand())-mdffaPausenSumme)/1000;");
    const start = teil('document.getElementById("mdffaStart").addEventListener("click"', 'document.getElementById("mdffaAlles")');
    expect(start).toContain("mdffaPauseUmschalten()");
    expect(start).not.toContain("startBtn.disabled=true");
  });
});

describe("Wandzeit-Anzeige-Timer halten mit dem Spiel an", () => {
  it("Callout-Banner, HUD-Einblender und das Fecht-Periodenbuendel laufen ueber ptSet/ptClear, loop() meldet jeden Wechsel von running", () => {
    expect(motor).toContain("calloutTimer=ptSet(");
    expect(motor).toContain("hudEinblenderTimer=ptSet(");
    expect(motor).toContain("fechtPeriodenQuietT=ptSet(");
    expect(motor).toContain("fechtPeriodenMaxT=ptSet(");
    expect(motor).not.toMatch(/(calloutTimer|hudEinblenderTimer|fechtPeriodenQuietT|fechtPeriodenMaxT)=setTimeout\(/);
    expect(motor).toContain("if(running!==anzeigeLief){ anzeigeLief=running; ptPause(!running); }");
  });
});
