import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { werteRahmenAus, RAHMEN_AUSSETZER_MS } from "@/app/foundation/battle-arena/arena-rahmen";

// Ruckel-Aufzeichner (20.12.): Auswertung rechnet richtig, Motor und Seite sind verdrahtet, ohne Aufzeichnung kostet es nichts.
const lies = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

function roh(n: number, schritt: number) {
  const r = { t: [] as number[], dt: [] as number[], ticks: [] as (number | null)[], simMs: [] as (number | null)[], drawMs: [] as (number | null)[], hudMs: [] as (number | null)[], ganzMs: [] as (number | null)[], heapKb: [] as (number | null)[] };
  for (let i = 0; i < n; i++) {
    r.t.push(i * schritt);
    r.dt.push(i ? schritt : 0);
    r.ticks.push(i % 4 === 0 ? 1 : 0);
    r.simMs.push(0.5);
    r.drawMs.push(3);
    r.hudMs.push(0.5);
    r.ganzMs.push(4);
    r.heapKb.push(1000);
  }
  return r;
}

describe("Ruckel-Aufzeichner: Auswertung", () => {
  it("gleichmäßige 60 fps: keine Aussetzer, Takt erkannt", () => {
    const e = werteRahmenAus(roh(600, 1000 / 60), [], [], {}, 10);
    expect(e.zusammenfassung.fpsMittel).toBeGreaterThan(59);
    expect(e.zusammenfassung.aussetzerAnzahl).toBe(0);
    expect(e.zusammenfassung.takt.bilderMitTakt).toBe(150);
    expect(e.zusammenfassung.takt.mehrAlsEinTakt).toBe(0);
  });
  it("ein 80-ms-Aussetzer bekommt Zeitpunkt, Ereignis und Ursache Zeichnen", () => {
    const r = roh(300, 16);
    r.dt[200] = 80;
    r.t = r.t.map((_, i) => (i < 200 ? i * 16 : 3200 + 80 + (i - 201) * 16));
    r.t[200] = 3280;
    r.drawMs[200] = 70;
    r.ganzMs[200] = 72;
    const e = werteRahmenAus(r, [{ n: "Sturz von Tom", kind: "sturz", t: 3000 }], [], {}, 5);
    expect(e.zusammenfassung.aussetzerAnzahl).toBe(1);
    const a = e.aussetzer[0]!;
    expect(a.bildzeit).toBe(80);
    expect(a.ereignis?.text).toBe("Sturz von Tom");
    expect(e.zusammenfassung.aussetzerUrsache.motorZeichnen).toBe(1);
    expect(RAHMEN_AUSSETZER_MS).toBe(25);
  });
  it("Pause (über 1 s) zählt nicht als Aussetzer", () => {
    const r = roh(100, 16);
    r.dt[50] = 5000;
    expect(werteRahmenAus(r, [], [], {}, 5).zusammenfassung.aussetzerAnzahl).toBe(0);
  });
  it("ohne Motor-Messung: Takt nicht messbar, Aussetzer ohne Aufteilung", () => {
    const r = roh(100, 16);
    r.ticks.fill(null); r.simMs.fill(null); r.drawMs.fill(null); r.hudMs.fill(null); r.ganzMs.fill(null);
    r.dt[60] = 50;
    const e = werteRahmenAus(r, [], [], {}, 2);
    expect(e.zusammenfassung.takt.messbar).toBe(false);
    expect(e.zusammenfassung.aussetzerUrsache.ohneMessung).toBe(1);
    expect(e.aussetzer[0]!.motor).toBeNull();
  });
});

describe("Ruckel-Aufzeichner: Verdrahtung", () => {
  it("Motor meldet nur bei aktivem Aufzeichner und rührt keinen Sim-Zustand an", () => {
    const loop = lies("arena-engine/71-01-ui-hud-system.js");
    expect(loop).toContain("rm&&rm.aktiv&&typeof rm.bild===\"function\"");
    expect(loop).toContain("rmTicks++");
    expect(lies("arena-engine/70-01-ui-effekte-zeit-livestand.js")).toContain("rm.aktiv&&typeof rm.ereignis");
    expect(lies("public/mockups/battle-mode.engine.js")).toContain("window.__arenaRahmen");
  });
  it("Knopf und Umschalt+P sind in der Anzeige und in der Tastenhilfe", () => {
    expect(lies("app/foundation/battle-arena/ArenaBildrate.tsx")).toContain("arena-rahmen-knopf");
    expect(lies("app/foundation/battle-arena/ArenaHudErlebnis.tsx")).toContain("Umschalt+P");
  });
});
