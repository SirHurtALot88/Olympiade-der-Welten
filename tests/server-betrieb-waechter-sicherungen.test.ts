import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

/**
 * Server-Alarm (Backlog #22), Sicherungen aufraeumen (#26), Dependabot (#28), 05.12.
 * Die Skripte laufen nur auf dem Server; hier: Bash-Syntax, Pflichtteile, Probelauf in Temp-Ordnern.
 */
const ROOT = process.cwd();
const lies = (p: string) => readFileSync(join(ROOT, p), "utf8");
const WAECHTER = lies("deploy/hetzner/waechter.sh");
const SICHERUNG = lies("deploy/hetzner/sicherungen-aufraeumen.sh");
const tmp = mkdtempSync(join(tmpdir(), "oly-betrieb-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe("Bash-Syntax", () => {
  for (const datei of ["waechter.sh", "waechter-einrichten.sh", "sicherungen-aufraeumen.sh", "install-live-save-cron.sh"]) {
    it(`${datei} besteht bash -n`, () => {
      execFileSync("bash", ["-n", join(ROOT, "deploy/hetzner", datei)]);
    });
  }
});

describe("waechter.sh: Pflichtteile", () => {
  it("prueft Deploy-Stand, Health, Spiegel und beide Platten", () => {
    expect(WAECHTER).toContain("HINTEN_TOLERANZ_MIN=45");
    expect(WAECHTER).toContain("https://olympiade.duckdns.org/api/health");
    expect(WAECHTER).toContain("live-save bug-reports");
    expect(WAECHTER).toContain("SPIEGEL_MAX_STUNDEN=24");
    expect(WAECHTER).toContain("/mnt/HC_Volume_106761772");
    expect(WAECHTER).toContain("PLATZ_MIN_FREI_PROZENT=10");
  });
  it("meldet per ntfy, Topic nur aus .env, Entprellung 6 h und Entwarnung", () => {
    expect(WAECHTER).toContain("https://ntfy.sh/$TOPIC");
    expect(WAECHTER).toContain("OLY_NTFY_TOPIC");
    expect(WAECHTER).toContain("ENTPRELL_SEK=$((6 * 3600))");
    expect(WAECHTER).toContain("ENTWARNUNG");
    expect(lies("deploy/hetzner/install-live-save-cron.sh")).toContain("2,17,32,47 * * * *");
  });
  it("Schwelle passt zu pruefe-spiegel-frische.ts", () => {
    expect(lies("scripts/pruefe-spiegel-frische.ts")).toContain("WARNSCHWELLE_STUNDEN = 24");
  });
});

describe("waechter.sh: Probelauf mit falschem curl", () => {
  const bin = join(tmp, "bin");
  const log = join(tmp, "curl.log");
  mkdirSync(bin);
  // Die Health-Abfrage (-w) liefert FAKE_CODE, ntfy-Aufrufe werden protokolliert.
  writeFileSync(
    join(bin, "curl"),
    `#!/usr/bin/env bash\nif [[ "$*" == *"%{http_code}"* ]]; then printf '%s' "$FAKE_CODE"; exit 0; fi\necho "$*" >> "${log}"\nexit 0\n`,
  );
  chmodSync(join(bin, "curl"), 0o755);
  const lauf = (code: string, state: string) =>
    spawnSync("bash", [join(ROOT, "deploy/hetzner/waechter.sh")], {
      encoding: "utf8",
      env: {
        PATH: `${bin}:${process.env.PATH}`,
        FAKE_CODE: code,
        OLY_NTFY_TOPIC: "testtopic",
        OLY_WAECHTER_STATE_DIR: state,
        OLY_WAECHTER_PLATTEN: tmp,
        OLY_WAECHTER_OHNE_GIT: "1",
      },
    });
  const gesendet = () => (existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").filter(Boolean) : []);

  it("Alarm einmal, Wiederholung entprellt, Entwarnung bei 200", () => {
    const state = join(tmp, "state");
    lauf("500", state);
    expect(gesendet()).toHaveLength(1);
    expect(gesendet()[0]).toContain("https://ntfy.sh/testtopic");
    expect(gesendet()[0]).toContain("ALARM");
    lauf("500", state);
    expect(gesendet()).toHaveLength(1);
    lauf("200", state);
    expect(gesendet()).toHaveLength(2);
    expect(gesendet()[1]).toContain("ENTWARNUNG");
    lauf("200", state);
    expect(gesendet()).toHaveLength(2);
  });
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
