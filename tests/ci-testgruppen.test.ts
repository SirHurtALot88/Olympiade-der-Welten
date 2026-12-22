/**
 * JEDE TESTDATEI LÄUFT JE VOLLEM CI-LAUF GENAU EINMAL (22.12.).
 *
 * Die Aufteilung steht in `scripts/ci-testgruppen.ts`. Hier wird die Zusage geprüft: keine Datei geht verloren,
 * keine läuft doppelt, und ci.yml fährt die Gruppen wirklich so.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { alleTestdateien, ARENA_CHROMIUM, gruppenVollerLauf } from "../scripts/ci-testgruppen";

const ci = readFileSync(join(process.cwd(), ".github/workflows/ci.yml"), "utf8");
const job = (name: string) => {
  const anfang = ci.indexOf(`\n  ${name}:\n`);
  expect(anfang, `Job ${name}`).toBeGreaterThan(-1);
  const naechster = ci.slice(anfang + 1).search(/\n  [a-z-]+:\n/);
  return ci.slice(anfang, naechster > 0 ? anfang + 1 + naechster : undefined);
};

// `ci-auswahlen-wachsen-mit` legt waehrend seines Laufs kurz eine Probedatei in tests/ an. Laeuft es neben diesem Test,
// darf sie den Vergleich nicht kippen.
const ohneProbe = (dateien: string[]) => dateien.filter((datei) => !datei.includes("zzz-ci-auswahl-probe-")).sort();

describe("ein voller Lauf: jede Testdatei genau einmal", () => {
  const gruppen = gruppenVollerLauf();
  const zugeteilt = ohneProbe(Object.values(gruppen).flat());

  it("die Gruppen zusammen sind genau die Dateien, die Vitest einsammelt", () => {
    // Gegen Vitest selbst: ein Test ausserhalb von tests/ liefe sonst in keinem Job mehr.
    const vitest = execFileSync("npx", ["vitest", "list", "--filesOnly"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
      .split("\n")
      .map((zeile) => zeile.trim())
      .filter(Boolean);
    expect(zugeteilt).toEqual(ohneProbe(vitest));
  }, 180_000);

  it("keine Datei steht in zwei Gruppen", () => {
    expect(zugeteilt.filter((datei, i) => zugeteilt.indexOf(datei) !== i)).toEqual([]);
  });

  it("kein Dateiname trifft als Vitest-Filter eine zweite Datei", () => {
    // `vitest run <pfad>` filtert nach Teilzeichenkette: `a.test.ts` zoege `a.test.tsx` mit.
    const alle = alleTestdateien();
    const tsx = new Set(alle.filter((datei) => datei.endsWith(".tsx")).map((datei) => datei.slice(0, -1)));
    expect(alle.filter((datei) => tsx.has(datei))).toEqual([]);
  });

  it("jede Chromium-Datei hat genau einen Schritt im Arena-Job und keinen in einem anderen Job", () => {
    const arena = job("arena-chromium-tests");
    for (const datei of ARENA_CHROMIUM) {
      expect(arena.split(`run: npx vitest run ${datei}\n`).length - 1, datei).toBe(1);
      expect(ci.split(`run: npx vitest run ${datei}\n`).length - 1, datei).toBe(1);
    }
  });

  it("volle Suite faehrt nur den Rest, die Persistenz-Suiten lassen weg, was anderswo laeuft", () => {
    expect(job("full-test-suite")).toContain("ci-testgruppen.ts rest");
    expect(job("persistenz-suiten")).toContain("--ohne-anderswo --shard=${{ matrix.shard }}/4");
    for (const skript of ["ci:flow-smoke", "ci:quelltext-waechter", "ci:render-waechter"]) {
      expect(job("test-and-smoke")).toContain(`npm run ${skript}`);
    }
  });
});
