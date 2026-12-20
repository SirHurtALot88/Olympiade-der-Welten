import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { STELLSCHRAUBEN } from "@/lib/stellschrauben/register";
import { erzeugterAbschnitt } from "@/lib/stellschrauben/liste";

// Wächter Stellschrauben-Register (Chris 20.12.): jede angeschlossene Schraube hat genau einen Tag an ihrer Austrittsstelle,
// jeder Tag steht im Register, die Tabelle in der Fachdatei ist aktuell. Regel: docs/regeln/stellschrauben.md.
const WURZEL = path.resolve(__dirname, "..");
const TAG = /\/\/ @stellschraube ([a-z]+\.[a-z]+)\b/g;
const ORDNER = ["lib", "app", "components", "pages", "src"];

function quelldateien(dir: string, acc: string[] = []): string[] {
  if (!existsSync(dir)) return acc;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const voll = path.join(dir, name);
    if (statSync(voll).isDirectory()) quelldateien(voll, acc);
    else if (/\.(ts|tsx|mts)$/.test(name)) acc.push(voll);
  }
  return acc;
}

const gefunden = new Map<string, string[]>();
for (const ordner of ORDNER) {
  for (const datei of quelldateien(path.join(WURZEL, ordner))) {
    const rel = path.relative(WURZEL, datei).split(path.sep).join("/");
    if (rel === "lib/stellschrauben/register.ts") continue;
    for (const m of readFileSync(datei, "utf8").matchAll(TAG)) gefunden.set(m[1], [...(gefunden.get(m[1]) ?? []), rel]);
  }
}

describe("Stellschrauben-Register", () => {
  it("ids sind eindeutig und haben die Form system.name", () => {
    const ids = STELLSCHRAUBEN.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of STELLSCHRAUBEN) expect(s.id).toMatch(/^[a-z]+\.[a-z]+$/);
  });

  it("jeder Eintrag nennt Austritt, Kopplung, Symptom und Messung", () => {
    for (const s of STELLSCHRAUBEN) {
      expect(existsSync(path.join(WURZEL, s.austritt.datei)), `${s.id}: Datei ${s.austritt.datei}`).toBe(true);
      for (const feld of [s.name, s.richtung, s.austritt.stelle, s.koppelt, s.symptom, s.messung]) expect(feld.trim().length).toBeGreaterThan(5);
    }
  });

  it("jede angeschlossene Schraube hat genau einen Tag, und zwar in ihrer Austrittsdatei", () => {
    for (const s of STELLSCHRAUBEN.filter((x) => x.status === "angeschlossen")) {
      expect(gefunden.get(s.id), `${s.id}: Tag fehlt oder steht mehrfach`).toEqual([s.austritt.datei]);
    }
  });

  it("geplante Schrauben tragen noch keinen Tag", () => {
    for (const s of STELLSCHRAUBEN.filter((x) => x.status === "geplant")) expect(gefunden.has(s.id), s.id).toBe(false);
  });

  it("jeder Tag im Code steht im Register", () => {
    const bekannt = new Set(STELLSCHRAUBEN.map((s) => s.id));
    for (const id of gefunden.keys()) expect(bekannt.has(id), `Tag ohne Registereintrag: ${id}`).toBe(true);
  });

  it("die Tabelle in docs/regeln/stellschrauben.md ist aktuell", () => {
    const text = readFileSync(path.join(WURZEL, "docs/regeln/stellschrauben.md"), "utf8");
    expect(text, "Tabelle veraltet: npx tsx scripts/stellschrauben-liste.ts --schreiben").toContain(erzeugterAbschnitt());
  });
});
