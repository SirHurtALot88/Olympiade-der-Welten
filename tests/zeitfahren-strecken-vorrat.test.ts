import { readFileSync } from "node:fs";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { halteZfVorrechnenAn, leereZfStreckenVorrat, meldeZfVorrechnen, merkeZfStrecke, zfRennenZaehler, zfStreckenAnzahl, zfStreckenFuerAuftrag } from "@/lib/battle/zeitfahren-strecken-vorrat";

/**
 * Vorrat der Zeitfahr-Strecken (`zfHStreckeHolen`, arena-engine/61-09): ein Treffer liefert dasselbe wie die Suche, als Kopie; alles andere
 * wird gesucht. Der Quelltext wird aus dem Modul gezogen wie in zeitfahren-strecke-seed.test.ts.
 */
const modul = readFileSync(path.join(process.cwd(), "arena-engine/61-09-zeitfahren-iso-welt.js"), "utf8");
const stueck = (ab: string, bis: string) => modul.slice(modul.indexOf(ab), modul.indexOf(bis));

function holen(fenster: Record<string, unknown>) {
  const mul = /^ {2}function zfHMul\(a\)[^\n]*$/m.exec(modul)![0];
  const src = stueck("  function zfHStreckeBauen(", "  const ZF_AB_KARTE=");
  return new Function("window", `${mul}\n${src}\nreturn zfHStreckeHolen;`)(fenster) as (...a: unknown[]) => unknown;
}

const zonen = [{ von: 0.05, bis: 0.2, art: "kurve" }, { von: 0.42, bis: 0.55, art: "kurve" }, { von: 0.75, bis: 0.9, art: "kurve" }];
const args = [104729, zonen, 72, 52, 6, { halb: 10.5, br: 2.9 }, null] as const;

afterEach(() => leereZfStreckenVorrat());

describe("Zeitfahr-Strecken im Vorrat", () => {
  it("meldet beim Vorrechnen und liefert aus dem Vorrat bitgleich dasselbe, als Kopie", () => {
    const vorrat: Record<string, unknown> = {};
    const gesucht = holen({ __olyZfStreckenMelde: (k: string, v: unknown) => (vorrat[k] = v) })(...args);
    expect(gesucht).not.toBeNull();
    expect(Object.keys(vorrat)).toHaveLength(1);
    const aus = holen({ __olyZfStrecken: vorrat })(...args);
    expect(aus).toStrictEqual(gesucht);
    expect(aus).toStrictEqual(holen({})(...args));
    expect(aus).not.toBe(Object.values(vorrat)[0]);
  });

  it("nimmt den Vorrat nur bei exakt gleichen Argumenten", () => {
    const falsch = { [JSON.stringify([...args])]: null };
    expect(holen({ __olyZfStrecken: falsch })(...args)).toBeNull();
    expect(holen({ __olyZfStrecken: falsch })(104729 + 1, ...args.slice(1))).not.toBeNull();
  });

  it("die Ablage hält auch \"keine Strecke\" und bleibt begrenzt", () => {
    expect(zfStreckenFuerAuftrag()).toBeUndefined();
    for (let i = 0; i < 600; i++) merkeZfStrecke(`s${i}`, null);
    expect(zfStreckenAnzahl()).toBe(500);
    expect(zfStreckenFuerAuftrag()).toHaveProperty("s599", null);
    expect(zfStreckenFuerAuftrag()).not.toHaveProperty("s0");
  });

  it("das Rennen wartet, bis das Vorrechnen steht, und behält das bis dahin Gefundene", async () => {
    const vorher = zfRennenZaehler();
    meldeZfVorrechnen(async () => {
      await new Promise((r) => setTimeout(r, 5));
      merkeZfStrecke("letzte", null);
    });
    await halteZfVorrechnenAn();
    meldeZfVorrechnen(null);
    expect(zfStreckenFuerAuftrag()).toHaveProperty("letzte", null);
    expect(zfRennenZaehler()).toBe(vorher + 1);
  });
});
