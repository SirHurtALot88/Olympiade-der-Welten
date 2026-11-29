import { chromium } from "@playwright/test";
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args: ["--disable-dev-shm-usage", "--disable-gpu"] });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, colorScheme: "dark" });
const page = await ctx.newPage();
await page.goto("http://localhost:3231/foundation?view=matchday-arena&saveId=new-game-1795114260527-nzr0z9", { waitUntil: "domcontentloaded", timeout: 300000 });
await page.waitForTimeout(8000);
await page.getByText("Taktik öffnen").first().click();
await page.waitForTimeout(6000);
const liste = async (n: string) => console.log(n, JSON.stringify(await page.evaluate(() => Array.from(document.querySelectorAll("button")).map((e) => ((e.getAttribute("data-testid") || "") + ":" + (e as HTMLElement).innerText.trim().replace(/\s+/g, " ")).slice(0, 50)).filter((t) => !/^foundation-nav/.test(t)))));
await liste("A");
for (const t of [/Auffüllen D1/, /Auffüllen D2/]) {
  await page.getByRole("button", { name: t }).first().click().catch((e) => console.log("fehl", String(e).slice(0, 80)));
  await page.waitForTimeout(2500);
}
await page.screenshot({ path: "/tmp/claude-0/e3.png" });
await liste("B");
await browser.close();
