// Aufnahme der neuen Jolia-Figur in der ECHTEN App (Prod-Build, kein Dev-Server) bei 1920x1080, Mini-DM, Team D-P.
// Spielstand: Kopie mit arena-vorbereiten.ts vorbereitet. Server vorher starten (siehe app-aufnahme.sh).
//   node docs/design/figur-jolia-eclair-07-12/app-aufnahme.mjs <port> <saveId> <team> <ausgabeOrdner>
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const [PORT, SAVE, TEAM, OUT] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
const protokoll = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(240_000);
  page.on("pageerror", (e) => protokoll.push("pageerror " + String(e).slice(0, 200)));
  const bild = async (name) => { await page.mouse.move(2, 2); await page.screenshot({ path: path.join(OUT, name) }); console.log("Bild", name); };
  await page.goto(`http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600_000 });
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
  const zur = page.getByText(/Zur (Battle )?Arena/i).first();
  await zur.waitFor({ state: "visible", timeout: 180_000 }).catch(() => console.log("kein Zur-Arena-Knopf"));
  await zur.click().catch(() => undefined);
  await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 240_000 }).catch(() => console.log("kein HUD"));
  await page.waitForTimeout(4000);
  const stand = await page.evaluate(() => (window.__arena && window.__arena.figurenStand ? window.__arena.figurenStand() : null)).catch(() => null);
  protokoll.push("figurenStand " + JSON.stringify(stand));
  await bild("jolia-app-1920-1-bereit.png");
  const st = page.getByTestId("arena-vorstellung-start");
  if (await st.isVisible().catch(() => false)) { await st.click().catch(() => undefined); await page.waitForTimeout(2500); }
  // Mini-DM: Rundenschau, "Erste Runde aufdecken" startet Runde 1; die Runden laufen dann von selbst weiter.
  // Jolia kaempft in Runde 3 (Platz 2, Trick Fighter).
  await page.evaluate(() => {
    const play = document.getElementById("mdffaStart") || document.getElementById("play");
    if (play) play.click();
  });
  // Runde 3 beginnt gut 12 s nach dem Klick und dauert rund 5 s: dort dicht aufnehmen.
  await page.waitForTimeout(Number(process.env.JA_VORLAUF_MS || 11000));
  // Dicht als JPEG (schneller als PNG), damit Jolias kurzer Auftritt mit Angriff getroffen wird.
  const t0 = Date.now();
  for (let i = 2; i <= 70; i += 1) {
    await page.mouse.move(2, 2);
    await page.screenshot({ path: path.join(OUT, `jolia-app-1920-${String(i).padStart(2, "0")}-lauf.jpg`), type: "jpeg", quality: 92 });
    protokoll.push(`bild ${i} ${Date.now() - t0} ms`);
  }
  await ctx.close();
} finally {
  await browser.close();
  writeFileSync(path.join(OUT, "app-aufnahme-protokoll.txt"), protokoll.join("\n") + "\n");
}
