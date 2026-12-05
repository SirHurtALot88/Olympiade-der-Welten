/**
 * Waechter fuer den Engine-Schnitt vom 05.12. (arena-engine/CLAUDE.md): die Abschnitte unter
 * `arena-engine/` ergeben aneinandergehaengt Byte fuer Byte `public/mockups/battle-mode.engine.js`.
 *
 * Wird rot, wenn jemand die Gesamtdatei direkt bearbeitet (oder nur ein Modul, ohne neu
 * zusammenzusetzen). Abhilfe steht in der Fehlermeldung: Modul geaendert ->
 * `node scripts/engine-zusammensetzen.mjs`, Gesamtdatei geaendert -> `node scripts/engine-zerlegen.mjs`.
 */
import { execFileSync } from "node:child_process";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  ladeManifest,
  leseModule,
  pruefeRundweg,
  setzeZusammen,
  zaehleZeilen,
  zerlege,
} from "../scripts/lib/engine-module.mjs";

const WURZEL = path.resolve(__dirname, "..");
const MAX_ZEILEN_JE_MODUL = 8000;

describe("Arena-Engine: Module == Gesamtdatei", () => {
  it("engine-zusammensetzen.mjs --pruefen ist gruen (bytegleich, Rundweg sauber)", () => {
    let ausgabe = "";
    try {
      ausgabe = execFileSync(process.execPath, ["scripts/engine-zusammensetzen.mjs", "--pruefen"], {
        cwd: WURZEL,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (fehler) {
      const f = fehler as { stdout?: string; stderr?: string };
      throw new Error(`engine-zusammensetzen.mjs --pruefen scheitert:\n${f.stderr ?? ""}${f.stdout ?? ""}`);
    }
    expect(ausgabe).toContain("ok:");
  });

  it(`kein Modul ueber ${MAX_ZEILEN_JE_MODUL} Zeilen (sonst im Manifest einen neuen Abschnitt anlegen)`, () => {
    const zuGross = leseModule(ladeManifest())
      .map((m) => ({ datei: m.datei, zeilen: zaehleZeilen(m.inhalt) }))
      .filter((m) => m.zeilen > MAX_ZEILEN_JE_MODUL);
    expect(zuGross).toEqual([]);
  });
});

describe("Zerlegen ueber Anker (ohne Marken in der Gesamtdatei)", () => {
  const manifest = {
    ziel: "x.js",
    module: [
      { datei: "a.js", anker: null },
      { datei: "b.js", anker: "  // Kopfkommentar gehoert zu beta", davor: 1 },
      { datei: "c.js", anker: "  const GAMMA=", davor: 0 },
    ],
  };
  const text = [
    "(async () => {",
    "  const ALPHA=1;",
    "",
    "  // ===== BETA =====",
    "  // Kopfkommentar gehoert zu beta",
    "  function beta(){ return ALPHA; }",
    "",
    "  const GAMMA=2;",
    "})();",
    "",
  ].join("\n");

  it("Anker plus davor: das Modul beginnt davor-Zeilen ueber der Ankerzeile", () => {
    const teile = zerlege(Buffer.from(text), manifest);
    expect(teile.map((t) => t.inhalt.toString())).toEqual([
      "(async () => {\n  const ALPHA=1;\n\n",
      "  // ===== BETA =====\n  // Kopfkommentar gehoert zu beta\n  function beta(){ return ALPHA; }\n\n",
      "  const GAMMA=2;\n})();\n",
    ]);
    expect(setzeZusammen(teile).toString()).toBe(text);
  });

  it("eine Einfuegung in einem Abschnitt laesst die anderen unberuehrt", () => {
    const bearbeitet = text.replace("  function beta(){", "  const NEU=3;\n  function beta(){");
    const vorher = zerlege(Buffer.from(text), manifest);
    const nachher = zerlege(Buffer.from(bearbeitet), manifest);
    expect(nachher[0].inhalt.equals(vorher[0].inhalt)).toBe(true);
    expect(nachher[1].inhalt.toString()).toContain("  const NEU=3;\n  function beta(){");
    expect(nachher[2].inhalt.equals(vorher[2].inhalt)).toBe(true);
  });

  it("doppelter oder fehlender Anker bricht mit Meldung ab", () => {
    expect(() => zerlege(Buffer.from(text + "  const GAMMA=9;\n"), manifest)).toThrow(/2x am Zeilenanfang/);
    expect(() => zerlege(Buffer.from(text.replace("Kopfkommentar gehoert", "Kopf gehoert")), manifest)).toThrow(/0x am Zeilenanfang/);
  });

  it("Rundweg meldet eine Kopfzeile, die ins vorige Modul gerutscht ist", () => {
    const teile = zerlege(Buffer.from(text), manifest);
    const verschoben = [
      { datei: "a.js", inhalt: Buffer.concat([teile[0].inhalt, Buffer.from("  // ===== BETA =====\n")]) },
      { datei: "b.js", inhalt: Buffer.from(teile[1].inhalt.toString().replace("  // ===== BETA =====\n", "")) },
      { datei: "c.js", inhalt: teile[2].inhalt },
    ];
    expect(pruefeRundweg(verschoben, manifest).length).toBeGreaterThan(0);
    expect(pruefeRundweg(teile, manifest)).toEqual([]);
  });
});
