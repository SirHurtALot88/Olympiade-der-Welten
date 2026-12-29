/**
 * LEC hat eine eigene, schnelle Prüfung (Chris, 28.12.2026: „LEC ist separat“). Reine LEC-PRs starten ci.yml nicht,
 * dafür liefert .github/workflows/lec-ci.yml den Pflicht-Check `test-and-smoke` in EINEM Job.
 * Die Pfadliste steht an drei Stellen und muss gleich bleiben, sonst laufen LEC-PRs ohne Pflicht-Check oder doppelt.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const ci = readFileSync(".github/workflows/ci.yml", "utf8");
const lec = readFileSync(".github/workflows/lec-ci.yml", "utf8");
const deploy = readFileSync("deploy/hetzner/auto-deploy.sh", "utf8");

const LISTE = ["apps/LEC/**", "docs/enterich-cards/**"];

const block = (text: string, schluessel: string) =>
  [...text.matchAll(new RegExp(`^    ${schluessel}:\\n((?:      - .*\\n)+)`, "gm"))].map(m =>
    m[1].trim().split("\n").map(z => z.trim().replace(/^- "?|"$/g, "")));

describe("LEC-CI getrennt von der Olympiade", () => {
  it("ci.yml ignoriert reine LEC-Änderungen bei Push und PR", () => {
    const listen = block(ci, "paths-ignore");
    expect(listen).toHaveLength(2);
    for (const l of listen) expect(l).toEqual(LISTE);
  });

  it("lec-ci.yml startet genau bei diesen Pfaden und liefert den Pflicht-Check", () => {
    expect(block(lec, "paths")).toEqual([LISTE]);
    expect(lec).toMatch(/^jobs:\n  test-and-smoke:\n/m);
    // kein zweiter Lauf beim Wechsel auf "bereit"
    expect(lec).toContain("types: [opened, synchronize, reopened]");
  });

  it("die Wächter-Regex für gemischte PRs deckt dieselben Pfade ab", () => {
    const m = lec.match(/NUR_LEC: '([^']+)'/);
    expect(m).not.toBeNull();
    const re = new RegExp(m![1]);
    for (const p of ["apps/LEC/src/a.ts", "docs/enterich-cards/X.md"]) expect(re.test(p)).toBe(true);
    for (const p of ["lib/x.ts", ".github/workflows/ci.yml", ".github/workflows/lec-ci.yml", "deploy/hetzner/auto-deploy.sh", "apps/kartenschmiede/a.js"]) expect(re.test(p)).toBe(false);
  });

  it("lec-ci prüft weiterhin Typen, Tests, Build und Rauchtest", () => {
    for (const s of ["npx tsc --noEmit", "npx vitest run", "npm run build", "scripts/rauchtest.mjs"]) expect(lec).toContain(s);
  });

  it("der Deploy-Wächter prüft /api/health und geht sonst auf das vorige Image zurück", () => {
    expect(deploy).toContain("lec_app_gesund() {");
    expect(deploy).toContain('docker tag "$vorher" "${LEC_IMAGE_REPO}:main"');
    // alte sha-Tags werden erst NACH bestandener Gesundheitsprüfung weggeräumt
    expect(deploy.indexOf("if ! lec_app_gesund; then")).toBeLessThan(deploy.lastIndexOf("xargs -r docker rmi"));
  });

  it("fehlt das neueste LEC-Image, rollt der Deploy den neuesten fertigen Zwischenstand aus", () => {
    expect(deploy).toContain("lec_neuester_fertiger_zwischenstand() {");
    expect(deploy).toContain('git rev-list --max-count=12 "${LEC_IST}..${LEC_SOLL}" -- apps/LEC');
    expect(deploy).toContain('lec_app_aus_ghcr "$LEC_ZWISCHEN"');
    expect(deploy).toContain('local tag="sha-${1:-$LEC_SOLL}"');
  });

  it("oly-app-Image und CI Nightly laufen bei reinen LEC-Merges nicht mit, der Deploy wartet dann nicht auf ein Oly-Image", () => {
    for (const datei of ["oly-image.yml", "ci-nightly.yml"]) {
      const text = readFileSync(`.github/workflows/${datei}`, "utf8");
      expect(block(text, "paths-ignore"), datei).toEqual([LISTE]);
    }
    expect(deploy).toContain(`OLY_SOLL="$(git log -1 --first-parent --format=%H "$REMOTE" -- . ':(exclude)apps/LEC' ':(exclude)docs/enterich-cards'`);
    expect(deploy).toContain('local tag="sha-${1:-$OLY_SOLL}"');
    // ein gescheiterter Oly-Stand haelt einen wartenden LEC-Deploy nicht auf
    expect(deploy).toContain("if ! lec_offen; then exit 0; fi");
  });
});
