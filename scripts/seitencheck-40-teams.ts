import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium, type Browser, type Page } from "@playwright/test";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { applyNewGameSetup, previewNewGameSetup } from "@/lib/game/new-game-setup-service";
import { runLocalMatchdayAutoRun, MATCHDAY_AUTO_RUN_CONFIRM_TOKEN } from "@/lib/season/matchday-auto-run-service";
import { ADVANCE_MATCHDAY_CONFIRM_TOKEN, executeMatchdayAdvance } from "@/lib/season/matchday-progress-service";
import { fuehreLigaSetupDraftAus } from "@/lib/game/league-setup-draft-service";
import { applyGameModeOwnership } from "@/lib/foundation/team-control-settings";

const PORT = process.env.SCREENSHOT_PORT ?? "3216";
const BASE_URL = `http://localhost:${PORT}`;
const OUT = process.env.OUT ?? "/mnt/project-files/seitencheck-40/vorher";
const SQLITE_PATH = process.env.SQLITE ?? path.join(os.tmpdir(), "oly-seitencheck-40.sqlite");
const IDS_PATH = `${SQLITE_PATH}.ids.json`;
const SPIELTAGE = Number(process.env.SPIELTAGE ?? 5);

async function baueSave() {
  process.env.OLY_APP_SQLITE_PATH = SQLITE_PATH;
  const persistence = createPersistenceService();
  persistence.bootstrapSingleplayerSave();
  const input = { presetId: "solo_1" as const, gameMode: "battle" as const };
  const preview = previewNewGameSetup(input);
  const angelegt = applyNewGameSetup({ ...input, confirmToken: preview.confirmToken }, persistence, { ownerId: null });
  const vorDraftId = angelegt.save.saveId;
  const teamId = persistence.getSaveById(vorDraftId)!.gameState.teams[0]!.teamId;
  // zweiter Spielstand zum Vergleich "vor dem Draft": gleiches Spiel, aber nicht gedraftet
  const saveId = vorDraftId;
  await fuehreLigaSetupDraftAus({ persistence, saveId, seasonId: persistence.getSaveById(saveId)!.gameState.season.id, callerWritableTeamIds: null, excludeTeamIds: [], logPrefix: "[sc40]" });
  const nachDraft = persistence.getSaveById(saveId)!;
  console.log("[sc40] Teams:", nachDraft.gameState.teams.length);
  persistence.saveSingleplayerState(saveId, applyGameModeOwnership(nachDraft.gameState, { saveMode: "solo_1", chrisTeamIds: [], frankyTeamIds: [] }));
  for (let i = 0; i < SPIELTAGE; i += 1) {
    const aktuell = persistence.getSaveById(saveId)!;
    const seasonId = aktuell.gameState.season.id;
    const matchdayId = aktuell.gameState.matchdayState.matchdayId;
    const lauf = await runLocalMatchdayAutoRun({ saveId, seasonId, matchdayId, source: "sqlite", execute: true, dryRun: false, confirmToken: MATCHDAY_AUTO_RUN_CONFIRM_TOKEN, options: { includeWarningLineups: true, overwriteExistingLineups: true, stopOnTie: false, advanceAfterCashApply: false } }, persistence);
    if (!lauf.ok) { console.log(`[sc40] ${matchdayId} blockiert: ${lauf.blockingReasons.slice(0, 3).join(" | ")}`); break; }
    const adv = await executeMatchdayAdvance({ saveId, seasonId, source: "sqlite", execute: true, confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN }, persistence);
    if (!adv.ok || !adv.applied) { console.log(`[sc40] Wechsel blockiert: ${adv.blockingReasons.join(" | ")}`); break; }
    console.log(`[sc40] ${matchdayId} gespielt (${i + 1}/${SPIELTAGE})`);
  }
  return { saveId, teamId };
}

function startServer(): ChildProcess {
  const child = spawn("npm", ["run", "dev"], { env: { ...process.env, OLY_APP_SQLITE_PATH: SQLITE_PATH, PORT, OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0" }, stdio: ["ignore", "pipe", "pipe"], detached: true });
  child.stdout?.on("data", () => undefined); child.stderr?.on("data", () => undefined);
  return child;
}
async function warte(ms: number) {
  const ende = Date.now() + ms;
  while (Date.now() < ende) { try { const r = await fetch(`${BASE_URL}/foundation`, { cache: "no-store" }); if (r.status < 500) return; } catch { /* */ } await delay(2000); }
  throw new Error("Server nicht erreichbar");
}
async function briefingZu(page: Page) {
  const b = page.getByTestId("season-briefing-backdrop");
  if (!(await b.isVisible().catch(() => false))) return;
  const e = page.getByRole("button", { name: /^Erledigt$/ }); const s = page.getByRole("button", { name: /^Später$/ });
  if (await e.isVisible().catch(() => false)) await e.click(); else if (await s.isVisible().catch(() => false)) await s.click();
  await b.waitFor({ state: "hidden", timeout: 20000 }).catch(() => undefined);
}

async function main() {
  let ids: { saveId: string; teamId: string } | null = await fs.readFile(IDS_PATH, "utf8").then((t) => JSON.parse(t)).catch(() => null);
  if (!ids) { await fs.rm(SQLITE_PATH, { force: true }); ids = await baueSave(); await fs.writeFile(IDS_PATH, JSON.stringify(ids)); }
  const { saveId, teamId } = ids;
  await fs.mkdir(OUT, { recursive: true });
  const server = startServer();
  let browser: Browser | null = null;
  try {
    await warte(900_000);
    browser = await chromium.launch({ args: ["--disable-dev-shm-usage", "--disable-gpu"] });
    const seiten: Array<[string, string, Array<string>?]> = JSON.parse(process.env.SEITEN ?? "[]");
    for (const [ansicht, name, klicks] of seiten) {
      for (const [w, h] of [[1920, 1080]]) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h } });
        const page = await ctx.newPage();
        try {
          const url = new URL("/foundation", BASE_URL);
          url.searchParams.set("view", ansicht); url.searchParams.set("saveId", saveId); url.searchParams.set("team", teamId);
          await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 120_000 });
          await briefingZu(page);
          await page.getByTestId("foundation-regieband").or(page.getByTestId("foundation-arena-griff")).first().waitFor({ state: "visible", timeout: 120_000 }).catch(() => undefined);
          await page.waitForFunction(() => !/WIRD GELADEN/i.test(document.body.innerText), undefined, { timeout: 120_000 }).catch(() => undefined);
          await page.waitForTimeout(2500); await briefingZu(page);
          for (const k of klicks ?? []) { await page.getByRole("button", { name: new RegExp(k) }).or(page.getByText(new RegExp("^" + k + "$"))).first().click({ timeout: 8000 }).catch(() => console.log("[sc40] Klick fehlt:", k)); await page.waitForTimeout(1200); }
          const sw = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight }));
          await page.screenshot({ path: path.join(OUT, `${name}-${w}.png`) });
          console.log(`[sc40] ${name} ${JSON.stringify(sw)}`);
        } catch (e) { console.log(`[sc40] ${name} FEHLER ${String(e).slice(0, 100)}`); }
        await ctx.close();
      }
    }
  } finally {
    await browser?.close().catch(() => undefined);
    try { process.kill(-server.pid!, "SIGTERM"); } catch { /* */ }
  }
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
