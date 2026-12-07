/**
 * Waechter fuer den Gast-Modus der rho-Sonden (07.12., Beschluss der Projektleitung,
 * docs/design/sonden-gast-symmetrie-07-12.md Empfehlung 1, docs/regeln/abnahme-arena.md):
 *
 * 1. Standard ist "sym" (Gastkader je Disziplin wie die Heimseite nach Disziplinwert geordnet);
 *    `--gast-unsortiert` bzw. `--alt-sonde` ist der Rueckweg auf die alte Sonde.
 * 2. Die Abnahme-Skripte lesen den Modus ueber `gastModusAusArgs` (kein eigener Standard je Skript).
 * 3. Der Modus steht als eigenes Feld `gastModus` im Messcache-Schluessel, damit kein alter Eintrag
 *    (alte Sonde ohne Feld) als neue Messung gilt und alt/sym nie denselben Schluessel teilen.
 * 4. Die CI-Basislinie steht im selben Modus wie der Waechter.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { messSchluessel } from "../scripts/lib/messcache.mjs";
import {
  familieFuerGastModus,
  gastModusAusArgs,
  IST_GAST_SCHALTER,
} from "../scripts/lib/rangtreue-messung.mjs";

const WURZEL = path.resolve(__dirname, "..");
const lies = (datei: string) => readFileSync(path.join(WURZEL, datei), "utf8");

type Spieler = { name: string; d: Record<string, number> };
const sp = (name: string, tennis: number): Spieler => ({ name, d: { tennis } });

describe("Gast-Modus der Sonden", () => {
  it("Standard ist sym, Rueckweg --gast-unsortiert / --alt-sonde", () => {
    expect(gastModusAusArgs([])).toBe("sym");
    expect(gastModusAusArgs(["24", "tennis", "--node"])).toBe("sym");
    expect(gastModusAusArgs(["--gast-sortiert"])).toBe("sym");
    expect(gastModusAusArgs(["--gast-unsortiert"])).toBe("alt");
    expect(gastModusAusArgs(["--alt-sonde"])).toBe("alt");
    expect(() => gastModusAusArgs(["--gast-sortiert", "--alt-sonde"])).toThrow();
    for (const a of ["--gast-sortiert", "--gast-unsortiert", "--alt-sonde"]) expect(IST_GAST_SCHALTER(a)).toBe(true);
    expect(IST_GAST_SCHALTER("--node")).toBe(false);
  });

  it("sym sortiert nur den Gast, stabil absteigend; alt laesst die Familie unveraendert", () => {
    const heim = [sp("h1", 10), sp("h2", 90)];
    const gast = [sp("g1", 20), sp("g2", 80), sp("g3", 80), sp("g4", 50)];
    const familie = [{ label: "p1", heim, gast }];

    const sym = familieFuerGastModus(familie, "tennis", "sym");
    expect(sym[0].gast.map((s: Spieler) => s.name)).toEqual(["g2", "g3", "g4", "g1"]);
    expect(sym[0].heim).toBe(heim);
    expect(familie[0].gast.map((s) => s.name)).toEqual(["g1", "g2", "g3", "g4"]);

    expect(familieFuerGastModus(familie, "tennis", "alt")).toBe(familie);
  });

  it("der Messcache-Schluessel trennt alt, sym und die alte Sonde ohne Feld", () => {
    const basis = { disziplin: "tennis", motor: "node" as const, skriptVersion: "test/1" };
    const ohne = messSchluessel({ ...basis, parameter: { spiele: 24, schalter: [] } }).hash;
    const sym = messSchluessel({ ...basis, parameter: { spiele: 24, gastModus: "sym", schalter: [] } }).hash;
    const alt = messSchluessel({ ...basis, parameter: { spiele: 24, gastModus: "alt", schalter: [] } }).hash;
    expect(new Set([ohne, sym, alt]).size).toBe(3);
  });

  it("die Abnahme-Skripte lesen den Modus ueber gastModusAusArgs und schreiben ihn in den Cache-Schluessel", () => {
    for (const datei of [
      "scripts/miss-alle-disziplinen.mjs",
      "scripts/messe-arena-einfluss.mjs",
      "scripts/miss-star-paartreue.mjs",
      "scripts/pruefe-rangtreue-schranke.mjs",
      "scripts/baue-rangtreue-basislinie.mjs",
      "scripts/miss-spurt-mischung.mjs",
    ]) {
      const quelle = lies(datei);
      expect(quelle, datei).toContain("gastModusAusArgs(");
      expect(quelle, datei).not.toMatch(/GAST_SORTIERT\s*=\s*[^;]*includes\("--gast-sortiert"\)/);
      expect(quelle, datei).not.toMatch(/roheArgs\.some\(IST_GAST_SORTIERT\)/);
    }
    for (const datei of ["scripts/miss-alle-disziplinen.mjs", "scripts/messe-arena-einfluss.mjs"]) {
      expect(lies(datei), datei).toMatch(/gastModus: GAST_MODUS/);
    }
  });

  it("die CI-Basislinie steht im Modus sym (wie der Waechter)", () => {
    const basis = JSON.parse(lies("data/generated/rangtreue-basislinie.json")) as { gastModus?: string };
    expect(basis.gastModus).toBe("sym");
  });
});
