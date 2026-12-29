import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { describe, expect, it } from "vitest";

import { chromiumCos, chromiumPow, chromiumSin } from "@/lib/battle/arena-node-chromium-mathe.mjs";

/**
 * DETERMINISTISCHE ENGINE-MATHE (29.12., `arena-engine/00-04-kern-mathe.js`): Browser und Node muessen gleich runden,
 * sonst geht dasselbe Gefecht beim Zuschauen anders aus als gebucht. Ohne Browser pruefbar: die Fassungen der Engine sind
 * bitgleich zu dem, womit Node bisher gebucht hat (fdlibm aus Node 22 bzw. die Nachbildung fuer sin/cos/pow).
 */
const wurzel = process.cwd();
const engineVerzeichnis = path.join(wurzel, "arena-engine");
const modul = readFileSync(path.join(engineVerzeichnis, "00-04-kern-mathe.js"), "utf8");
const EIGENE = ["atan", "atan2", "asin", "acos", "exp", "log", "log2", "expm1", "tanh", "tan", "hypot", "sin", "cos", "pow"] as const;
/** Exakt nach IEEE-754 bzw. reine Ganzzahl-/Vergleichsrechnung: ueberall gleich. */
const UEBERALL_GLEICH = ["PI", "SQRT2", "LN2", "abs", "ceil", "floor", "round", "max", "min", "sign", "sqrt", "imul", "trunc", "fround", "random"];

const engineMathe = vm.runInThisContext(`(()=>{${modul}\nreturn olyMatheErzeugen(Math);})()`) as Math;

describe("arena-engine · deterministische Mathe", () => {
  it("das erzeugte Modul passt zu den Quellen unter lib/battle/", () => {
    expect(() => execFileSync("node", ["scripts/erzeuge-arena-engine-mathe.mjs", "--pruefen"], { cwd: wurzel, stdio: "pipe" })).not.toThrow();
  });

  it("die Engine rechnet bitgleich zum bisherigen Node-Buchungsweg", () => {
    let saat = 1;
    const zufall = () => (saat = (Math.imul(saat, 1664525) + 1013904223) >>> 0) / 4294967296;
    const breiten = [1e-9, 0.4, 1, 3, 30, 700, 3000];
    const zahl = () => (zufall() * 2 - 1) * breiten[Math.floor(zufall() * breiten.length)]!;
    const abweichungen: string[] = [];
    const pruefe = (name: string, ist: number, soll: number, x: number, y?: number) => {
      if (!Object.is(ist, soll) && abweichungen.length < 10) abweichungen.push(`${name}(${x}, ${y ?? ""}) ${ist} statt ${soll}`);
    };
    for (let i = 0; i < 100_000; i += 1) {
      const x = zahl();
      const y = zahl();
      const eins = zufall() * 2 - 1;
      for (const name of ["atan", "exp", "tanh", "tan"] as const) pruefe(name, engineMathe[name](x), Math[name](x), x);
      pruefe("log", engineMathe.log(Math.abs(x)), Math.log(Math.abs(x)), x);
      pruefe("asin", engineMathe.asin(eins), Math.asin(eins), eins);
      pruefe("acos", engineMathe.acos(eins), Math.acos(eins), eins);
      pruefe("atan2", engineMathe.atan2(y, x), Math.atan2(y, x), y, x);
      pruefe("hypot", engineMathe.hypot(x, y), Math.hypot(x, y), x, y);
      pruefe("sin", engineMathe.sin(x), chromiumSin(x), x);
      pruefe("cos", engineMathe.cos(x), chromiumCos(x), x);
      pruefe("pow", engineMathe.pow(Math.abs(x), eins * 3), chromiumPow(Math.abs(x), eins * 3), x, eins * 3);
    }
    expect(abweichungen).toEqual([]);
  });

  it("die Engine nutzt keine Rechnung, die je nach Browser anders rundet", () => {
    const verstoesse: string[] = [];
    const dateien = [
      ...readdirSync(engineVerzeichnis).filter((d) => d.endsWith(".js") && d !== "00-04-kern-mathe.js").map((d) => path.join(engineVerzeichnis, d)),
      path.join(wurzel, "public", "mockups", "battle-mode.rezepte.js"),
    ];
    for (const pfad of dateien) {
      const datei = path.basename(pfad);
      readFileSync(pfad, "utf8")
        .split("\n")
        .forEach((roh, zeile) => {
          const code = roh.replace(/\/\*.*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/, "$1");
          if (/^\s*\*/.test(code)) return;
          for (const [, name] of code.matchAll(/\bMath\.([A-Za-z0-9_]+)/g)) {
            if (![...EIGENE, ...UEBERALL_GLEICH].includes(name as never)) verstoesse.push(`${datei}:${zeile + 1} Math.${name}`);
          }
          if (/[\w)\]]\s*\*\*=?\s*[\w(]/.test(code)) verstoesse.push(`${datei}:${zeile + 1} ** (Math.pow nehmen)`);
          // Umwege an der Ersetzung vorbei: fremdes Math-Objekt, Zugriff per Klammer, herausgezogene Funktionen.
          if (/(window|globalThis|self)\.Math\b|\bMath\[|\}\s*=\s*Math\b/.test(code) && !code.includes("olyMatheErzeugen(globalThis.Math)")) {
            verstoesse.push(`${datei}:${zeile + 1} Math-Umweg`);
          }
        });
    }
    expect(verstoesse).toEqual([]);
    const kopf = readFileSync(path.join(engineVerzeichnis, "00-01-kern-start-bilder-sprites.js"), "utf8");
    expect(kopf).toContain("const Math=olyMatheErzeugen(globalThis.Math);");
  });
});
