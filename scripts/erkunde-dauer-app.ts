import { chromium } from "@playwright/test";
const PORT = process.env.HUD_PORT ?? "3217";
async function main() {
  const browser = await chromium.launch({ args: ["--disable-dev-shm-usage", "--disable-gpu"], ...(process.env.HUD_CHROMIUM ? { executablePath: process.env.HUD_CHROMIUM } : {}) });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  const url = new URL("/foundation", `http://localhost:${PORT}`);
  url.searchParams.set("view", "matchday-arena");
  if (process.env.HUD_SAVE) url.searchParams.set("saveId", process.env.HUD_SAVE);
  if (process.env.HUD_TEAM) url.searchParams.set("team", process.env.HUD_TEAM);
  await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 600_000 });
  await page.waitForTimeout(15000);
  for (const name of [/^Erledigt$/, /^Später$/, /^Schließen$/, /^Verstanden$/]) {
    const b = page.getByRole("button", { name });
    if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined);
  }
  const zur = page.getByText(/Zur Battle Arena/).first();
  if (await zur.isVisible().catch(() => false)) await zur.click().catch(() => undefined);
  await page.waitForTimeout(5000);
  console.log("url", page.url());
  const sel = page.getByTestId("arena-discipline-select");
  console.log("select sichtbar", await sel.isVisible().catch(() => false));
  console.log(await sel.evaluate((s: HTMLSelectElement) => [...s.options].map((o) => o.value + "|" + o.textContent)).catch((e) => String(e)));
  await page.screenshot({ path: "/tmp/claude-0/erkunde.png" });
  console.log((await page.locator("body").innerText()).slice(0, 800));
  await browser.close();
}
void main();
