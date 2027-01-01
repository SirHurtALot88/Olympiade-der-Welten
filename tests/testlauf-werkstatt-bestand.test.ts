import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { uebernehmeWerkstattBestand } from "@/lib/werkstatt/testlauf-bestand";

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), "werkstatt-"));

describe("Testläufe übernehmen die freigeschalteten Figuren", () => {
  it("Server-Paket enthält nur Freigeschaltetes, ohne Entwürfe und Originaltexte; der Lauf übernimmt es", () => {
    const server = temp();
    fs.mkdirSync(path.join(server, "werkstatt"));
    const figur = (id: string, extra = {}) => ({ werkstattId: id, playerId: `player-${id}`, name: id, werte: {}, beziehungen: [], bildUrl: null, am: "2026-12-30T00:00:00Z", von: "chris", ...extra });
    const schreibe = (name: string, x: unknown) => fs.writeFileSync(path.join(server, "werkstatt", name), JSON.stringify(x));
    schreibe("freigeschaltet.json", { version: 1, stand: 2, figuren: { a: figur("a"), weg: figur("weg", { zurueckgezogenAm: "2026-12-31T00:00:00Z" }) } });
    schreibe("eigene.json", { version: 1, figuren: { a: { name: "a", mappe: { originalText: "privat", optik: { wesen: "x" } } }, entwurf: { name: "entwurf" } } });
    const paket = execFileSync("node", ["deploy/hetzner/werkstatt-paket.js"], { env: { ...process.env, OLY_APP_SQLITE_PATH: path.join(server, "a.sqlite") }, encoding: "utf8" });
    expect(paket).not.toContain("privat");
    expect(paket).not.toContain("entwurf");

    const datei = path.join(server, "paket.json");
    fs.writeFileSync(datei, paket);
    const lauf = temp();
    const env = { OLY_APP_SQLITE_PATH: path.join(lauf, "w.sqlite"), OLY_WERKSTATT_BESTAND: datei };
    const alt = process.env.OLY_APP_SQLITE_PATH;
    process.env.OLY_APP_SQLITE_PATH = env.OLY_APP_SQLITE_PATH;
    try {
      const ergebnis = uebernehmeWerkstattBestand(env);
      expect(ergebnis).toMatchObject({ ok: true });
      expect(ergebnis.zeile).toContain("1 freigeschaltete Figuren");
      expect(ergebnis.zeile).toContain("2026-12-30");
    } finally {
      if (alt === undefined) delete process.env.OLY_APP_SQLITE_PATH;
      else process.env.OLY_APP_SQLITE_PATH = alt;
    }
  });

  it("warnt, wenn die Übernahme nicht klappt", () => {
    const ergebnis = uebernehmeWerkstattBestand({ OLY_APP_SQLITE_PATH: path.join(temp(), "w.sqlite"), OLY_WERKSTATT_BESTAND: "/gibt/es/nicht.json" });
    expect(ergebnis.ok).toBe(false);
    expect(ergebnis.zeile).toContain("NICHT übernommen");
  });
});
