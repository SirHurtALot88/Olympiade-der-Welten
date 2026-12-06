// Messcache (Backlog #24): der Schluessel muss sich bewegen, wenn etwas die Messung beeinflussen kann,
// und stillstehen, wenn nur eine fremde Disziplin sich aendert. Ein falscher Treffer waere schlimmer als Langsamkeit.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
// @ts-expect-error reine .mjs-Module ohne Typen
import { messSchluessel, messeMitCache, cacheLesen, REZEPT_DATEIEN } from "../scripts/lib/messcache.mjs";
// @ts-expect-error reine .mjs-Module ohne Typen
import { ladeManifest, moduleFuerDisziplin } from "../scripts/lib/engine-module.mjs";

const ECHT = path.resolve(__dirname, "..");
const wurzel = mkdtempSync(path.join(tmpdir(), "messcache-test-"));
afterAll(() => rmSync(wurzel, { recursive: true, force: true }));

const manifest = ladeManifest(path.join(ECHT, "arena-engine/reihenfolge.json"));
const mockups = path.join(wurzel, "public/mockups");

/** Schreibt Modul UND Gesamtdatei konsistent neu (sonst greift zu Recht der Gesamtdatei-Rueckfall). */
function setzeZusammen() {
  const teile = manifest.module.map((m: { datei: string }) => readFileSync(path.join(wurzel, "arena-engine", m.datei)));
  writeFileSync(path.join(mockups, "battle-mode.engine.js"), Buffer.concat(teile));
}
function aendereModul(datei: string) {
  const p = path.join(wurzel, "arena-engine", datei);
  writeFileSync(p, readFileSync(p, "utf8") + "// aenderung\n");
  setzeZusammen();
}
const schluessel = (d: string, parameter: unknown = { n: 8 }, extra: object = {}) =>
  messSchluessel({ disziplin: d, parameter, skriptVersion: "t/1", motor: "node", wurzel, ...extra }).hash;

beforeEach(() => {
  rmSync(wurzel, { recursive: true, force: true });
  mkdirSync(mockups, { recursive: true });
  cpSync(path.join(ECHT, "arena-engine"), path.join(wurzel, "arena-engine"), { recursive: true });
  for (const d of ["battle-mode.engine.js", "battle-mode.rezepte.js", "battle-mode.kulissen.js"]) {
    cpSync(path.join(ECHT, "public/mockups", d), path.join(mockups, d));
  }
  for (const d of REZEPT_DATEIEN as string[]) {
    if (existsSync(path.join(wurzel, d))) continue;
    mkdirSync(path.dirname(path.join(wurzel, d)), { recursive: true });
    cpSync(path.join(ECHT, d), path.join(wurzel, d));
  }
  mkdirSync(path.join(wurzel, "scripts/lib"), { recursive: true });
  cpSync(path.join(ECHT, "scripts/lib/rangtreue-messung.mjs"), path.join(wurzel, "scripts/lib/rangtreue-messung.mjs"));
}, 60_000);

describe("Messcache-Schluessel", () => {
  it("ist bei unveraenderten Dateien stabil, unabhaengig von der Parameter-Reihenfolge", () => {
    expect(schluessel("tennis", { n: 8, k: 6 })).toBe(schluessel("tennis", { k: 6, n: 8 }));
  });

  it("aendert sich bei jedem EIGEN-, CHASSIS- und KERN-Modul der Disziplin", () => {
    const l = moduleFuerDisziplin(manifest, "tennis");
    for (const [art, liste] of [["eigen", l.eigen], ["chassis", l.chassis], ["kern", l.kern]] as const) {
      beforeEachReset();
      const vorher = schluessel("tennis");
      aendereModul(liste[0].datei);
      expect(schluessel("tennis"), `${art}: ${liste[0].datei}`).not.toBe(vorher);
    }
  }, 60_000);

  it("bleibt gleich, wenn nur ein Modul einer fremden Disziplin sich aendert", () => {
    const l = moduleFuerDisziplin(manifest, "tennis");
    const gelesen = new Set([...l.eigen, ...l.chassis, ...l.kern].map((m: { datei: string }) => m.datei));
    const fremd = manifest.module.find((m: { datei: string; disziplinen?: string[] }) =>
      !gelesen.has(m.datei) && m.disziplinen?.length && !m.disziplinen.includes("kern"));
    expect(fremd, "es muss ein Modul geben, das Tennis nicht liest").toBeTruthy();
    const vorher = schluessel("tennis");
    aendereModul(fremd.datei);
    expect(schluessel("tennis")).toBe(vorher);
    // ... die Disziplin, der das Modul gehoert (oder ihr Chassis), sieht die Aenderung aber
    const eigner = fremd.disziplinen[0];
    const ids = Object.values(manifest.chassis).flat() as string[];
    if (ids.includes(eigner)) expect(schluessel(eigner)).not.toBe(schluessel(eigner, { n: 8 }, { wurzel: ECHT }));
  }, 60_000);

  it("aendert sich bei Rezept- und Gewichtsdateien", () => {
    for (const d of REZEPT_DATEIEN as string[]) {
      beforeEachReset();
      const vorher = schluessel("tennis");
      const p = path.join(wurzel, d);
      writeFileSync(p, readFileSync(p, "utf8") + "\n// x\n");
      expect(schluessel("tennis"), d).not.toBe(vorher);
    }
  }, 60_000);

  it("faellt auf die Gesamtdatei zurueck, wenn sie von Hand verstellt wurde (kein falscher Treffer)", () => {
    const vorher = schluessel("tennis");
    const p = path.join(mockups, "battle-mode.engine.js");
    writeFileSync(p, readFileSync(p, "utf8") + "\n// von Hand\n");
    expect(schluessel("tennis")).not.toBe(vorher);
  });

  it("Messparameter, Motor und Skriptversion fliessen ein", () => {
    const basis = schluessel("tennis", { n: 8, saat: 1 });
    expect(schluessel("tennis", { n: 9, saat: 1 })).not.toBe(basis);
    expect(schluessel("tennis", { n: 8, saat: 2 })).not.toBe(basis);
    expect(schluessel("tennis", { n: 8, saat: 1, flags: ["--x"] })).not.toBe(basis);
    expect(messSchluessel({ disziplin: "tennis", parameter: { n: 8, saat: 1 }, skriptVersion: "t/2", motor: "node", wurzel }).hash).not.toBe(basis);
    expect(messSchluessel({ disziplin: "tennis", parameter: { n: 8, saat: 1 }, skriptVersion: "t/1", motor: "chromium", wurzel }).hash).not.toBe(basis);
    expect(schluessel("hockey", { n: 8, saat: 1 })).not.toBe(basis);
  });
});

function beforeEachReset() {
  // frischer Arbeitsbaum zwischen den Durchlaeufen einer Schleife
  rmSync(path.join(wurzel, "arena-engine"), { recursive: true, force: true });
  cpSync(path.join(ECHT, "arena-engine"), path.join(wurzel, "arena-engine"), { recursive: true });
  for (const d of ["battle-mode.engine.js", "battle-mode.rezepte.js", "battle-mode.kulissen.js"]) {
    cpSync(path.join(ECHT, "public/mockups", d), path.join(mockups, d));
  }
  for (const d of REZEPT_DATEIEN as string[]) cpSync(path.join(ECHT, d), path.join(wurzel, d));
}

describe("messeMitCache", () => {
  const ort = path.join(tmpdir(), `messcache-ort-${process.pid}`);
  afterAll(() => rmSync(ort, { recursive: true, force: true }));
  const sl = { hash: "ab".repeat(32), bestandteile: {} };
  const still = () => {};

  it("misst einmal, liest dann aus dem Cache, erhaelt NaN und beachtet die Schalter", async () => {
    let aufrufe = 0;
    const messen = async () => { aufrufe++; return { rho: 0.9, nan: Number.NaN, liste: [1, 2] }; };
    const f = { ohneCache: false, cacheNeu: false };
    const a = await messeMitCache({ disziplin: "t", schluessel: sl, schalter: f, ort, ausgabe: still }, messen);
    const b = await messeMitCache({ disziplin: "t", schluessel: sl, schalter: f, ort, ausgabe: still }, messen);
    expect([a.ausCache, b.ausCache, aufrufe]).toEqual([false, true, 1]);
    expect(Number.isNaN(b.ergebnis.nan)).toBe(true);
    expect(b.ergebnis.liste).toEqual([1, 2]);
    await messeMitCache({ disziplin: "t", schluessel: sl, schalter: { ohneCache: true, cacheNeu: false }, ort, ausgabe: still }, messen);
    await messeMitCache({ disziplin: "t", schluessel: sl, schalter: { ohneCache: false, cacheNeu: true }, ort, ausgabe: still }, messen);
    expect(aufrufe).toBe(3);
    expect(cacheLesen(ort, "t", sl.hash)).toBeTruthy();
    expect(cacheLesen(ort, "t", "cd".repeat(32))).toBeNull();
  });
});
