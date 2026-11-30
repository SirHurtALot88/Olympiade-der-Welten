import { chromium } from "playwright";
const PORT = process.env.HUD_PORT ?? "3111";
const url = `http://localhost:${PORT}/foundation?view=matchday-arena&saveId=new-game-1795114260527-nzr0z9&team=D-P`;
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args: ["--disable-dev-shm-usage", "--disable-gpu"] });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: "dark" });
const page = await ctx.newPage();
await page.goto(url, { waitUntil: "domcontentloaded", timeout: 600000 });
await page.waitForTimeout(4000);
for (let i = 0; i < 12; i++) {
  const t = await page.evaluate(() => Array.from(document.querySelectorAll("button,a")).map((b) => (b.textContent || "").trim()).filter((x) => /weiter|taktik|start|anpfiff|ki/i.test(x)).slice(0, 12));
  const cv = await page.evaluate(() => !!document.getElementById("cv"));
  console.log(i, "cv", cv, JSON.stringify(t));
  if (cv) break;
  const weiter = page.getByRole("button", { name: /weiter/i }).first();
  if (await weiter.isVisible().catch(() => false)) { await weiter.click().catch((e) => console.log("klick", String(e).slice(0, 80))); }
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `/tmp/tk-weiter-${i}.png` });
}
await browser.close();
