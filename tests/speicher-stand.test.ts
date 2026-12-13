import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { bewerteSpeicher, speicherStandFuer, SPEICHER_KNAPP_GB, SPEICHER_KNAPP_PROZENT } from "@/lib/persistence/speicher-stand";

/**
 * Speicher-Alarm (13.12.): /api/health meldet den freien Platz am Spielstand, der Live-Save-Waechter wertet ihn aus,
 * docker-aufraeumen.sh prueft auch das Volume (dort liegen seit 16.11. Docker und der Spielstand).
 */
const GB = 1024 ** 3;
const ROOT = process.cwd();
const lies = (p: string) => readFileSync(join(ROOT, p), "utf8");
const tmp = mkdtempSync(join(tmpdir(), "oly-speicher-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe("bewerteSpeicher", () => {
  it("viel frei ist nicht knapp", () => {
    const s = bewerteSpeicher(50 * GB, 100 * GB);
    expect(s).toMatchObject({ ok: true, freiGb: 50, gesamtGb: 100, freiProzent: 50, knapp: false });
  });
  it("unter der Prozentschranke ist knapp", () => {
    expect(bewerteSpeicher(((SPEICHER_KNAPP_PROZENT - 1) / 100) * 1000 * GB, 1000 * GB).knapp).toBe(true);
  });
  it("unter der GB-Schranke ist knapp, auch wenn die Prozente reichen", () => {
    expect(bewerteSpeicher((SPEICHER_KNAPP_GB - 0.5) * GB, 10 * GB).knapp).toBe(true);
  });
  it("leeres Laufwerk ohne Groesse gilt als knapp", () => {
    expect(bewerteSpeicher(0, 0).knapp).toBe(true);
  });
});

describe("speicherStandFuer", () => {
  it("misst den Ordner einer (noch nicht vorhandenen) Datei", () => {
    const s = speicherStandFuer(join(tmp, "gibt-es-nicht", "oly-app.sqlite"));
    expect(s.ok).toBe(true);
    if (s.ok) {
      expect(s.gesamtGb).toBeGreaterThan(0);
      expect(s.freiProzent).toBeGreaterThanOrEqual(0);
      expect(s.freiProzent).toBeLessThanOrEqual(100);
    }
  });
});

describe("Verdrahtung", () => {
  it("/api/health liefert das Feld speicher, ohne ok bei Knappheit umzuwerfen", () => {
    const route = lies("app/api/health/route.ts");
    expect(route).toContain("speicher: speicherStandFuer(getDatabasePath())");
  });
  it("Live-Save-Waechter hat den Speicher-Job und schlaegt bei knapp rot an", () => {
    const wf = lies(".github/workflows/live-save-waechter.yml");
    expect(wf).toContain("speicher-pruefen:");
    expect(wf).toContain('sp.get("knapp")');
    expect(wf).toContain("olympiade.duckdns.org/api/health");
  });
  it("docker-aufraeumen.sh prueft auch das Volume und besteht bash -n", () => {
    execFileSync("bash", ["-n", join(ROOT, "deploy/hetzner/docker-aufraeumen.sh")]);
    const skript = lies("deploy/hetzner/docker-aufraeumen.sh");
    expect(skript).toContain('df --output=pcent "$VOLUME"');
  });
});
