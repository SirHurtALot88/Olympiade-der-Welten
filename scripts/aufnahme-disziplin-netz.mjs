// Sichtprüfung Disziplin-Netz im Spielerprofil (20.12.): Balken, Netz, Vergleich und Nebel bei 1920x1080 und 2560x1440 am Abbild-Stand.
//   DN_SAVE=<saveId> DN_PORT=3297 DN_EIGEN=<spielerId> DN_GEGNER=<spielerId> DN_FREMD=<spielerId> flock /tmp/oly-aufnahme.lock node scripts/aufnahme-disziplin-netz.mjs <ausgabeOrdner>
import { createRequire } from "node:module";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const PORT = process.env.DN_PORT || "3297";
const SAVE = process.env.DN_SAVE;
const EIGEN = process.env.DN_EIGEN;
const GEGNER = process.env.DN_GEGNER;
const FREMD = process.env.DN_FREMD;
const OUT = path.resolve(process.argv[2] || "/tmp/disziplin-netz");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
const NAMEN = { [EIGEN]: process.env.DN_EIGEN_NAME, [GEGNER]: process.env.DN_GEGNER_NAME, [FREMD]: process.env.DN_FREMD_NAME };
// Das Profil öffnet sich nur über die Spielerliste: suchen, Zeile anklicken, im Kurzprofil „ganzes Profil“.
async function oeffneProfil(page, id) {
  await page.goto(`http://localhost:${PORT}/foundation?view=players&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
  await page.getByTestId("spieler-suche").fill(NAMEN[id] ?? id);
  const zeile = page.locator(`[data-testid=spieler-zeile][data-player-id="${id}"]`);
  if (!(await zeile.first().waitFor({ timeout: 15000 }).then(() => true, () => false))) {
    await page.getByTestId("spieler-umfang-alle").click(); await page.getByTestId("spieler-suche").fill(NAMEN[id] ?? id);
    await zeile.first().waitFor();
  }
  await zeile.first().click();
  await page.getByTestId("spielerkurzprofil-ganzes-profil").click();
  await page.getByTestId("spielerprofil-seite").waitFor();
  await page.waitForTimeout(2500);
}
try {
  for (const [w, h] of [[1920, 1080], [2560, 1440]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: "dark" });
    const page = await ctx.newPage();
    page.setDefaultTimeout(240000);
    const kachel = () => page.getByTestId("spielerprofil-disziplinen-saeulen");
    const bild = async (name) => { await page.waitForTimeout(800); await kachel().screenshot({ path: path.join(OUT, `${name}-kachel-${w}.png`) }); await page.screenshot({ path: path.join(OUT, `${name}-seite-${w}.png`) }); };
    // Ein Blick auf den späteren Gegner, damit er unter „Zuletzt angesehen“ steht.
    if (GEGNER) await oeffneProfil(page, GEGNER);
    await oeffneProfil(page, EIGEN);
    await page.mouse.move(w - 5, h - 5);
    await bild("1-balken");
    await page.getByTestId("spielerprofil-disziplinen-netz").click();
    await page.mouse.move(w - 5, h - 5);
    await bild("2-netz");
    const mass = await page.evaluate(() => {
      const k = document.querySelector("[data-testid=spielerprofil-disziplinen-saeulen]");
      const n = document.querySelector("[data-testid=spielerprofil-netz]");
      const r = (e) => (e ? (({ x, y, width, height }) => [x, y, width, height].map((v) => Math.round(v)))(e.getBoundingClientRect()) : null);
      const ueber = [...document.querySelectorAll(".sps-nz__ecke, .sps-nz__glied")].filter((e) => { const a = e.getBoundingClientRect(), b = k.getBoundingClientRect(); return a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1; }).length;
      return { kachel: r(k), netz: r(n), ausserhalb: ueber, seitenScroll: [document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight] };
    });
    console.log(w, JSON.stringify(mass));
    await page.getByTestId("netz-ecke-fuehrung").hover();
    await bild("3-ecke-gewaehlt");
    await page.getByTestId("netz-ecke-fuehrung").click();
    await page.getByTestId("netz-vergleichen").click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, `4-auswahl-seite-${w}.png`) });
    if (GEGNER) {
      await page.getByTestId(`netz-gegner-${GEGNER}`).click();
      await page.mouse.move(w - 5, h - 5);
      await bild("5-vergleich");
    }
    if (FREMD) {
      await oeffneProfil(page, FREMD);
      await page.mouse.move(w - 5, h - 5);
      await bild("6-nebel");
      console.log(w, "nebel:", await page.getByTestId("spielerprofil-netz").getAttribute("data-nebel"));
      await page.getByTestId("netz-vergleichen").click();
      await page.getByTestId(`netz-gegner-${EIGEN}`).click();
      await page.mouse.move(w - 5, h - 5);
      await bild("7-nebel-vergleich");
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
