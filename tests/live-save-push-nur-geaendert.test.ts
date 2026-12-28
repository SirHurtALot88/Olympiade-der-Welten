/**
 * `push-live-save.sh` packt und pusht nur, wenn sich der Spielstand geändert hat. Dabei darf keine Änderung verloren gehen:
 * scheitert der Push, muss der nächste Lauf es erneut versuchen. Geprüft mit echtem git und einem Docker-Ersatz.
 */
import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

let ordner: string;
let repo: string;
let fern: string;

const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const spielstand = (inhalt: string) => writeFileSync(join(ordner, "live.sqlite"), inhalt);
const haken = () => join(fern, "hooks", "pre-receive");

function lauf(extra: Record<string, string> = {}) {
  return execFileSync("bash", [join(repo, "deploy/hetzner/push-live-save.sh")], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      PATH: `${join(ordner, "bin")}:${process.env.PATH}`,
      FAKE_DB: join(ordner, "live.sqlite"),
      OLY_LIVE_SAVE_TMP: ordner,
      OLY_LIVE_SAVE_STAND_DATEI: join(ordner, "stand"),
      GIT_AUTHOR_NAME: "t",
      GIT_AUTHOR_EMAIL: "t@t",
      GIT_COMMITTER_NAME: "t",
      GIT_COMMITTER_EMAIL: "t@t",
      ...extra,
    },
  });
}

const fernCommit = () => git(fern, "rev-parse", "refs/heads/live-save");
const fernInhalt = () =>
  gunzipSync(execFileSync("git", ["show", "live-save:data/online-saves/hetzner-live.sqlite.gz"], { cwd: fern })).toString();

beforeEach(() => {
  ordner = mkdtempSync(join(tmpdir(), "live-save-"));
  repo = join(ordner, "repo");
  fern = join(ordner, "fern.git");
  mkdirSync(join(repo, "deploy/hetzner"), { recursive: true });
  mkdirSync(join(ordner, "bin"));
  copyFileSync(join(process.cwd(), "deploy/hetzner/push-live-save.sh"), join(repo, "deploy/hetzner/push-live-save.sh"));
  git(ordner, "init", "-q", "--bare", fern);
  git(ordner, "init", "-q", repo);
  git(repo, "remote", "add", "origin", fern);
  // `docker compose ... exec` (Checkpoint) tut nichts, `... cp QUELLE ZIEL` kopiert die Test-Datei.
  writeFileSync(join(ordner, "bin/docker"), '#!/usr/bin/env bash\nif [ "$4" = "cp" ]; then cp "$FAKE_DB" "${@: -1}"; fi\n');
  chmodSync(join(ordner, "bin/docker"), 0o755);
});

afterEach(() => rmSync(ordner, { recursive: true, force: true }));

describe("Live-Save-Push nur bei Änderung", () => {
  it("unverändert: kein zweiter Push; geändert: neuer Push mit neuem Inhalt", () => {
    spielstand("tag 1");
    lauf();
    const erster = fernCommit();
    expect(lauf()).toContain("nichts zu tun");
    expect(fernCommit()).toBe(erster);
    spielstand("tag 2");
    lauf();
    expect(fernInhalt()).toBe("tag 2");
  });

  it("ein gescheiterter Push wird beim nächsten Lauf nachgeholt", () => {
    spielstand("tag 1");
    lauf();
    spielstand("tag 2");
    writeFileSync(haken(), "#!/bin/sh\nexit 1\n");
    chmodSync(haken(), 0o755);
    expect(() => lauf()).toThrow();
    expect(fernInhalt()).toBe("tag 1");
    rmSync(haken());
    lauf();
    expect(fernInhalt()).toBe("tag 2");
  });

  it("ohne Änderung kommt nach Ablauf der Frist ein Lebenszeichen, ohne neu zu packen", () => {
    spielstand("tag 1");
    lauf();
    const ausgabe = lauf({ OLY_LIVE_SAVE_LEBENSZEICHEN_SEK: "0" });
    expect(ausgabe).toContain("nur Lebenszeichen");
    expect(fernInhalt()).toBe("tag 1");
  });
});
