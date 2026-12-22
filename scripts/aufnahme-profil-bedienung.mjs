// Sichtprüfung „Spielerprofil und Bedienung“ (21.12.) bei 1920x1080 am Abbild-Stand.
//   PB_SAVE=<saveId> PB_PORT=3297 PB_EIGEN=<spielerId> PB_GEGNER=<spielerId> PB_NUR_ALT=1 node scripts/aufnahme-profil-bedienung.mjs <ausgabeOrdner> <vorher|nachher>
// „vorher“ macht nur die Bilder, die es auch im alten Stand gibt; „nachher“ zusätzlich Dropdown, Vergleich im Netz, Tooltip am Rand und Zurück.
import { createRequire } from "node:module";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const PORT = process.env.PB_PORT || "3297";
const SAVE = process.env.PB_SAVE;
const EIGEN = process.env.PB_EIGEN;
const GEGNER = process.env.PB_GEGNER;
const OUT = path.resolve(process.argv[2] || "/tmp/profil-bedienung");
const WAS = process.argv[3] || "nachher";
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
const url = (id, tab) => `http://localhost:${PORT}/foundation?view=playerProfile&tab=${tab}&playerId=${id}${SAVE ? `&saveId=${SAVE}` : ""}`;
try {
  const w = 1920, h = 1080;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(60000);
  const bild = async (name) => { await page.waitForTimeout(900); await page.screenshot({ path: path.join(OUT, `${WAS}-${name}-${w}.png`) }); };
  await page.goto(url(EIGEN, "overview"), { waitUntil: "domcontentloaded", timeout: 600000 });
  await page.getByTestId("spielerprofil-seite").waitFor();
  await page.getByTestId("spielerprofil-disziplinen-saeulen").waitFor();
  await page.waitForTimeout(2500);
  await page.mouse.move(w - 5, 300);
  await bild("1-uebersicht");
  const info = await page.evaluate(() => ({
    netz: !!document.querySelector("[data-testid=spielerprofil-netz]"),
    max: !!document.querySelector("[data-testid=spielerprofil-netz-max]"),
    skalaAn: [...document.querySelectorAll("[data-testid=spielerprofil-skala] button.is-an")].map((b) => b.textContent),
    schalterBreite: Math.round(document.querySelector("[data-testid=spielerprofil-disziplinen-schalter]")?.getBoundingClientRect().width ?? 0),
    kachelRechts: document.querySelector("[data-testid=spielerprofil-disziplinen-saeulen] .bc-tafel__kopf, [data-testid=spielerprofil-disziplinen-saeulen] header")?.textContent,
  }));
  console.log(WAS, JSON.stringify(info));
  if (WAS === "nachher") {
    await page.getByTestId("spielerprofil-vergleich-wahl").getByTestId("vergleich-wahl").click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, `${WAS}-2-dropdown-${w}.png`) });
    {
      await page.locator("[data-testid^=vergleich-gegner-]:not([data-testid=vergleich-gegner-keiner])").first().click();
      await page.waitForTimeout(3500);
      await page.mouse.move(w - 5, 300);
      await bild("3-netz-mit-vergleich");
      console.log("gegner-linie", await page.getByTestId("spielerprofil-netz-gegner").count(), "max-linie", await page.getByTestId("spielerprofil-netz-max").count());
    }
    // Hover-Karte ganz unten im Bild: ein Attribut-Kästchen der letzten Zeile
    const unten = page.locator("[data-testid=spielerprofil-attribute] .sps-az .wk").last();
    await unten.hover();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, `${WAS}-4-hover-unten-${w}.png`) });
    const karte = await page.evaluate(() => { const k = document.querySelector(".bc-hk"); if (!k) return null; const r = k.getBoundingClientRect(); return { oben: Math.round(r.top), unten: Math.round(r.bottom), links: Math.round(r.left), rechts: Math.round(r.right), fensterH: innerHeight }; });
    console.log("hover-karte", JSON.stringify(karte));
  }
  await page.goto(url(EIGEN, "development"), { waitUntil: "domcontentloaded", timeout: 600000 });
  await page.getByTestId("spielerprofil-tab-entwicklung").waitFor();
  await page.waitForTimeout(2500);
  await page.mouse.move(w - 5, h - 5);
  await bild("5-entwicklung");
  await ctx.close();
} finally {
  await browser.close();
}
