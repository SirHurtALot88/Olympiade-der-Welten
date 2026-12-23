// Sichtprüfung Reiter „Vergleich“ im Spielerprofil (Neubau 23.12.) bei 1920x1080 und 1710x1112 am Abbild-Stand.
//   VR_SAVE=<saveId> VR_PORT=3297 VR_PROFIL=<spielerId> VR_B=<spielerId> [VR_C=<spielerId>] VR_NAME=drei [VR_HOVER=<disziplinId>] \
//     flock /tmp/oly-aufnahme.lock node scripts/aufnahme-vergleich-reiter.mjs <ausgabeOrdner>
// Das Profil wird über die URL geöffnet (view=playerProfile&tab=compare&playerId=…); B und C werden über die Auswahl im Reiter gewählt.
// Ausgegeben werden zusätzlich Seitenscroll, gekürzte Texte und Überlauf der Tafeln.
import { createRequire } from "node:module";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { VR_PORT: PORT = "3297", VR_SAVE: SAVE, VR_PROFIL: PROFIL, VR_B: B, VR_C: C, VR_NAME: NAME = "vergleich", VR_HOVER: HOVER } = process.env;
const OUT = path.resolve(process.argv[2] || "/tmp/vergleich-reiter");
mkdirSync(OUT, { recursive: true });
const fest = "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ ...(existsSync(fest) ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
const url = (id) => `http://localhost:${PORT}/foundation?view=playerProfile&tab=compare&playerId=${id}${SAVE ? `&saveId=${SAVE}` : ""}`;

async function waehle(page, karte, id) {
  await page.getByTestId(`vergleich-karte-${karte}`).getByTestId("vergleich-wahl").click();
  const name = id.replace(/^player-\d+-/, "").split("-")[0];
  await page.getByTestId("vergleich-suche").fill(name);
  await page.getByTestId(`vergleich-gegner-${id}`).click();
}

try {
  for (const [w, h] of [[1920, 1080], [1710, 1112]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: "dark" });
    const page = await ctx.newPage();
    page.setDefaultTimeout(240000);
    const fehler = [];
    page.on("pageerror", (e) => fehler.push(String(e)));
    await page.goto(url(PROFIL), { waitUntil: "domcontentloaded", timeout: 600000 });
    await page.getByTestId("vergleich-urteil").waitFor();
    if (B) {
      await waehle(page, "b", B);
      await page.locator(`[data-testid=spielerprofil-tab-vergleich][data-gegner="${B}"] [data-testid=vergleich-urteil]`).waitFor();
    }
    if (C) {
      const karte = (await page.getByTestId("vergleich-karte-c").count()) ? "c" : "frei";
      await waehle(page, karte, C);
      await page.getByTestId("vergleich-karte-c").waitFor();
    }
    await page.waitForTimeout(3000);
    await page.mouse.move(w - 3, h - 3);
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT, `${NAME}-${w}.png`) });
    const mass = await page.evaluate(() => {
      const tab = document.querySelector("[data-testid=spielerprofil-tab-vergleich]");
      const t = tab.getBoundingClientRect();
      const wer = (e) => `${e.closest("[data-testid]")?.dataset.testid}: ${e.textContent.trim().slice(0, 40)}`;
      const gekuerzt = [...tab.querySelectorAll("*")].filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && ["hidden", "clip"].includes(getComputedStyle(e).overflowX)).map(wer);
      const tafeln = [...tab.querySelectorAll(".vgl-tafel, .vgl-urteil, .vgl-karte, .vgl-dtab, .vgl-ptab")].filter((e) => e.scrollHeight > e.clientHeight + 1).map((e) => `${wer(e)} +${e.scrollHeight - e.clientHeight}px`);
      const ausserhalb = [...tab.querySelectorAll(".vgl-dz, .vgl-pz, .vgl-az, .vgl-uz, .vgl-wz, .vgl-tafel")].filter((e) => { const r = e.getBoundingClientRect(); const p = (e.closest(".vgl-tafel, .vgl-urteil") ?? tab).getBoundingClientRect(); return r.bottom > p.bottom + 1 || r.right > p.right + 1 || r.bottom > t.bottom + 1; }).map(wer);
      return { seite: [document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight], tab: [Math.round(t.width), Math.round(t.height), Math.round(t.bottom)], gekuerzt: gekuerzt.slice(0, 15), tafeln, ausserhalb: ausserhalb.slice(0, 10) };
    });
    console.log(w, JSON.stringify(mass), fehler.length ? fehler.slice(0, 3) : "");
    if (HOVER) {
      await page.getByTestId(`vergleich-disziplin-${HOVER}`).hover();
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(OUT, `${NAME}-hover-${w}.png`) });
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
