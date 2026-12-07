// SICHTPRUEFUNG KAPITAEN NEU (07.12., docs/design/kapitaen-bau-07-12.md): Reiter „Kapitän“, Dialog „Kapitän wählen“ (Vision, Seraphene,
// ganzer Kader nach Härte mit Devlish) und Kapitäns-Moment in der Arena-Vorstellung, je 1920x1080 und 2560x1440, auf einer Spielstand-KOPIE
// mit vorgezogenem Stempel `kapitaensProfil: profil`. Prueft je Bild Seitenscroll und abgeschnittenen Text.
//   KA_SAVE=<saveId> KA_TEAM=D-P KA_PORT=3391 KA_TEILE=kachel,wahl,moment flock -w 1800 /tmp/oly-aufnahme.lock timeout 1800 node scripts/kapitaen-aufnahmen.mjs <ordner>
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

const PORT = process.env.KA_PORT || "3391";
const SAVE = process.env.KA_SAVE;
const TEAM = process.env.KA_TEAM || "D-P";
const PRE = process.env.KA_PRE || "app";
const TEILE = new Set((process.env.KA_TEILE || "kachel,wahl,moment").split(","));
const OUT = path.resolve(process.argv[2] || "docs/design/kapitaen-bau-07-12");
const VPS = (process.env.KA_VPS || "1920x1080,2560x1440").split(",").map((x) => x.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });

const messe = (page, wurzel) =>
  page.evaluate((sel) => {
    const se = document.scrollingElement;
    const box = document.querySelector(sel);
    const abgeschnitten = box
      ? [...box.querySelectorAll("*")]
          .filter((e) => e.children.length === 0 && e.textContent && e.textContent.trim() && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== "visible")
          .slice(0, 8)
          .map((e) => `${(e.className || e.tagName).toString().slice(0, 30)}:${e.textContent.slice(0, 40)}`)
      : ["(Wurzel fehlt)"];
    const ueber = box
      ? [...box.querySelectorAll(".kpt-tafel, .kpt-detail, .kpt-liste, .bauch")].filter((e) => e.scrollHeight > e.clientHeight + 2).map((e) => `${e.className}: ${e.scrollHeight}>${e.clientHeight}`)
      : [];
    return { seite: [se.scrollWidth, se.scrollHeight, innerWidth, innerHeight], seitenscroll: se.scrollWidth > innerWidth + 1 || se.scrollHeight > innerHeight + 1, abgeschnitten, ueber };
  }, wurzel);

try {
  for (const [w, h] of VPS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
    const page = await ctx.newPage();
    page.setDefaultTimeout(240_000);
    page.on("pageerror", (e) => console.log(w, "pageerror", String(e).slice(0, 200)));
    if (TEILE.has("kachel") || TEILE.has("wahl")) {
      await page.goto(`http://localhost:${PORT}/foundation?view=teams&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600_000 });
      await page.getByTestId("team-modern").waitFor({ state: "visible", timeout: 300_000 });
      await page.getByTestId("team-kopf").getByRole("button", { name: "Kapitän", exact: true }).click();
      await page.getByTestId("team-kapitaen").waitFor({ state: "visible", timeout: 120_000 });
      await page.waitForTimeout(2000);
      console.log(w, "kachel", JSON.stringify(await messe(page, "[data-testid=team-kapitaen]")));
      await page.screenshot({ path: path.join(OUT, `${PRE}-kachel-${w}x${h}.png`) });
    }
    if (TEILE.has("wahl")) {
      await page.getByTestId("team-kapitaen-kachel-wechseln").click();
      await page.getByTestId("kapitaen-wahl").waitFor({ state: "visible" });
      await page.waitForTimeout(1200);
      console.log(w, "wahl", JSON.stringify(await messe(page, "[data-testid=kapitaen-wahl]")));
      await page.screenshot({ path: path.join(OUT, `${PRE}-wahl-${w}x${h}.png`) });
      await page.getByTestId("kapitaen-wahl-zeile").filter({ hasText: "Seraphene" }).first().click();
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(OUT, `${PRE}-wahl-seraphene-${w}x${h}.png`) });
      await page.getByTestId("kapitaen-wahl-alle").click();
      await page.getByTestId("kapitaen-wahl-tabelle").getByRole("button", { name: "Härte", exact: true }).click();
      await page.getByTestId("kapitaen-wahl-zeile").filter({ hasText: "Devlish" }).first().click();
      await page.waitForTimeout(600);
      console.log(w, "wahl-kader", JSON.stringify(await messe(page, "[data-testid=kapitaen-wahl]")));
      await page.screenshot({ path: path.join(OUT, `${PRE}-wahl-kader-devlish-${w}x${h}.png`) });
      await page.mouse.click(4, 4);
      await page.waitForTimeout(400);
    }
    if (TEILE.has("moment")) {
      await page.goto(`http://localhost:${PORT}/foundation?view=matchdayArena&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600_000 });
      await page.getByTestId("arena-vorstellung").waitFor({ state: "visible", timeout: 300_000 });
      await page.waitForTimeout(2500);
      const moment = await page.getByTestId("arena-kapitaens-moment").isVisible().catch(() => false);
      console.log(w, "moment sichtbar", moment, JSON.stringify(await messe(page, "[data-testid=arena-vorstellung]")));
      await page.screenshot({ path: path.join(OUT, `${PRE}-moment-${w}x${h}.png`) });
      // Aufschluesselung eines eigenen Spielers mit dem Schritt „Binde“
      const knoepfe = page.getByTestId("arena-wert-knopf");
      const n = await knoepfe.count();
      for (let i = 0; i < n; i++) {
        await knoepfe.nth(i).click({ timeout: 10_000 }).catch(() => undefined);
        await page.waitForTimeout(400);
        const pop = page.locator(".aw-pop").first();
        if (!(await pop.isVisible().catch(() => false))) continue;
        if (/Binde/.test(await pop.innerText().catch(() => ""))) {
          await page.mouse.move(w - 4, h - 4);
          await page.screenshot({ path: path.join(OUT, `${PRE}-arena-binde-${w}x${h}.png`) });
          console.log(w, "Aufschluesselung mit Binde, Knopf", i);
          break;
        }
        await page.mouse.click(w - 4, Math.round(h / 2)).catch(() => undefined);
      }
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
