import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Waechter fuer den Deploy-Retry und die Server-Wartung (29.11.).
 *
 * Anlass: auto-deploy.sh entschied allein nach "HEAD = origin/main". Der Merge kommt vor dem Build, also
 * versuchte ein gescheiterter oly-app-Build es nie wieder -- der Server lief ab 23.11. tagelang auf altem
 * Code. Dazu kommt ein Wartungs-Workflow, ueber den Agenten (die kein SSH haben) den Server pruefen,
 * aufraeumen und neu bauen koennen -- ohne Volumes, Spielstaende oder lokale Aenderungen anzufassen.
 */
const ROOT = process.cwd();
const DEPLOY = readFileSync(join(ROOT, "deploy/hetzner/auto-deploy.sh"), "utf8");
const WARTUNG = readFileSync(join(ROOT, "deploy/hetzner/server-wartung.sh"), "utf8");
/** Nur ausfuehrbare Zeilen: die Kopf-Kommentare nennen die verbotenen Befehle ausdruecklich. */
const WARTUNG_CODE = WARTUNG.split("\n").filter((zeile) => !zeile.trim().startsWith("#")).join("\n");
const WORKFLOW = readFileSync(join(ROOT, ".github/workflows/server-wartung.yml"), "utf8");

describe("auto-deploy.sh: gescheiterter Build wird wiederholt", () => {
  it("entscheidet nach dem zuletzt ERFOLGREICH gebauten Stand, nicht nur nach HEAD", () => {
    expect(DEPLOY).toContain('STAND_DATEI="${OLY_DEPLOY_STAND_DATEI:-/var/lib/oly-deploy/oly-app-gebaut}"');
    expect(DEPLOY).toContain('if [ "$LOCAL" = "$REMOTE" ] && [ "$GEBAUT" = "$REMOTE" ]; then');
  });

  it("schreibt den Stand nur nach erfolgreichem Build und drosselt Wiederholungen auf einmal je Stunde", () => {
    const erfolg = DEPLOY.indexOf('log "oly-app: Deploy fertig."');
    const schreiben = DEPLOY.indexOf('echo "$REMOTE" > "$STAND_DATEI"', erfolg);
    expect(erfolg).toBeGreaterThan(0);
    expect(schreiben).toBeGreaterThan(erfolg);
    expect(DEPLOY).toContain('echo "$REMOTE $(date +%s)" > "$FEHL_DATEI"');
    expect(DEPLOY).toContain("-lt 3600");
  });

  it("vergleicht die geaenderten Dateien gegen den gebauten Stand", () => {
    expect(DEPLOY).toContain('DATEIEN="$(git diff --name-only "$GEBAUT" "$REMOTE")"');
  });
});

describe("server-wartung.sh: nur sichere Schritte", () => {
  it("raeumt ohne Volumes auf und setzt nie hart zurueck", () => {
    expect(WARTUNG).toContain("docker system prune -af");
    expect(WARTUNG_CODE).not.toMatch(/prune[^\n]*--volumes/);
    expect(WARTUNG_CODE).not.toContain("reset --hard");
    expect(WARTUNG_CODE).not.toMatch(/\brm -rf\b/);
    expect(WARTUNG_CODE).not.toContain("oly-app.sqlite");
  });

  it("bricht den Neubau bei lokalen Aenderungen oder Commits ab und zieht nur per --ff-only", () => {
    expect(WARTUNG).toContain("ABBRUCH: lokale Aenderungen im Server-Repo");
    expect(WARTUNG).toContain("ABBRUCH: lokale Commits");
    expect(WARTUNG).toContain("git merge --ff-only origin/main");
  });
});

describe("Workflow server-wartung.yml", () => {
  it("laeuft nur auf Knopfdruck und liest die Zugangsdaten aus Secrets", () => {
    expect(WORKFLOW).toContain("workflow_dispatch:");
    expect(WORKFLOW).not.toMatch(/^\s*(push|pull_request|schedule):/m);
    expect(WORKFLOW).toContain("secrets.OLY_SERVER_SSH_KEY");
    expect(WORKFLOW).toContain("secrets.OLY_SERVER_PASSWORD");
    expect(WORKFLOW).toContain("bash -s -- $AKTION\" < deploy/hetzner/server-wartung.sh");
  });
});

describe("Server-Build: Typpruefung nur in der CI (29.11., ERR_WORKER_OUT_OF_MEMORY)", () => {
  const DOCKERFILE = readFileSync(join(ROOT, "Dockerfile"), "utf8");
  const NEXT_CONFIG = readFileSync(join(ROOT, "next.config.ts"), "utf8");
  const CI = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8");

  it("schaltet die Typpruefung nur im Docker-Build ab und laesst sie in der CI an", () => {
    const schalter = DOCKERFILE.indexOf("ENV OLY_BUILD_OHNE_TYPPRUEFUNG=1");
    expect(schalter).toBeGreaterThan(DOCKERFILE.indexOf("FROM deps AS builder"));
    expect(schalter).toBeLessThan(DOCKERFILE.indexOf("RUN npm run build"));
    expect(schalter).toBeLessThan(DOCKERFILE.indexOf("AS runner"));
    expect(NEXT_CONFIG).toContain('ignoreBuildErrors: process.env.OLY_BUILD_OHNE_TYPPRUEFUNG === "1"');
    expect(CI).toContain("run: npx tsc --noEmit");
    expect(CI).not.toContain("OLY_BUILD_OHNE_TYPPRUEFUNG");
  });
});
