/**
 * DIE STUFEN DER CI (22.12., Chris: kleine Änderungen in 5 Minuten geprüft, voller Lauf höchstens 15).
 *
 * Schnelle Stufe: PR ohne `volle-ci` und ohne Kern-Dateien. Volle Stufe: Label, Kern- oder Infrastruktur-Dateien. `main`:
 * alles, außer der Stand ist schon voll geprüft. `test-and-smoke` ist der Sammel-Check, den der GitHub-Regelsatz verlangt.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, describe, expect, it } from "vitest";

import { flowDateien } from "../scripts/ci-testgruppen";

const WURZEL = process.cwd();
const ci = readFileSync(join(process.cwd(), ".github/workflows/ci.yml"), "utf8");

const jobTeil = ci.slice(ci.indexOf("\njobs:\n"));
const jobs = new Map(
  [...jobTeil.matchAll(/^  ([a-z-]+):\n([\s\S]*?)(?=^  [a-z-]+:\n|(?![\s\S]))/gm)].map((m) => [m[1]!, m[2]!]),
);
const needs = (name: string) =>
  /^    needs: \[(.*)\]$/m.exec(jobs.get(name)!)?.[1]?.split(",").map((t) => t.trim()) ?? [];

describe("Sammel-Check test-and-smoke", () => {
  it("wartet auf jeden anderen Job (ein neuer Job ohne Eintrag waere fuer Auto-Merge unsichtbar)", () => {
    const andere = [...jobs.keys()].filter((name) => name !== "test-and-smoke");
    expect(needs("test-and-smoke").sort()).toEqual(andere.sort());
    expect(needs("volle-pruefung-bestanden").sort()).toEqual(andere.filter((n) => n !== "volle-pruefung-bestanden").sort());
  });

  it("laeuft auch, wenn vorher etwas rot war (uebersprungen zaehlte sonst als bestanden)", () => {
    expect(jobs.get("test-and-smoke")).toMatch(/^    if: \$\{\{ !cancelled\(\) && github\.event\.action != 'closed' \}\}$/m);
  });

  // 22.12.: ein `always()`-Job haelt einen abgebrochenen Lauf in der Runner-Schlange und damit den Nachfolger auf.
  it("kein Job haelt einen abgebrochenen Lauf am Leben", () => {
    for (const [name, rumpf] of jobs) expect(/^    if: .*/m.exec(rumpf)?.[0] ?? "", name).not.toContain("always()");
  });

  it("ein gekuerzt gepruefter Entwurf meldet kein test-and-smoke, erst der Lauf beim Wechsel auf bereit", () => {
    expect(jobs.get("test-and-smoke")).toContain(
      "name: ${{ needs.weiche.outputs.entwurf_gekuerzt == 'true' && 'entwurf-schnell-geprueft' || 'test-and-smoke' }}",
    );
    expect(ci).toMatch(/types: \[[^\]]*\bready_for_review\b/);
    expect(ci).toContain("ENTWURF: ${{ github.event_name == 'pull_request' && github.event.pull_request.draft }}");
  });

  it.each([
    ["success", 0],
    ["skipped", 0],
    ["failure", 1],
    ["cancelled", 1],
  ])("ein Job mit Ergebnis %s ergibt Exit %i", (ergebnis, soll) => {
    const rumpf = jobs.get("test-and-smoke")!;
    const skript = rumpf.slice(rumpf.indexOf("        run: |\n") + "        run: |\n".length);
    const lauf = spawnSync("bash", ["-e", "-c", skript], {
      env: { ...process.env, ERGEBNISSE: JSON.stringify({ a: { result: "success" }, b: { result: ergebnis } }) },
    });
    expect(lauf.status === 0 ? 0 : 1).toBe(soll);
  });
});

describe("main nicht doppelt pruefen", () => {
  const ordner = mkdtempSync(join(tmpdir(), "oly-schon-"));
  afterAll(() => rmSync(ordner, { recursive: true, force: true }));

  const git = (...args: string[]) => execFileSync("git", args, { cwd: WURZEL, encoding: "utf8" }).trim();
  const baum = git("rev-parse", "HEAD^{tree}");

  /** Ein `gh`, das nur die drei Abfragen des Skripts beantwortet. */
  function frage(antworten: { koepfe: string; baum: string; erfolge: string; kaputt?: boolean }): string {
    const gh = join(ordner, "gh");
    writeFileSync(
      gh,
      `#!/usr/bin/env bash
${antworten.kaputt ? "exit 1" : ""}
case "$2" in
  */pulls) echo "${antworten.koepfe}" ;;
  */check-runs*) echo "${antworten.erfolge}" ;;
  *) echo "${antworten.baum}" ;;
esac
`,
    );
    chmodSync(gh, 0o755);
    return execFileSync("bash", ["scripts/ci-schon-geprueft.sh", "o/r", "HEAD"], {
      cwd: WURZEL,
      encoding: "utf8",
      env: { ...process.env, PATH: `${ordner}:${process.env.PATH}` },
    }).trim();
  }

  it("gleicher Stand und voll gruen geprueft: ja", () => {
    expect(frage({ koepfe: "abc", baum, erfolge: "1" })).toBe("schon_geprueft=true");
  });

  it.each([
    ["anderer Stand", { koepfe: "abc", baum: "0000", erfolge: "1" }],
    ["ohne Merkzeichen", { koepfe: "abc", baum, erfolge: "0" }],
    ["kein PR", { koepfe: "", baum, erfolge: "1" }],
    ["GitHub antwortet nicht", { koepfe: "abc", baum, erfolge: "1", kaputt: true }],
  ])("im Zweifel nein: %s", (_fall, antworten) => {
    expect(frage(antworten)).toBe("schon_geprueft=false");
  });

  it("nur die Test-Jobs fallen weg; Bau und Lint fuellen weiter die Caches", () => {
    for (const name of ["pflicht-tests", "seiten-waechter", "browser-smokes", "full-test-suite", "arena-chromium-tests", "persistenz-suiten"]) {
      expect(jobs.get(name), name).toContain("needs.weiche.outputs.schon_geprueft != 'true'");
    }
    for (const name of ["build", "oly-lint"]) expect(jobs.get(name), name).not.toContain("schon_geprueft");
  });
});

describe("schnelle Stufe", () => {
  it.each(["lib/persistence/save-repository.ts", "lib/game/neues-spiel-regelstand.ts", "eslint.config.mjs", "package.json"])(
    "%s erzwingt die volle Stufe",
    (datei) => {
      // Dieselbe Abfrage, die ci-umfang.sh stellt, gegen die dort hinterlegten Muster.
      const skript = readFileSync(join(WURZEL, "scripts/ci-umfang.sh"), "utf8");
      const muster = ["INFRA", "KERN"].map((n) => new RegExp(new RegExp(`^${n}='(.*)'$`, "m").exec(skript)![1]!));
      expect(muster.some((m) => m.test(datei))).toBe(true);
      expect(skript).toContain('volle="$(beruehrt "$INFRA|$KERN")"');
    },
  );

  it("die Auswahl laesst langsame unberuehrte Waechter fuer main, kennt flow-smoke als anderswo gefahren", () => {
    const lauf = (...args: string[]) =>
      execFileSync("npx", ["tsx", "scripts/ci-pr-testauswahl.ts", ...args], {
        cwd: WURZEL,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        maxBuffer: 64 * 1024 * 1024,
      })
        .split("\n")
        .filter(Boolean);
    const dauern = (JSON.parse(readFileSync(join(WURZEL, "scripts/ci-testdauern.json"), "utf8")) as { sekunden: Record<string, number> }).sekunden;
    const langsame = (liste: string[]) => liste.filter((datei) => (dauern[datei] ?? 0) > 20).length;
    const ohneBasis = lauf();
    const klein = lauf("HEAD");
    expect(langsame(klein)).toBeLessThan(langsame(ohneBasis));
    for (const datei of flowDateien()) expect(klein).not.toContain(datei);
  }, 180_000);
});
