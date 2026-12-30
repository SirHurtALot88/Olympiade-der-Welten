/**
 * Waechter (29.12., Paket 32): `deploy/hetzner/auto-deploy.sh` muss als Image-Commit immer einen Commit von `main`
 * selbst liefern. Images gibt es nur fuer main-Staende (`oly-image.yml`/`lec-image.yml`, Tag `sha-<commit>`). Nach dem
 * Merge-Commit von PR 3691 lieferte `git log -1 -- <pfade>` den Branch-Commit, und der Server spielte nichts mehr ein.
 *
 * Der Test fuehrt die ECHTEN Zuweisungszeilen aus dem Skript in einem Wegwerf-Repo im Temp-Verzeichnis aus.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { beforeEach, describe, expect, it } from "vitest";

const SKRIPT = readFileSync(path.resolve(__dirname, "..", "deploy/hetzner/auto-deploy.sh"), "utf8");

let repo = "";

function git(...args: string[]): string {
  return execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", ...args], {
    cwd: repo,
    encoding: "utf8",
  }).trim();
}

function commit(datei: string, inhalt: string): void {
  mkdirSync(path.dirname(path.join(repo, datei)), { recursive: true });
  writeFileSync(path.join(repo, datei), inhalt);
  git("add", "-A");
  git("commit", "-qm", `${datei}: ${inhalt}`);
}

function soll(name: "OLY_SOLL" | "LEC_SOLL"): string {
  const zeile = SKRIPT.split("\n").find((z) => z.startsWith(`${name}="$(`));
  if (!zeile) throw new Error(`${name}-Zeile fehlt in auto-deploy.sh`);
  return execFileSync("bash", ["-c", `REMOTE=main; ${zeile}; printf %s "$${name}"`], { cwd: repo, encoding: "utf8" });
}

/** PR-Branch mit zwei Commits; main bewegt sich nicht, ein Merge-Commit hat also denselben Baum wie der Branch. */
function branchMit(datei: string): void {
  git("checkout", "-qb", "pr");
  commit(datei, "eins");
  commit(datei, "zwei");
  git("checkout", "-q", "main");
}

describe("auto-deploy.sh: Image-Commit nach Merge", () => {
  beforeEach(() => {
    repo = mkdtempSync(path.join(os.tmpdir(), "oly-deploy-"));
    git("init", "-q", "-b", "main");
    commit("apps/LEC/start.txt", "lec");
    commit("app/start.txt", "oly");
  });

  it("Merge-Commit: liefert den Merge auf main, nicht den Branch-Commit", () => {
    branchMit("app/neu.txt");
    git("merge", "-q", "--no-ff", "-m", "Merge", "pr");
    expect(soll("OLY_SOLL")).toBe(git("rev-parse", "main"));
  });

  it("Squash: liefert den Squash-Commit", () => {
    branchMit("app/neu.txt");
    git("merge", "-q", "--squash", "pr");
    git("commit", "-qm", "Squash");
    expect(soll("OLY_SOLL")).toBe(git("rev-parse", "main"));
  });

  it("LEC per Merge-Commit: LEC_SOLL ist der Merge, OLY_SOLL bleibt beim letzten Oly-Stand", () => {
    const olyStand = git("rev-parse", "main");
    branchMit("apps/LEC/neu.txt");
    git("merge", "-q", "--no-ff", "-m", "Merge LEC", "pr");
    expect(soll("LEC_SOLL")).toBe(git("rev-parse", "main"));
    expect(soll("OLY_SOLL")).toBe(olyStand);
  });
});
