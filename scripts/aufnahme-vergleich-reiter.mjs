// Sichtprüfung Reiter „Vergleich“ im Spielerprofil (20.12.) bei 1920x1080 und 2560x1440 am Abbild-Stand.
//   VR_SAVE=<saveId> VR_PORT=3297 VR_EIGEN=<spielerId> VR_GEGNER=<spielerId> VR_FREMD=<spielerId> flock /tmp/oly-aufnahme.lock node scripts/aufnahme-vergleich-reiter.mjs <ausgabeOrdner>
// Das Profil wird über die URL geöffnet (view=playerProfile&tab=compare&playerId=…); ein Blick auf den Gegner vorab füllt „Zuletzt angesehen“.
import { createRequire } from "node:module";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const PORT = process.env.VR_PORT || "3297";
const SAVE = process.env.VR_SAVE;
const EIGEN = process.env.VR_EIGEN;
const GEGNER = process.env.VR_GEGNER;
const FREMD = process.env.VR_FREMD;
const NUR_FREMD = process.env.VR_NUR_FREMD === "1";
const OUT = path.resolve(process.argv[2] || "/tmp/vergleich-reiter");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
const url = (id, tab) => `http://localhost:${PORT}/foundation?view=playerProfile&tab=${tab}&playerId=${id}${SAVE ? `&saveId=${SAVE}` : ""}`;
try {
  for (const [w, h] of [[1920, 1080], [2560, 1440]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: "dark" });
    const page = await ctx.newPage();
    page.setDefaultTimeout(240000);
    const bild = async (name) => { await page.mouse.move(w - 5, h - 5); await page.waitForTimeout(900); await page.screenshot({ path: path.join(OUT, `${name}-${w}.png`) }); };
    if (GEGNER) { await page.goto(url(GEGNER, "overview"), { waitUntil: "domcontentloaded", timeout: 600000 }); await page.getByTestId("spielerprofil-seite").waitFor(); await page.waitForTimeout(2500); }
    await page.goto(url(EIGEN, "compare"), { waitUntil: "domcontentloaded", timeout: 600000 });
    await page.getByTestId("spielerprofil-tab-vergleich").waitFor();
    await page.getByTestId("vergleich-listen").waitFor();
    await page.waitForTimeout(2500);
    if (NUR_FREMD) {
      if (!FREMD) throw new Error("VR_FREMD fehlt");
      await page.goto(url(FREMD, "compare"), { waitUntil: "domcontentloaded", timeout: 600000 });
      await page.getByTestId("vergleich-listen").waitFor();
      await page.waitForTimeout(2500);
      await bild("5-fremder-nebel");
      await page.getByTestId("vergleich-wahl").click();
      await page.getByTestId(`vergleich-gegner-${EIGEN}`).click();
      await page.waitForTimeout(3000);
      await bild("6-nebel-gegen-eigen");
      await ctx.close();
      continue;
    }
    await bild("1-vergleich");
    const mass = await page.evaluate(() => {
      const r = (e) => (e ? (({ x, y, width, height }) => [x, y, width, height].map((v) => Math.round(v)))(e.getBoundingClientRect()) : null);
      const tab = document.querySelector("[data-testid=spielerprofil-tab-vergleich]");
      const t = tab.getBoundingClientRect();
      const raus = [...tab.querySelectorAll(".vgl-ecke, .vgl-z, .vgl-tafel")].filter((e) => { const a = e.getBoundingClientRect(); return a.left < t.left - 1 || a.right > t.right + 1 || a.top < t.top - 1 || a.bottom > t.bottom + 1; }).map((e) => e.className + ":" + (e.dataset.zeile || e.dataset.testid || ""));
      const ueberlauf = [...tab.querySelectorAll(".vgl-tafel .spr-pb, .vgl-raster")].filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => e.className);
      return { tab: r(tab), kopf: r(tab.querySelector(".vgl-kopf")), netz: r(tab.querySelector(".vgl-netz")), ausserhalb: raus, ueberlauf, seitenScroll: [document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight], gegner: tab.dataset.gegner };
    });
    console.log(w, JSON.stringify(mass));
    await page.getByTestId("vergleich-ecke-fuehrung").hover();
    await bild("2-ecke-gewaehlt");
    await page.getByTestId("vergleich-wahl").click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, `3-auswahl-${w}.png`) });
    const vorher = page.url();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(800);
    console.log(w, "Escape schließt nur die Auswahl:", page.url() === vorher && (await page.getByTestId("vergleich-auswahl").count()) === 0);
    await page.getByTestId("vergleich-sortierung").first().click();
    await bild("4-sortiert");
    if (FREMD) {
      await page.goto(url(FREMD, "compare"), { waitUntil: "domcontentloaded", timeout: 600000 });
      await page.getByTestId("vergleich-listen").waitFor();
      await page.waitForTimeout(2500);
      await bild("5-fremder-nebel");
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
