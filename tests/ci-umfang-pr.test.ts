/**
 * Waechter fuer die PR-Effizienz der CI (Auftrag Chris 05.12.): was auf einem Pull Request NICHT mehr
 * laeuft, muss bewusst, begrenzt und auf main/Dispatch wieder voll da sein.
 *
 *  - scripts/ci-umfang.sh entscheidet, ob volle Suite, Chromium-Arena und Docker-Probe laufen.
 *  - scripts/ci-pr-testauswahl.ts waehlt auf PRs betroffene Tests + Waechterliste.
 *  - ci.yml haengt jeden dieser Schalter an die Weiche und laesst main nie eine Auswahl fahren.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterAll, describe, expect, it } from "vitest";

const WURZEL = process.cwd();
const ci = readFileSync(join(WURZEL, ".github/workflows/ci.yml"), "utf8");
const aufraeumen: string[] = [];
afterAll(() => aufraeumen.forEach((ordner) => rmSync(ordner, { recursive: true, force: true })));

function git(ordner: string, ...args: string[]): string {
  return execFileSync("git", ["-c", "user.email=ci@test", "-c", "user.name=ci", ...args], { cwd: ordner, encoding: "utf8" });
}

/** Ein Wegwerf-Repo: ein Basis-Commit, dann eine Aenderung an `datei`; liefert die Ausgabe von ci-umfang.sh. */
function umfang(datei: string | null, ereignis = "pull_request", label = "false", entwurf = "false"): Record<string, string> {
  const ordner = mkdtempSync(join(tmpdir(), "ci-umfang-"));
  aufraeumen.push(ordner);
  git(ordner, "init", "-q");
  writeFileSync(join(ordner, "README.md"), "x\n");
  git(ordner, "add", "-A");
  git(ordner, "commit", "-q", "-m", "basis");
  const basis = git(ordner, "rev-parse", "HEAD").trim();
  if (datei) {
    mkdirSync(dirname(join(ordner, datei)), { recursive: true });
    writeFileSync(join(ordner, datei), "y\n");
    git(ordner, "add", "-A");
    git(ordner, "commit", "-q", "-m", "aenderung");
  }
  const ausgabe = execFileSync("bash", [join(WURZEL, "scripts/ci-umfang.sh"), ereignis, basis, label], {
    cwd: ordner,
    encoding: "utf8",
    env: { ...process.env, ENTWURF: entwurf },
  });
  return Object.fromEntries(ausgabe.trim().split("\n").map((zeile) => zeile.split("=")));
}

describe("scripts/ci-umfang.sh", () => {
  it("push und workflow_dispatch pruefen immer ALLES (main wird nie schwaecher)", () => {
    for (const ereignis of ["push", "workflow_dispatch"]) {
      expect(umfang("docs/x.md", ereignis)).toEqual({ volle_suite: "true", arena_laufen: "true", seiten_laufen: "true" });
    }
  });

  it("PR nur mit Doku/UI: Auswahl statt Volle, keine Arena, kein Docker", () => {
    expect(umfang("docs/design/x.md")).toEqual({ volle_suite: "false", arena_laufen: "false", seiten_laufen: "false" });
    expect(umfang("app/foundation/finances/X.tsx")).toEqual({ volle_suite: "false", arena_laufen: "false", seiten_laufen: "true" });
  });

  it("PR an Arena/Wertung/Spielablauf: Chromium-Arena und Smokes laufen, Suite bleibt Auswahl", () => {
    for (const datei of ["public/mockups/battle-mode.engine.js", "lib/resolve/wertungs-skalen.ts", "lib/battle/x.ts", "lib/season/x.ts", "app/foundation/discipline-stage/x.tsx"]) {
      const ergebnis = umfang(datei);
      expect({ ...ergebnis, seiten_laufen: undefined }, datei).toEqual({ volle_suite: "false", arena_laufen: "true", seiten_laufen: undefined });
    }
  });

  it("PR an Paketen, Testgeruest, CI oder Dockerfile erzwingt die volle Suite", () => {
    for (const datei of ["package.json", "package-lock.json", "vitest.config.ts", "tsconfig.json", ".github/workflows/ci.yml", "tests/setup/x.ts", "tests/helpers/x.ts", "scripts/ci-umfang.sh", "Dockerfile"]) {
      const ergebnis = umfang(datei);
      expect(ergebnis.volle_suite, datei).toBe("true");
      expect(ergebnis.arena_laufen, datei).toBe("true");
    }
  });

  it("Seiten-Waechter (O29): nur bei Oberflaeche, Waechter oder Infrastruktur, nie bei reiner Doku oder Wertungslogik", () => {
    for (const datei of ["app/foundation/finances/X.tsx", "components/x.tsx", "lib/foundation/x.ts", "public/mockups/x.html", "scripts/seiten-waechter.mjs", "scripts/seiten-waechter-altlasten.json", "package.json"]) {
      expect(umfang(datei).seiten_laufen, datei).toBe("true");
    }
    for (const datei of ["docs/design/x.md", "lib/resolve/x.ts", "tests/x.test.ts"]) {
      expect(umfang(datei).seiten_laufen, datei).toBe("false");
    }
  });

  it("Label volle-ci erzwingt alles", () => {
    expect(umfang("docs/x.md", "pull_request", "true")).toEqual({ volle_suite: "true", arena_laufen: "true", seiten_laufen: "true" });
  });

  it("Entwurf: statt der vollen Stufe nur die schnelle, mit Merkzeichen; Label und main bleiben voll", () => {
    expect(umfang(".github/workflows/ci.yml", "pull_request", "false", "true")).toEqual({
      volle_suite: "false",
      arena_laufen: "false",
      seiten_laufen: "false",
      entwurf_gekuerzt: "true",
    });
    const alles = { volle_suite: "true", arena_laufen: "true", seiten_laufen: "true" };
    expect(umfang("package.json", "pull_request", "true", "true")).toEqual(alles);
    expect(umfang("package.json", "push", "false", "true")).toEqual(alles);
    // Was ohnehin schnell geprueft wird, ist nicht gekuerzt und meldet `test-and-smoke` wie bisher.
    expect(umfang("docs/x.md", "pull_request", "false", "true")).not.toHaveProperty("entwurf_gekuerzt");
  });

  it("unbekannte Basis (leer) heisst im Zweifel alles", () => {
    const ausgabe = execFileSync("bash", [join(WURZEL, "scripts/ci-umfang.sh"), "pull_request", "", "false"], { cwd: WURZEL, encoding: "utf8" });
    expect(ausgabe).toBe("volle_suite=true\narena_laufen=true\nseiten_laufen=true\n");
  });
});

describe("scripts/ci-pr-testauswahl.ts", () => {
  it("ohne Basis liefert sie die volle Liste (ohne Persistenz- und Chromium-Dateien, die anderswo laufen)", () => {
    const liste = execFileSync("npx", ["tsx", "scripts/ci-pr-testauswahl.ts"], { cwd: WURZEL, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 })
      .split("\n")
      .filter(Boolean);
    expect(liste.length).toBeGreaterThan(300);
    // Persistenz-Suiten laufen im eigenen Job, schwere/Chromium-Dateien im Arena-Job.
    expect(liste).not.toContain("tests/arena-vorlauf-service.test.ts");
    expect(liste).not.toContain("tests/hud-system-basketball.test.ts");
    expect(liste).toContain("tests/quelltext-waechter-im-tor.test.ts");
  }, 120_000);

  it("auch bei leerem Diff laufen die Waechter (Dateisystem-Leser, Namensmuster)", () => {
    const liste = execFileSync("npx", ["tsx", "scripts/ci-pr-testauswahl.ts", "HEAD"], { cwd: WURZEL, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 })
      .split("\n")
      .filter(Boolean);
    expect(liste).toContain("tests/quelltext-waechter-im-tor.test.ts");
    expect(liste).toContain("tests/ci-umfang-pr.test.ts");
    expect(liste).toContain("tests/kartenschmiede.test.ts");
  }, 180_000);
});

describe("ci.yml haelt die Schalter ein", () => {
  it("jeder Job, der Node-Skripte fährt, installiert die Abhängigkeiten (Fund im ersten PR-Lauf: tsx not found)", () => {
    for (const name of ["pflicht-tests", "build", "browser-smokes", "full-test-suite", "arena-chromium-tests", "persistenz-suiten", "pps-referenz-frische", "seiten-waechter"]) {
      const anfang = ci.indexOf(`\n  ${name}:\n`);
      expect(anfang, name).toBeGreaterThan(-1);
      const naechster = ci.slice(anfang + 1).search(/\n  [a-z-]+:\n/);
      const job = ci.slice(anfang, naechster > 0 ? anfang + 1 + naechster : undefined);
      expect(job, name).toContain("uses: ./.github/actions/npm-install");
    }
  });

  it("die Weiche liefert die drei Umfang-Ausgaben", () => {
    for (const name of ["volle_suite", "arena_laufen", "seiten_laufen"]) {
      expect(ci).toContain(`${name}: \${{ steps.umfang.outputs.${name} }}`);
    }
  });

  it("Chromium-Arena, Browser-Smokes und Seiten-Waechter haengen an ihrem Schalter", () => {
    const job = (name: string) => {
      const anfang = ci.indexOf(`\n  ${name}:\n`);
      expect(anfang, `Job ${name}`).toBeGreaterThan(-1);
      const naechster = ci.slice(anfang + 1).search(/\n  [a-z-]+:\n/);
      return ci.slice(anfang, naechster > 0 ? anfang + 1 + naechster : undefined);
    };
    expect(job("arena-chromium-tests")).toContain("needs.weiche.outputs.arena_laufen == 'true'");
    expect(job("browser-smokes")).toContain("needs.weiche.outputs.arena_laufen == 'true'");
    const seiten = job("seiten-waechter");
    expect(seiten).toContain("needs: weiche");
    expect(seiten).toContain("needs.weiche.outputs.nur_kartenschmiede != 'true'");
    expect(seiten).toContain("needs.weiche.outputs.seiten_laufen == 'true'");
    expect(seiten).toContain("--altlasten scripts/seiten-waechter-altlasten.json");
  });

  it("die volle Suite laeuft auf main/Dispatch unveraendert in vier Shards, die Auswahl nur ohne volle_suite", () => {
    const suite = ci.slice(ci.indexOf("\n  full-test-suite:\n"), ci.indexOf("\n  # ARENA-CHROMIUM-TESTS"));
    expect(suite).toContain("'[1,2,3]'");
    expect(suite).toContain("--shard=${{ matrix.shard }}/3");
    expect(suite).toMatch(/Volle Suite[^\n]*\n\s+if: \$\{\{ needs\.weiche\.outputs\.volle_suite == 'true' \}\}/);
    expect(suite).toMatch(/PR-Auswahl[^\n]*\n\s+if: \$\{\{ needs\.weiche\.outputs\.volle_suite != 'true' \}\}/);
  });

  it("die Persistenz-Suiten laufen auf main/Dispatch/volle_suite voll in vier Shards, auf PRs nur als Auswahl in zwei", () => {
    const anfang = ci.indexOf("\n  persistenz-suiten:\n");
    const job = ci.slice(anfang, ci.indexOf("\n  pps-referenz-frische:\n"));
    expect(job).toContain("'[1,2,3,4]' || '[1,2]'");
    expect(job.slice(0, job.indexOf("\n    steps:"))).not.toContain("arena_laufen");
    expect(job).toMatch(/alle[^\n]*\n\s+if: \$\{\{ needs\.weiche\.outputs\.volle_suite == 'true' \}\}\n\s+run: npm run ci:persistenz-suiten -- --ohne-anderswo --shard=\$\{\{ matrix\.shard \}\}\/4\n/);
    expect(job).toMatch(/PR-Auswahl[^\n]*\n\s+if: \$\{\{ needs\.weiche\.outputs\.volle_suite != 'true' \}\}/);
    expect(job).toContain("ci-pr-testauswahl.ts \"$BASIS\" --persistenz");
    expect(job).toContain("--shard=${{ matrix.shard }}/2 --auswahl=");
  });

  it("die Persistenz-Auswahl nennt nur Persistenz-Dateien, nimmt Waechter immer mit und die Volle bleibt ohne Schalter", () => {
    const liste = execFileSync("npx", ["tsx", "scripts/ci-pr-testauswahl.ts", "HEAD", "--persistenz"], { cwd: WURZEL, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 })
      .split("\n")
      .filter(Boolean);
    expect(liste.length).toBeGreaterThan(10);
    for (const datei of liste) {
      const inhalt = readFileSync(join(WURZEL, datei), "utf8");
      // Signaturen zerlegt geschrieben, sonst zaehlte diese Datei selbst als Persistenz-Suite und fiele aus der Auswahl.
      const signaturen = ["lib/persis" + "tence/", "createPersis" + "tenceService", "OLY_APP_" + "SQLITE_PATH"];
      expect(signaturen.some((s) => inhalt.includes(s)), datei).toBe(true);
    }
    // Ohne Basis (unbekannter Stand): im Zweifel alle Persistenz-Dateien, auch die schweren.
    const alle = execFileSync("npx", ["tsx", "scripts/ci-pr-testauswahl.ts", "--persistenz"], { cwd: WURZEL, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 })
      .split("\n")
      .filter(Boolean);
    expect(alle).toContain("tests/arena-vorlauf-service.test.ts");
    expect(alle.length).toBeGreaterThan(liste.length);
  }, 180_000);
});

describe("ci.yml spart Wartezeit (19.12., Auftrag Chris: CI-Wartezeit verkuerzen)", () => {
  const jobs = [...ci.matchAll(/\n  ([a-z-]+):\n    (?:needs|if|runs-on):/g)].map((treffer) => treffer[1]);
  const job = (name: string) => {
    const anfang = ci.indexOf(`\n  ${name}:\n`);
    expect(anfang, `Job ${name}`).toBeGreaterThan(-1);
    const naechster = ci.slice(anfang + 1).search(/\n  [a-z-]+:\n/);
    return ci.slice(anfang, naechster > 0 ? anfang + 1 + naechster : undefined);
  };

  it("ein geschlossener PR fuehrt keinen Job aus, verdraengt aber ueber die Concurrency-Gruppe seine alten Laeufe", () => {
    expect(ci).toMatch(/types: \[opened, synchronize, reopened, labeled, ready_for_review, closed\]/);
    expect(ci).toContain("cancel-in-progress: ${{ github.ref != 'refs/heads/main'");
    expect(jobs.length).toBeGreaterThan(10);
    for (const name of jobs) {
      expect(job(name), name).toContain("github.event.action != 'closed'");
    }
  });

  it("der schlanke Checkout laesst nur Abnahme-Bilder unter docs/design weg", () => {
    for (const name of ["weiche", "oly-lint", "pflicht-tests", "build", "seiten-waechter", "browser-smokes", "full-test-suite", "arena-chromium-tests", "persistenz-suiten", "pps-referenz-frische", "lockfile-libc-waechter"]) {
      const text = job(name);
      expect(text, name).toContain("filter: blob:none");
      expect(text, name).toContain("sparse-checkout-cone-mode: false");
      const muster = text.split("sparse-checkout: |")[1]?.split("\n").map((z) => z.trim()).filter((z) => z.startsWith("/") || z.startsWith("!"));
      expect(muster?.[0], name).toBe("/*");
      for (const ausschluss of muster!.slice(1)) {
        expect(ausschluss, name).toMatch(/^!\/docs\/design\/\*\*\/\*\.(png|jpg|jpeg|webp|gif|mp4)$/);
      }
    }
  });

  it("die rein informativen bzw. Lockfile-Jobs laufen auf PRs nur bei Bedarf, auf main immer", () => {
    expect(job("pps-referenz-frische")).toContain("needs.weiche.outputs.arena_laufen == 'true'");
    expect(job("lockfile-libc-waechter")).toContain("needs.weiche.outputs.volle_suite == 'true'");
    expect(umfang("package-lock.json").volle_suite).toBe("true");
    expect(umfang(null, "push").arena_laufen).toBe("true");
  });
});
