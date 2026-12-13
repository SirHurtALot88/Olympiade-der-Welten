/**
 * Waechter fuer die Strecke aus dem Seed (13.12., arena-engine/61-09-zeitfahren-iso-welt.js, Welt Hoellenschlund).
 *
 * Der Streckengenerator `zfHStreckeBauen` ist reine Darstellung (kein rr(), nichts im Node-Motor). Dieser Test zieht seinen Quelltext
 * aus dem Modul, fuehrt ihn aus und prueft fuer viele Seeds, dass "Bild = Wertung" haelt: eine Kurven-Zone der Rechnung (Rezept
 * `gelaende` in 62-03) ist im Bild eine echte Kurve, Steigung und Abfahrt laufen fast gerade, der Weg passt in die Welt, kommt sich nicht
 * zu nahe, und die Schlucht liegt quer zum Weg auf einer geraden Stelle. Gleicher Seed = gleiche Strecke.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const WURZEL = path.resolve(__dirname, "..");
const modul = readFileSync(path.join(WURZEL, "arena-engine/61-09-zeitfahren-iso-welt.js"), "utf8");
const rezept = readFileSync(path.join(WURZEL, "arena-engine/62-03-zeitfahren-art.js"), "utf8");

type Zone = { von: number; bis: number; art: string };
type Strecke = { punkte: number[][]; schlucht: { x: number; y: number; nx: number; ny: number }; laenge: number; versuche: number };

function zonenAusRezept(): Zone[] {
  const block = /gelaende:\[([\s\S]*?)\]\s*,\s*bergSkill/.exec(rezept);
  if (!block) throw new Error("gelaende-Block im Zeitfahren-Rezept nicht gefunden");
  return [...block[1].matchAll(/\{von:([\d.]+),bis:([\d.]+),art:"(\w+)"\}/g)].map((m) => ({ von: +m[1], bis: +m[2], art: m[3] }));
}

function generator(): (hash: number, zonen: Zone[], WB: number, HB: number, EXT: number, S: { halb: number; br: number }) => Strecke | null {
  const mul = /^ {2}function zfHMul\(a\)[^\n]*$/m.exec(modul);
  const start = modul.indexOf("  function zfHStreckeBauen(");
  const ende = modul.indexOf("  // Die Welt-Beschreibung fuer einen Seed-Schluessel");
  if (!mul || start < 0 || ende < start) throw new Error("Generator im Modul nicht gefunden");
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  return new Function(`${mul[0]}\n${modul.slice(start, ende)}\nreturn zfHStreckeBauen;`)();
}

const WB = 64, HB = 48, EXT = 6, SCHLUCHT = { halb: 10.5, br: 2.9 };
const bauen = generator();
const zonen = zonenAusRezept();
const seeds = Array.from({ length: 60 }, (_, i) => (i + 1) * 104729 + 13);

const winkel = (p: number[][], k: number) => { const a = Math.max(0, k - 2), b = Math.min(p.length - 1, k + 2); return Math.atan2(p[b][1] - p[a][1], p[b][0] - p[a][0]); };
const diff = (a: number, b: number) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

describe("Zeitfahren: Strecke aus dem Seed (Hoellenschlund)", () => {
  it("das Rezept hat die sieben Zonen, die der Generator liest", () => {
    expect(zonen.map((z) => z.art)).toEqual(["kurve", "steigung", "abfahrt", "kurve", "steigung", "abfahrt", "kurve"]);
  });

  it("jeder Seed liefert eine Strecke, die passt (Rand, Abstand, Laenge)", () => {
    for (const h of seeds) {
      const s = bauen(h, zonen, WB, HB, EXT, SCHLUCHT);
      expect(s, `Seed ${h}`).not.toBeNull();
      const p = s!.punkte;
      expect(s!.laenge).toBeGreaterThanOrEqual(138);
      expect(s!.laenge).toBeLessThanOrEqual(176);
      for (const q of p) expect(Math.min(q[0], q[1], WB - q[0], HB - q[1])).toBeGreaterThanOrEqual(5.4);
      let nah = 1e9;
      for (let a = 0; a < p.length; a++) for (let b = a + 12; b < p.length; b++) nah = Math.min(nah, Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1]));
      expect(nah, `Seed ${h}`).toBeGreaterThanOrEqual(12.4);
    }
  });

  it("Bild = Wertung: Kurven-Zonen sind Kurven, Steigung und Abfahrt laufen fast gerade", () => {
    for (const h of seeds) {
      const s = bauen(h, zonen, WB, HB, EXT, SCHLUCHT)!;
      const p = s.punkte, L = s.laenge - 2 * EXT, kAt = (f: number) => Math.max(0, Math.min(p.length - 1, Math.round((EXT + f * L) / 2)));
      for (const z of zonen) {
        const k0 = kAt(z.von), k1 = kAt(z.bis); let summe = 0;
        for (let k = k0 + 1; k <= k1; k++) summe += Math.abs(diff(winkel(p, k - 1), winkel(p, k)));
        const grad = (summe * 180) / Math.PI;
        if (z.art === "kurve") expect(grad, `Seed ${h} Kurve ${z.von}`).toBeGreaterThanOrEqual(45);
        else expect(grad, `Seed ${h} ${z.art} ${z.von}`).toBeLessThanOrEqual(20);
      }
    }
  });

  it("die Schlucht liegt auf dem Weg, ausserhalb jeder Kurven-Zone, und quer zu ihm", () => {
    for (const h of seeds) {
      const s = bauen(h, zonen, WB, HB, EXT, SCHLUCHT)!, p = s.punkte, L = s.laenge - 2 * EXT;
      let best = 0, bd = 1e9;
      p.forEach((q, k) => { const d = Math.hypot(q[0] - s.schlucht.x, q[1] - s.schlucht.y); if (d < bd) { bd = d; best = k; } });
      expect(bd).toBeLessThan(1.1);
      const f = (best * 2 - EXT) / L;
      for (const z of zonen) if (z.art === "kurve") expect(f > z.von - 0.02 && f < z.bis + 0.02, `Seed ${h} Bruecke in Kurve`).toBe(false);
      const t = [Math.cos(winkel(p, best)), Math.sin(winkel(p, best))];
      expect(Math.abs(t[0] * s.schlucht.nx + t[1] * s.schlucht.ny)).toBeLessThan(0.15);
    }
  });

  it("gleicher Seed = gleiche Strecke, verschiedene Seeds = verschiedene Strecken", () => {
    const a = bauen(seeds[0], zonen, WB, HB, EXT, SCHLUCHT)!, b = bauen(seeds[0], zonen, WB, HB, EXT, SCHLUCHT)!;
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const kennungen = new Set(seeds.slice(0, 30).map((h) => { const s = bauen(h, zonen, WB, HB, EXT, SCHLUCHT)!; return s.punkte[0].map((v) => Math.round(v)).join(",") + "|" + s.punkte[s.punkte.length >> 1].map((v) => Math.round(v)).join(","); }));
    expect(kennungen.size).toBeGreaterThanOrEqual(25);
  });
});
