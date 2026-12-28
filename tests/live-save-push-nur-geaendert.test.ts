/**
 * `push-live-save.sh` packt und pusht nur, wenn sich der Spielstand geändert hat. Dabei darf keine Änderung verloren gehen:
 * scheitert der Push, muss der nächste Lauf es erneut versuchen. Geprüft mit echtem git und einem Docker-Ersatz.
 */
import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

describe("Tagesfassungen", () => {
  // Echte SQLite-Datei mit `saves`-Tabelle; `inhalt` unterscheidet die Fassungen.
  const datenbank = (inhalt: string) => {
    rmSync(join(ordner, "live.sqlite"), { force: true });
    execFileSync("python3", [
      "-I",
      "-c",
      "import sqlite3,sys\ndb=sqlite3.connect(sys.argv[1]);db.execute('create table saves(x)');db.execute('insert into saves values (?)',(sys.argv[2],));db.commit()",
      join(ordner, "live.sqlite"),
      inhalt,
    ]);
  };
  const tage = () => git(fern, "for-each-ref", "--format=%(refname)", "refs/save-tage").split("\n").filter(Boolean);
  const inhalt = (ref: string) => git(fern, "rev-parse", `${ref}:data/online-saves/hetzner-live.sqlite.gz`);
  const heute = () => execFileSync("date", ["+%F"], { encoding: "utf8", env: { ...process.env, TZ: "Europe/Berlin" } }).trim();
  // Eine vorhandene Fassung eines frueheren Tages vortaeuschen.
  const alteFassung = (tag: string) => git(fern, "update-ref", `refs/save-tage/${tag}`, "refs/heads/live-save");

  it("legt die erste Fassung des Tages ab und überschreibt sie am selben Tag nicht", () => {
    datenbank("morgens");
    lauf();
    expect(tage()).toEqual([`refs/save-tage/${heute()}`]);
    const erste = inhalt(tage()[0]!);
    datenbank("abends");
    rmSync(join(ordner, "stand-tage")); // auch ohne Merkdatei bleibt die vorhandene Fassung
    lauf();
    expect(inhalt(tage()[0]!)).toBe(erste);
    expect(inhalt("refs/heads/live-save")).not.toBe(erste);
  });

  it("behält die letzten 7 Tage und löscht nur Älteres, nie live-save", () => {
    spielstand("vorher");
    lauf();
    for (let t = 1; t <= 8; t++) alteFassung(`2000-01-0${t}`);
    datenbank("neu");
    lauf();
    expect(tage()).toEqual([...[3, 4, 5, 6, 7, 8].map((t) => `refs/save-tage/2000-01-0${t}`), `refs/save-tage/${heute()}`]);
    expect(fernCommit()).toBeTruthy();
  });

  it("ein beschädigter oder leerer Stand erzeugt keine Fassung und verdrängt keine gute", () => {
    spielstand("vorher");
    lauf();
    for (let t = 1; t <= 7; t++) alteFassung(`2000-01-0${t}`);
    spielstand("kaputt");
    lauf();
    expect(fernInhalt()).toBe("kaputt");
    expect(tage()).toHaveLength(7);
    expect(tage()).toContain("refs/save-tage/2000-01-01");
  });

  it("ohne Änderung seit der letzten Fassung entsteht an neuen Tagen keine weitere", () => {
    datenbank("ruhig");
    lauf();
    const [, baum] = readFileSync(join(ordner, "stand-tage"), "utf8").trim().split(" ");
    writeFileSync(join(ordner, "stand-tage"), `2000-01-01 ${baum}\n`);
    git(fern, "update-ref", "-d", `refs/save-tage/${heute()}`);
    lauf({ OLY_LIVE_SAVE_LEBENSZEICHEN_SEK: "0" });
    expect(tage()).toEqual([]);
  });
});
