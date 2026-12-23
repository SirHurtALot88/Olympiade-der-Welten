// Sichtprüfung Spielerprofil, Reiter „Leistung“ (22.12.) am Abbild-Stand: drei Fenstergrößen, zwei Hover, fremder Spieler.
//   PL_SAVE=<saveId> PL_PORT=3377 PL_EIGEN=<spielerId> PL_FREMD=<spielerId> node scripts/aufnahme-profil-leistung-22-12.mjs <ausgabeOrdner>
// Meldet je Bild: Seitenscroll, scrollende Kästen und gekappten Text auf der Seite.
import { createRequire } from "node:module";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const PORT = process.env.PL_PORT || "3377";
const SAVE = process.env.PL_SAVE;
const EIGEN = process.env.PL_EIGEN;
const FREMD = process.env.PL_FREMD;
const NUR = (process.env.PL_NUR || "").split(",").filter(Boolean);
const OUT = path.resolve(process.argv[2] || "/tmp/profil-leistung");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
const url = (id) => `http://localhost:${PORT}/foundation?view=playerProfile&tab=performance&playerId=${id}${SAVE ? `&saveId=${SAVE}` : ""}`;

const pruefe = (page) =>
  page.evaluate(() => {
    const wurzel = document.querySelector("[data-testid=spielerprofil-tab-leistung]");
    const d = document.scrollingElement;
    const scroll = [...wurzel.querySelectorAll("*")].filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1).map((e) => `${e.className}:${e.scrollHeight - e.clientHeight}px`);
    const gekappt = [...wurzel.querySelectorAll("*")]
      .filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && /(hidden|clip)/.test(getComputedStyle(e).overflowX) && e.textContent.trim())
      .map((e) => `${e.className || e.tagName}:"${e.textContent.trim().slice(0, 40)}" +${e.scrollWidth - e.clientWidth}`);
    // Zellen, deren Inhalt über die eigene Spalte hinausragt (Überlappung mit dem Nachbarn).
    const ueber = [...wurzel.querySelectorAll("[role=cell], .spg-gk")]
      .filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1)
      .map((e) => `${e.closest("[data-testid]")?.dataset.testid}:"${e.textContent.trim().slice(0, 30)}" +${e.scrollWidth - e.clientWidth}`);
    const rect = wurzel.getBoundingClientRect();
    return { seite: `${d.scrollWidth}x${d.scrollHeight} (Fenster ${innerWidth}x${innerHeight})`, wurzel: `${Math.round(rect.top)}..${Math.round(rect.bottom)}`, scroll, gekappt: gekappt.slice(0, 20), ueber: ueber.slice(0, 20) };
  });

try {
  for (const [w, h] of [[1920, 1080], [2560, 1440], [1710, 1112]]) {
    if (NUR.length && !NUR.includes(String(w))) continue;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
    const page = await ctx.newPage();
    page.setDefaultTimeout(90000);
    const fehler = [];
    page.on("pageerror", (e) => fehler.push(String(e)));
    page.on("console", (m) => m.type() === "error" && fehler.push(m.text().slice(0, 200)));
    const oeffne = async (id) => {
      await page.goto(url(id), { waitUntil: "domcontentloaded", timeout: 600000 });
      await page.getByTestId("spielerprofil-tab-leistung").waitFor();
      await page.getByTestId("spielerprofil-einsatztabelle").waitFor();
      await page.waitForTimeout(3500);
      await page.mouse.move(w - 3, h - 3);
    };
    const bild = async (name) => {
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(OUT, `${name}-${w}.png`) });
      console.log(name, w, JSON.stringify(await pruefe(page)));
    };
    await oeffne(EIGEN);
    await bild("leistung");
    if (w === 1920) {
      const pp = page.getByTestId("spielerprofil-leistung-pp");
      await pp.nth((await pp.count()) - 1).hover();
      await bild("hover-pp");
      await page.mouse.move(w - 3, h - 3);
      await page.getByTestId("spielerprofil-kachel-erwartung").hover();
      await bild("hover-kachel");
      await page.mouse.move(w - 3, h - 3);
      await page.getByTestId("spielerprofil-leistung-grafik-form").click();
      await page.mouse.move(w - 3, h - 3);
      await bild("grafik-form");
      await page.getByTestId("spielerprofil-leistung-grafik-pp").click();
      await page.getByTestId("spielerprofil-leistung-sort-einsatz-pp").click();
      await page.mouse.move(w - 3, h - 3);
      await bild("sortiert-pp");
      if (FREMD) {
        await oeffne(FREMD);
        await bild("fremder-spieler");
      }
    }
    console.log("fehler", w, JSON.stringify(fehler.slice(0, 5)));
    await ctx.close();
  }
} finally {
  await browser.close();
}
