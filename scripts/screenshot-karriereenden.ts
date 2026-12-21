// ===================================================================================
// LIVE-CHROMIUM-SCREENSHOTS: Schritt „Karriereenden“ des Saisonende-Assistenten (21.12.).
// Nimmt eine KOPIE des Live-Abbilds (`git show origin/live-save:data/online-saves/hetzner-live.sqlite.gz`, entpackt), bringt sie auf den Stand „Saisonende, Phase karriereenden“
// (Stempel, Saison-Schnappschuss mit OVR Liga, Auslandswelt, Lebenslaeufe mit Karriereende-Alter, Entscheidungen und Ausfuehrung ueber die ECHTE Logik), startet den Server
// gegen genau diese Datei (Auto-Export AUS) und schreibt die Bilder nach /mnt/project-files/abnahme/karriereenden-bau-21-12/.
//
// AUFRUF: npx tsx scripts/screenshot-karriereenden.ts /tmp/abbild.sqlite [dev|start]
//   `start` setzt einen vorhandenen `next build` voraus (schneller und sparsamer als `dev`).
// ===================================================================================
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { chromium, type Browser, type Page } from "@playwright/test";

const PORT = process.env.SCREENSHOT_PORT ?? "3210";
const BASE_URL = `http://localhost:${PORT}`;
const OUTPUT_DIR = process.env.KRE_OUT ?? "/mnt/project-files/abnahme/karriereenden-bau-21-12";
const QUELLE = process.argv[2] ?? "/tmp/abbild.sqlite";
const MODUS = process.argv[3] ?? "dev";
const SQLITE_PATH = path.join(os.tmpdir(), "oly-karriereenden-screenshot.sqlite");

async function baueSave(): Promise<{ saveId: string; teamId: string }> {
  await fs.copyFile(QUELLE, SQLITE_PATH);
  process.env.OLY_APP_SQLITE_PATH = SQLITE_PATH;
  process.env.OLY_SCHATTEN_WELT = "neu";
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { entscheideKarriereEnden, fuehreKarriereEndenAus } = await import("@/lib/alter/karriere-ende");
  const { buildSeasonSnapshot, upsertSeasonSnapshotRecord } = await import("@/lib/season/season-snapshot-service");
  const { schattenSaisonende } = await import("@/lib/schatten/schatten-spielstand");
  const { lebenslaufAlter } = await import("@/lib/alter/lebenslauf");
  const { getCurrentSeasonNumber } = await import("@/lib/foundation/season-history-clamp");

  const persistence = createPersistenceService();
  const save = persistence.getActiveSave()!;
  let gs = save.gameState;
  const sid = gs.season.id;
  const stempel = { seasonId: sid, wechsel: [{ ab: null, format: "neu" as const }] };
  gs = { ...gs, seasonState: { ...gs.seasonState, karriereEnde: { ...stempel, ursprung: "neu" }, alterRegel: stempel } } as typeof gs;

  // Schnappschuss der (Saison-)Lage mit festgeschriebenem OVR Liga: die Uebersicht liest die Stärke daraus, wie am echten Saisonende.
  const snapshot = buildSeasonSnapshot(gs, sid, save.saveId);
  gs = { ...gs, seasonState: { ...gs.seasonState, seasonSnapshots: upsertSeasonSnapshotRecord(gs.seasonState.seasonSnapshots, snapshot) } } as typeof gs;
  gs = schattenSaisonende(gs);

  // Karriereende-Alter so setzen, dass eine Auswahl der Aeltesten es erreicht hat (ein Teil im Kader, ein Teil in Welt und Pool); die ENTSCHEIDUNG zieht die echte Logik.
  const saison = getCurrentSeasonNumber(gs)!;
  const imKader = new Set(gs.rosters.map((r) => r.playerId));
  const imAusland = new Set((gs.schattenWelt?.teams ?? []).flatMap((t) => t.spieler.map((v) => v.p)));
  const nachAlter = [...(gs.playerLifecycle ?? [])].map((l) => ({ l, alter: lebenslaufAlter(l, saison) })).sort((a, b) => b.alter - a.alter || (a.l.playerId < b.l.playerId ? -1 : 1));
  const ziehe = (filter: (id: string) => boolean, n: number) => new Set(nachAlter.filter((x) => filter(x.l.playerId)).slice(0, n).map((x) => x.l.playerId));
  const auswahl = new Set([...ziehe((id) => imKader.has(id), 34), ...ziehe((id) => imAusland.has(id), 26), ...ziehe((id) => !imKader.has(id) && !imAusland.has(id), 40)]);
  gs = {
    ...gs,
    playerLifecycle: (gs.playerLifecycle ?? []).map((l) => (auswahl.has(l.playerId) ? { ...l, karriereEnde: Math.min(l.karriereEnde, lebenslaufAlter(l, saison)) } : l)),
  };
  gs = entscheideKarriereEnden(save.saveId, gs, { erzwingen: true });
  gs = fuehreKarriereEndenAus(save.saveId, gs);
  const buch = gs.seasonState.karriereBuch!;
  console.log(`[kre] Entscheidungen ${buch.entscheidungen.length}, davon Karriereende ${buch.entscheidungen.filter((e) => e.ende).length}`);

  const teamId = gs.teams.find((t) => t.humanControlled)?.teamId ?? gs.teams[0]!.teamId;
  gs = {
    ...gs,
    gamePhase: "karriereenden",
    seasonTransition: {
      transitionId: "kre-screenshot",
      fromSeasonId: sid,
      toSeasonId: sid.replace(/\d+$/, (n) => String(Number(n) + 1)),
      currentStep: "karriereenden",
      status: "preview",
      completedSteps: ["season_review", "season_rewards", "player_development"],
      warnings: [],
      errors: [],
      createdAt: new Date().toISOString(),
    },
  } as typeof gs;
  persistence.saveSingleplayerState(save.saveId, gs);
  return { saveId: save.saveId, teamId };
}

async function istErreichbar(timeoutMs: number) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetch(`${BASE_URL}/foundation`, { cache: "no-store", signal: controller.signal });
    clearTimeout(timer);
    return response.status < 500;
  } catch {
    return false;
  }
}

function starteServer(): ChildProcess {
  console.log(`[kre] starte Server (${MODUS}, Auto-Export AUS) ...`);
  const child = spawn("npm", MODUS === "start" ? ["run", "start", "--", "-p", PORT] : ["run", "dev"], {
    env: { ...process.env, OLY_APP_SQLITE_PATH: SQLITE_PATH, PORT, OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0" },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  child.stdout?.on("data", (chunk) => process.stdout.write(`[srv] ${chunk}`));
  child.stderr?.on("data", (chunk) => process.stderr.write(`[srv] ${chunk}`));
  return child;
}

async function warteAufServer(timeoutMs: number) {
  const ende = Date.now() + timeoutMs;
  while (Date.now() < ende) {
    if (await istErreichbar(5000)) return;
    await delay(2000);
  }
  throw new Error("Server wurde nicht rechtzeitig erreichbar.");
}

async function briefingSchliessen(page: Page) {
  const backdrop = page.getByTestId("season-briefing-backdrop");
  if (!(await backdrop.isVisible().catch(() => false))) return;
  const fertig = page.getByRole("button", { name: /^Erledigt$/ });
  const spaeter = page.getByRole("button", { name: /^Später$/ });
  if (await fertig.isVisible().catch(() => false)) await fertig.click();
  else if (await spaeter.isVisible().catch(() => false)) await spaeter.click();
  await backdrop.waitFor({ state: "hidden", timeout: 30_000 }).catch(() => undefined);
  await page.waitForTimeout(400);
}

async function tutorialSchliessen(page: Page) {
  for (let i = 0; i < 4; i += 1) {
    const nie = page.getByText(/Tutorial nie wieder zeigen/i).first();
    if (await nie.isVisible().catch(() => false)) await nie.click().catch(() => undefined);
    const knopf = page.getByRole("button", { name: /Kapitel überspringen|Tutorial überspringen|Schließen|^×$/ }).first();
    if (!(await knopf.isVisible().catch(() => false))) return;
    await knopf.click().catch(() => undefined);
    await page.waitForTimeout(400);
  }
}

async function main() {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const { saveId, teamId } = await baueSave();
  if (process.env.KRE_NUR_PREP === "1") {
    console.log(`[kre] nur Vorbereitung: ${SQLITE_PATH} (${saveId}, Team ${teamId})`);
    return;
  }
  const server = starteServer();
  let browser: Browser | null = null;
  try {
    await warteAufServer(900_000);
    browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? undefined, args: ["--disable-dev-shm-usage", "--disable-gpu"] });
    for (const [breite, hoehe] of [[1920, 1080], [2560, 1440]] as const) {
      const ctx = await browser.newContext({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const url = new URL("/foundation", BASE_URL);
      url.searchParams.set("view", "seasonV2");
      url.searchParams.set("saveId", saveId);
      url.searchParams.set("team", teamId);
      // Erster Aufruf: die Saisonende-Feier öffnet sich einmal und wird als gesehen gebucht.
      await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 120_000 });
      await page.waitForTimeout(8000);
      await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 120_000 });
      await briefingSchliessen(page);
      await page.waitForTimeout(3000);
      await tutorialSchliessen(page);
      await page.getByTestId("karriereenden").waitFor({ state: "visible", timeout: 120_000 });
      await page.waitForTimeout(1500);
      const aufnahme = async (name: string) => {
        const ziel = path.join(OUTPUT_DIR, `${name}-${breite}.png`);
        await page.screenshot({ path: ziel });
        console.log(`[kre] ${ziel}`);
      };
      await aufnahme("alle");
      await page.getByTestId("kre-welt-OLY").click();
      await page.waitForTimeout(600);
      await aufnahme("olympiade");
      const ausland = page.locator('[data-testid^="kre-welt-"]').filter({ hasNotText: /Alle|Olympiade|Ohne/ }).first();
      if (await ausland.count()) {
        await ausland.click();
        await page.waitForTimeout(600);
        await aufnahme("ausland");
      }
      await page.getByTestId("kre-reiter-wieder").click();
      await page.getByTestId("kre-welt-alle").click();
      await page.waitForTimeout(600);
      await aufnahme("wiedergeburten");
      await ctx.close();
    }
  } finally {
    await browser?.close();
    try { process.kill(-server.pid!, "SIGTERM"); } catch { server.kill("SIGTERM"); }
    for (const endung of ["", "-wal", "-shm"]) await fs.rm(`${SQLITE_PATH}${endung}`, { force: true });
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
