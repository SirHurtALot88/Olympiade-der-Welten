import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

/**
 * Sicherungen aufraeumen (#26), Dependabot (#28), 05.12. (Der ntfy-Wächter aus #22 ist verworfen, Chris 05.12.)
 * Die Skripte laufen nur auf dem Server; hier: Bash-Syntax, Pflichtteile, Probelauf in Temp-Ordnern.
 */
const ROOT = process.cwd();
const lies = (p: string) => readFileSync(join(ROOT, p), "utf8");
const SICHERUNG = lies("deploy/hetzner/sicherungen-aufraeumen.sh");
const tmp = mkdtempSync(join(tmpdir(), "oly-betrieb-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe("Bash-Syntax", () => {
  for (const datei of ["sicherungen-aufraeumen.sh", "install-live-save-cron.sh"]) {
    it(`${datei} besteht bash -n`, () => {
      execFileSync("bash", ["-n", join(ROOT, "deploy/hetzner", datei)]);
    });
  }
});

describe("sicherungen-aufraeumen.sh", () => {
  it("behaelt die neuesten 10 plus die neueste je Monat; Bericht loescht nichts", () => {
    const dir = join(tmp, "sicherungen");
    mkdirSync(dir);
    // 20 Dateien: 5 aus Januar, 5 aus Februar, 10 aus Maerz, plus eine Fremddatei.
    const tage: string[] = [];
    for (let i = 1; i <= 5; i++) tage.push(`2025-01-${10 + i}`);
    for (let i = 1; i <= 5; i++) tage.push(`2025-02-${10 + i}`);
    for (let i = 1; i <= 10; i++) tage.push(`2025-03-${10 + i}`);
    tage.forEach((tag, i) => {
      const f = join(dir, `oly-app-vor-test-${i}.sqlite.gz`);
      writeFileSync(f, "x");
      const t = new Date(`${tag}T10:00:00Z`);
      utimesSync(f, t, t);
    });
    writeFileSync(join(dir, "notiz.txt"), "bleibt");
    const env = { PATH: process.env.PATH, OLY_SICHERUNG_DIR: dir };
    const bericht = spawnSync("bash", [join(ROOT, "deploy/hetzner/sicherungen-aufraeumen.sh")], { encoding: "utf8", env });
    expect(bericht.status).toBe(0);
    expect(readdirSync(dir)).toHaveLength(21);
    // Neueste 10 = alle aus Maerz, dazu die neueste aus Februar und Januar: 12 behalten, 8 weg.
    expect(bericht.stdout).toContain("Behalten: 12");
    const apply = spawnSync("bash", [join(ROOT, "deploy/hetzner/sicherungen-aufraeumen.sh"), "--apply"], { encoding: "utf8", env });
    expect(apply.status).toBe(0);
    const rest = readdirSync(dir);
    expect(rest).toHaveLength(13);
    expect(rest).toContain("notiz.txt");
    expect(rest).toContain("oly-app-vor-test-4.sqlite.gz");
    expect(rest).toContain("oly-app-vor-test-9.sqlite.gz");
  });
  it("kein Wächter-Cron mehr, alte Zeile wird beim Einrichten entfernt", () => {
    const cron = lies("deploy/hetzner/install-live-save-cron.sh");
    expect(cron).not.toContain("WAECHTER_CRON");
    expect(cron).toContain("-e 'waechter.sh'");
    expect(existsSync(join(ROOT, "deploy/hetzner/waechter.sh"))).toBe(false);
  });
  it("loest den Symlink aufs Volume auf", () => {
    expect(SICHERUNG).toContain("readlink -f");
    expect(SICHERUNG).toContain("--apply");
  });
});

describe("Dependabot", () => {
  const yml = lies(".github/dependabot.yml");
  it("npm woechentlich, Actions monatlich, kein Major", () => {
    expect(yml).toContain('package-ecosystem: "npm"');
    expect(yml).toContain('package-ecosystem: "github-actions"');
    expect(yml).toContain('interval: "weekly"');
    expect(yml).toContain('interval: "monthly"');
    expect(yml).toContain("version-update:semver-major");
    expect(yml).toContain("security-updates");
  });
});
