import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// TDM-ARENA THEMEN (15.12., docs/design/tdm-benchmark-bau-13-12.md Abschnitt P4b): die gemalte Buehne hat zwei Themen (sand, frost). Reine Anzeige, deshalb nur Textwaechter:
// jede Bilddatei der Buehne existiert, die Eis-Bilder haben Herkunft und Fusspunkt, die Themenwahl haengt an der Kulisse, nicht an einer Prozessvariable.

const wurzel = process.cwd();
const motor = readFileSync(path.join(wurzel, "arena-engine/61-10-tdm-buehne-gemalt.js"), "utf8");
const ordner = path.join(wurzel, "public/sprites/arena/tdm");

describe("TDM-Arena: Themen der gemalten Buehne", () => {
  it("jede Datei aus TDM_B_DATEIEN liegt unter public/sprites/arena/tdm", () => {
    const block = motor.slice(motor.indexOf("const TDM_B_DATEIEN"), motor.indexOf("const TDM_B_VORHANDEN"));
    const dateien = [...block.matchAll(/:"([a-z0-9_/]+\.png)"/g)].map((m) => m[1]);
    expect(dateien.length).toBeGreaterThan(25);
    for (const d of dateien) expect(existsSync(path.join(ordner, d)), d).toBe(true);
  });

  it("es gibt die Themen sand und frost, frost haengt an der Kulisse \"frost\"", () => {
    expect(motor).toMatch(/sand:Object\.freeze\(\{id:"sand"/);
    expect(motor).toMatch(/frost:Object\.freeze\(\{id:"frost"/);
    expect(motor).toContain('kulisseAktiv.id==="frost"');
    expect(motor).not.toContain("process.env");
  });

  it("die fuenf Eis-Bilder haben Herkunft (PixelLab) und die Props einen Fusspunkt", () => {
    const quellen = JSON.parse(readFileSync(path.join(ordner, "eis/quellen.json"), "utf8"));
    const info = JSON.parse(readFileSync(path.join(ordner, "eis/info.json"), "utf8"));
    const namen = ["boden_eis_a", "boden_schnee_b", "boden_matsch_c", "eis_saeule", "eis_barrikade"];
    for (const n of namen) {
      expect(quellen[`${n}.png`]?.quelle, n).toMatch(/PixelLab/);
      expect(existsSync(path.join(ordner, "eis", `${n}.png`)), n).toBe(true);
    }
    expect(info.fuss.eis_saeule).toHaveLength(2);
    expect(info.fuss.eis_barrikade).toHaveLength(2);
    // Probe-Limit: hoechstens 5 Generationen fuer diese Arena
    const summe = namen.reduce((s, n) => s + (quellen[`${n}.png`].generationen ?? 0), 0);
    expect(summe).toBeLessThanOrEqual(5);
  });
});
