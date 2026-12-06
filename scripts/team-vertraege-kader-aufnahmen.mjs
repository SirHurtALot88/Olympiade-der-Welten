// Sichtpruefung Team › Kader und Team › Vertraege (06.12.), Spielstand-KOPIE, dev-Server mit OLY_APP_SQLITE_PATH auf die Kopie.
//   TS_SAVE=<saveId> TS_TEAM=D-P TS_PORT=3297 TS_VPS=1920x1080,2560x1440 TS_URSACHE=1 \
//   flock /tmp/oly-aufnahme.lock node scripts/team-vertraege-kader-aufnahmen.mjs <ausgabeOrdner> <praefix>
// TS_URSACHE=1 haengt der ersten Laufzeit-Marke die alte Kollisionsklasse `aus` an (Ausruestung-Wurzelklasse) und nimmt das Bild der Ursache auf.
import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
const PORT = process.env.TS_PORT || "3297";
const SAVE = process.env.TS_SAVE;
const TEAM = process.env.TS_TEAM || "D-P";
const OUT = path.resolve(process.argv[2] || "docs/design/team-vertraege-kader-06-12");
const PRE = process.argv[3] || "nachher";
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
try {
  for (const [w, h] of (process.env.TS_VPS || "1920x1080,2560x1440").split(",").map((x) => x.split("x").map(Number))) {
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, colorScheme: "dark" })).newPage();
    page.setDefaultTimeout(240000);
    await page.goto(`http://localhost:${PORT}/foundation?view=teams&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
    for (const tab of ["roster", "contracts"]) {
      await page.getByTestId("team-modern").waitFor({ state: "visible", timeout: 300000 });
      await page.getByTestId(`team-reiter-${tab}`).click();
      await page.waitForTimeout(3000);
      const m = await page.evaluate(() => {
        const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
        return {
          seitenScroll: [document.scrollingElement.scrollWidth - innerWidth, document.scrollingElement.scrollHeight - innerHeight],
          tsm: r(".tsm"),
          raster: r("[data-testid=team-kartenraster]"),
          frei: r(".tsm-hk.frei"),
          lageText: document.querySelector("[data-testid=team-frei-lage]")?.textContent ?? null,
          lz: [...document.querySelectorAll(".tsv-lz")].map((e) => Math.round(e.getBoundingClientRect().height)).slice(0, 12),
          zeilen: document.querySelectorAll("[data-testid=team-vertrag-zeile]").length,
          zeilenHoehe: r("[data-testid=team-vertrag-zeile]"),
        };
      });
      console.log(PRE, tab, w, JSON.stringify(m));
      await page.screenshot({ path: path.join(OUT, `${PRE}-${tab === "roster" ? "kader" : "vertraege"}-${w}.png`) });
      if (tab === "contracts" && process.env.TS_URSACHE === "1") {
        // Die Ausruestung-CSS ist im Produktions-Bundle global; im dev-Server nur nach Besuch der Seite. Hier von Hand zugeladen.
        await page.addStyleTag({ content: readFileSync("app/foundation/ausruestung/ausruestung-modern.css", "utf8") });
        const hoehe = await page.evaluate(() => { const e = document.querySelector(".tsv-lz"); e.classList.add("aus"); return Math.round(e.getBoundingClientRect().height); });
        console.log("URSACHE: Laufzeit-Marke mit Klasse aus, Hoehe", hoehe, "px");
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(OUT, `ursache-vertraege-aus-klasse-${w}.png`) });
        await page.evaluate(() => document.querySelector(".tsv-lz").classList.remove("aus"));
      }
    }
  }
} finally {
  await browser.close();
}
