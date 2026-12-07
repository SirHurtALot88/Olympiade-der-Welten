// Sichtprüfung Arena-Overlays live (07.12., docs/design/arena-overlays-live-07-12.md): Blätter Spieltag und Tabelle während des laufenden
// Spiels, am aktuellen Spielstand (KOPIE). Server auf der Kopie, Port AO_PORT (Standard 3377). Je Disziplin: Arena öffnen, Spiel starten
// (Tempo 4), nach AO_WARTE ms die Blätter 1 und 2 aufnehmen. Disziplinen „aktuell“ = der offene Spieltag; andere vorher per
// scripts/arena-alle-disziplinen-vorbereiten.ts auf der Kopie vorbereiten.
//   AO_SAVE=<saveId> AO_TEAM=<teamId> AO_SQLITE=<kopie> flock /tmp/oly-aufnahme.lock node scripts/aufnahme-arena-overlays-07-12.mjs <ordner> aktuell,fechten
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = process.env.AO_PORT || "3377";
const SAVE = process.env.AO_SAVE;
const TEAM = process.env.AO_TEAM || "D-P";
const SQLITE = process.env.AO_SQLITE;
const WARTE = Number(process.env.AO_WARTE || 9000);
const VPS = (process.env.AO_VPS || "1920x1080").split(",").map((v) => v.split("x").map(Number));
if (!SAVE || !SQLITE) throw new Error("AO_SAVE und AO_SQLITE fehlen");
const OUT = path.resolve(process.argv[2] || "docs/design/arena-overlays-live-07-12");
const DISZ = (process.argv[3] || "aktuell").split(",");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);

const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
try {
  for (const d of DISZ) {
    if (d !== "aktuell") {
      const p = spawnSync("npx", ["tsx", "scripts/arena-alle-disziplinen-vorbereiten.ts", SAVE, TEAM, d], { cwd: W, encoding: "utf8", timeout: 900_000, env: { ...process.env, OLY_APP_SQLITE_PATH: SQLITE, OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0" } });
      console.log(d, (p.stdout + p.stderr).trim().split("\n").slice(-1)[0]);
    }
    const [w0, h0] = VPS[0];
    const ctx = await browser.newContext({ viewport: { width: w0, height: h0 }, deviceScaleFactor: 1, colorScheme: "dark" });
    const page = await ctx.newPage();
    page.setDefaultTimeout(240_000);
    await page.goto(`http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600_000 });
    for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
    const zur = page.getByText(/Zur (Battle )?Arena/i).first();
    await zur.waitFor({ state: "visible", timeout: 180_000 }).catch(() => console.log("kein Zur-Arena-Knopf"));
    await zur.click().catch(() => undefined);
    await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 240_000 }).catch(() => console.log("kein HUD"));
    await page.waitForTimeout(2500);
    const st = page.getByTestId("arena-vorstellung-start");
    if (await st.isVisible().catch(() => false)) { await st.click().catch(() => undefined); await page.waitForTimeout(2500); }
    await page.evaluate(() => {
      const spd = document.getElementById("spd") || document.getElementById("mdffaSpeedBtn");
      for (let i = 0; i < 3 && spd && !/4/.test(spd.textContent || ""); i += 1) spd.click();
      const play = document.getElementById("play") || document.getElementById("mdffaStart");
      if (play && !/Pause/i.test(play.textContent || "")) play.click();
    });
    await page.waitForTimeout(WARTE);
    // Pause, damit beide Blätter denselben Stand zeigen
    await page.evaluate(() => { const play = document.getElementById("play"); if (play && /Pause/i.test(play.textContent || "")) play.click(); });
    for (const [w, h] of VPS) {
      await page.setViewportSize({ width: w, height: h });
      for (const [taste, name] of [["1", "spieltag"], ["2", "tabelle"], ["3", "leistung"]]) {
        await page.mouse.move(2, 2);
        await page.keyboard.press(taste);
        await page.waitForTimeout(1200);
        await page.screenshot({ path: path.join(OUT, `${d}-${name}-${w}.png`) });
        await page.keyboard.press(taste);
        await page.waitForTimeout(400);
      }
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
