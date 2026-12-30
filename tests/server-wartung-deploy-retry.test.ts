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
    expect(DEPLOY).toContain('if [ "$LOCAL" = "$REMOTE" ] && [ "$GEBAUT" = "$REMOTE" ]');
  });

  it("schreibt den Stand nur nach erfolgreichem Build und drosselt Wiederholungen auf einmal je Stunde", () => {
    const erfolg = DEPLOY.indexOf('log "oly-app: Deploy fertig."');
    const schreiben = DEPLOY.indexOf('echo "$REMOTE" > "$STAND_DATEI"', erfolg);
    expect(erfolg).toBeGreaterThan(0);
    expect(schreiben).toBeGreaterThan(erfolg);
    expect(DEPLOY).toContain('echo "$REMOTE $(date +%s)" > "$FEHL_DATEI"');
    expect(DEPLOY).toContain("-lt 3600");
  });

  it("rollt bei fehlendem neuesten Image den neuesten FERTIGEN Zwischenstand aus, nur vorwaerts (13.12.)", () => {
    expect(DEPLOY).toContain("neuester_fertiger_zwischenstand() {");
    expect(DEPLOY).toContain('git rev-list --first-parent --max-count=12 "${GEBAUT}..${OLY_SOLL}"');
    expect(DEPLOY).toContain('docker manifest inspect "${IMAGE_REPO}:sha-${sha}"');
    expect(DEPLOY).toContain('local tag="sha-${1:-$OLY_SOLL}"');
    // Rueckgriff nur im Zweig "Image noch nicht da", und der Zwischenstand wird als gebaut vermerkt
    const warteZweig = DEPLOY.indexOf('elif [ "$OLY_ERGEBNIS" = "2" ]; then');
    const rueckgriff = DEPLOY.indexOf('oly_app_aus_ghcr "$ZWISCHEN"');
    expect(rueckgriff).toBeGreaterThan(warteZweig);
    expect(DEPLOY.indexOf('echo "$ZWISCHEN" > "$STAND_DATEI"')).toBeGreaterThan(rueckgriff);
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

describe("GHCR-Image statt Server-Build (29.11., 3,7 GB RAM)", () => {
  const IMAGE_WF = readFileSync(join(ROOT, ".github/workflows/oly-image.yml"), "utf8");
  const COMPOSE = readFileSync(join(ROOT, "deploy/hetzner/docker-compose.yml"), "utf8");
  const IMAGE = "ghcr.io/sirhurtalot88/olympiade-der-welten/oly-app";

  it("Workflow baut bei Push auf main, darf nach GHCR schreiben und setzt die Tags main + sha", () => {
    expect(IMAGE_WF).toMatch(/^on:\n  push:\n    branches: \[main\]/m);
    expect(IMAGE_WF).toContain("workflow_dispatch:");
    expect(IMAGE_WF).toMatch(/^permissions:\n  contents: read\n  packages: write/m);
    expect(IMAGE_WF).toContain(IMAGE);
    expect(IMAGE_WF).toContain(":sha-${{ github.sha }}");
    expect(IMAGE_WF).toContain("cache-to: type=gha");
    expect(IMAGE_WF).toContain("scripts/ci-nur-kartenschmiede.sh");
  });

  it("reicht alle NEXT_PUBLIC-Build-Args der Compose-Datei durch", () => {
    const argsCompose = [...COMPOSE.matchAll(/^\s+(NEXT_PUBLIC_OLY_[A-Z_]+):/gm)].map((m) => m[1]);
    expect(argsCompose.length).toBeGreaterThan(10);
    for (const arg of argsCompose) expect(IMAGE_WF).toContain(`${arg}=`);
  });

  it("Compose kennt das Image und behaelt den build-Block als Notweg", () => {
    expect(COMPOSE).toContain(`image: ${IMAGE}:\${OLY_IMAGE_TAG:-main}`);
    expect(COMPOSE).toMatch(/oly-app:\n[\s\S]*?\n    build:\n/);
  });

  it("auto-deploy zieht das Image, baut nur mit OLY_DEPLOY_LOKAL_BAUEN=1 und wartet ohne Fehlversuch", () => {
    expect(DEPLOY).toContain("pull oly-app");
    expect(DEPLOY).toContain('OLY_IMAGE_TAG="$tag"');
    expect(DEPLOY).toContain("OLY_DEPLOY_LOKAL_BAUEN");
    expect(DEPLOY).toContain("timeout 240");
    expect(DEPLOY).toContain("WARTE_MAX_SEKUNDEN=1200");
    // der lokale Build von oly-app steht nur noch im Rueckfall-Zweig
    expect(DEPLOY.match(/compose build --pull oly-app/g)?.length).toBe(1);
    expect(DEPLOY.indexOf("compose build --pull oly-app")).toBeGreaterThan(DEPLOY.indexOf('"$LOKAL_BAUEN" = "1"'));
  });

  it("raeumt nur Images, nie Volumes", () => {
    const code = DEPLOY.split("\n").filter((z) => !z.trim().startsWith("#")).join("\n");
    expect(code).not.toMatch(/--volumes|volume (rm|prune)|down -v/);
    expect(code).toContain("docker image prune -f");
  });

  it("server-wartung neu-bauen zieht das Image und baut nur mit dem Schalter", () => {
    expect(WARTUNG_CODE).toContain("OLY_DEPLOY_LOKAL_BAUEN");
    expect(WARTUNG_CODE).toContain("pull oly-app");
    expect(WARTUNG_CODE).toContain('TAG="sha-$(git rev-parse HEAD)"');
  });
});

describe("lec-app: GHCR-Image statt Server-Build (07.12.2026)", () => {
  const LEC_WF = readFileSync(join(ROOT, ".github/workflows/lec-image.yml"), "utf8");
  const COMPOSE = readFileSync(join(ROOT, "deploy/hetzner/docker-compose.yml"), "utf8");
  const IMAGE = "ghcr.io/sirhurtalot88/olympiade-der-welten/lec-app";
  const CODE = DEPLOY.split("\n").filter((z) => !z.trim().startsWith("#")).join("\n");

  it("Workflow baut bei LEC-Pushes auf main und taggt den letzten LEC-Commit", () => {
    expect(LEC_WF).toMatch(/^on:\n  push:\n    branches: \[main\]\n    paths:/m);
    expect(LEC_WF).toContain('"apps/LEC/**"');
    expect(LEC_WF).toMatch(/^permissions:\n  contents: read\n  packages: write/m);
    expect(LEC_WF).toContain(IMAGE);
    expect(LEC_WF).toContain("git log -1 --format=%H -- apps/LEC");
    expect(LEC_WF).toContain(":sha-${{ steps.stand.outputs.sha }}");
    expect(LEC_WF).toContain("context: apps/LEC");
  });

  it("Compose kennt das Image und behaelt den build-Block als Notweg", () => {
    expect(COMPOSE).toContain(`image: ${IMAGE}:main`);
    expect(COMPOSE).toMatch(/lec-app:\n[\s\S]*?\n    build:\n      context: \.\.\/\.\.\/apps\/LEC/);
  });

  it("auto-deploy rechnet denselben LEC-Commit aus, zieht das Image und baut nur im Notweg", () => {
    expect(CODE).toContain('git log -1 --first-parent --format=%H "$REMOTE" -- apps/LEC');
    expect(CODE).toContain('docker pull "${LEC_IMAGE_REPO}:${tag}"');
    expect(CODE).toContain("OLY_DEPLOY_LEC_LOKAL_BAUEN");
    // der lokale Build steht nur noch in lec_app_lokal_bauen
    expect(CODE.match(/compose build --pull lec-app/g)?.length).toBe(1);
    expect(CODE.indexOf("compose build --pull lec-app")).toBeGreaterThan(CODE.indexOf("lec_app_lokal_bauen() {"));
    expect(CODE.indexOf("compose build --pull lec-app")).toBeLessThan(CODE.indexOf("lec_app_aus_ghcr() {"));
  });

  it("ein wartender LEC-Deploy haelt den stillen Ausstieg auf, ein gescheiterter wird hoechstens stuendlich wiederholt", () => {
    expect(CODE).toMatch(/if \[ "\$LOCAL" = "\$REMOTE" \] && \[ "\$GEBAUT" = "\$REMOTE" \] && ! lec_offen; then/);
    expect(CODE).toContain('[ $(( $(date +%s) - ${zeit:-0} )) -lt 3600 ]');
    expect(CODE).toContain('echo "$LEC_SOLL" > "$LEC_STAND_DATEI"');
  });
});
