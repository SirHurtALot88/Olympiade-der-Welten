// Sichtpruefung Ausruestung Phase 2, Schritt 2 "Seiten" (06.12.): Reiter "Ausruesten" und Einsatzliste mit Ausruestung, App-Aufnahmen
// bei 1920x1080 und 2560x1440 auf einer Spielstand-Kopie (nie das Original; Teile vorher ins Lager legen, OLY_AUSRUESTUNG=attribute).
//   (AS_NUR=einsatz: nur die Einsatzliste)
//   AS_SAVE=<saveId> AS_TEAM=D-P AS_PORT=3187 flock -w 600 /tmp/oly-aufnahme.lock timeout 900 node scripts/ausruestung-seiten-aufnahmen.mjs <ausgabeOrdner>
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
const PORT = process.env.AS_PORT || "3187";
const SAVE = process.env.AS_SAVE;
const TEAM = process.env.AS_TEAM || "D-P";
const PRE = process.env.AS_PRE || "app";
const OUT = path.resolve(process.argv[2] || "docs/design/ausruestung-phase2-seiten-06-12");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
const messe = (page) =>
  page.evaluate(() => {
    const se = document.scrollingElement;
    const abgeschnitten = [...document.querySelectorAll(".rr *, .elm *")]
      .filter((e) => e.children.length === 0 && e.textContent && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).textOverflow !== "ellipsis")
      .slice(0, 6)
      .map((e) => `${e.className || e.tagName}:${e.textContent.slice(0, 30)}`);
    return { seite: [se.scrollWidth, se.scrollHeight, innerWidth, innerHeight], abgeschnitten };
  });
try {
  for (const [w, h] of (process.env.AS_VPS || "1920x1080,2560x1440").split(",").map((x) => x.split("x").map(Number))) {
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, colorScheme: "dark" })).newPage();
    page.setDefaultTimeout(240000);
    if (process.env.AS_NUR !== "einsatz") {
    // --- Reiter Ausruesten ---
    await page.goto(`http://localhost:${PORT}/foundation?view=ausruestung&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
    await page.getByTestId("ausruestung-modern").waitFor({ state: "visible", timeout: 300000 });
    if (await page.getByTestId("kiste-blatt").isVisible().catch(() => false)) {
      await page.getByTestId("fund-0").click();
      await page.getByTestId("kiste-blatt").waitFor({ state: "hidden", timeout: 60000 });
    }
    await page.getByTestId("ausruestung-modern").locator("button", { hasText: "Ausrüsten" }).first().click();
    await page.getByTestId("ausruesten-ansicht").waitFor({ state: "visible" });
    await page.waitForTimeout(1500);
    console.log(w, "ausruesten", JSON.stringify(await messe(page)));
    await page.screenshot({ path: path.join(OUT, `${PRE}-ausruesten-${w}x${h}.png`) });
    // Vorschau: das erste Teil im Lager anklicken
    await page.locator('[data-testid^="lager-"]').first().click({ timeout: 20000 }).catch(() => console.log(w, "kein Teil im Lager (schon ausgeruestet)"));
    await page.waitForTimeout(800);
    console.log(w, "vorschau", JSON.stringify(await messe(page)));
    await page.screenshot({ path: path.join(OUT, `${PRE}-ausruesten-vorschau-${w}x${h}.png`) });
    // Anlegen, danach Auto
    if (await page.getByTestId("knopf-anlegen").isEnabled().catch(() => false)) {
      await page.getByTestId("knopf-anlegen").click();
      await page.getByTestId("meldung").waitFor({ state: "visible", timeout: 120000 }).catch(() => {});
      await page.waitForTimeout(1500);
    }
    if (await page.getByTestId("knopf-auto").isEnabled().catch(() => false)) {
      await page.getByTestId("knopf-auto").click();
      await page.waitForTimeout(6000);
    }
    await page.screenshot({ path: path.join(OUT, `${PRE}-ausruesten-nach-auto-${w}x${h}.png`) });
    }
    // --- Einsatzliste ---
    await page.goto(`http://localhost:${PORT}/foundation?view=lineup&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
    await page.getByTestId("lineup-modern").waitFor({ state: "visible", timeout: 300000 });
    await page.waitForTimeout(3000);
    // Plaetze fuellen (Auffuellen), dann den ersten besetzten Platz anklicken
    const fuell = page.getByRole("button", { name: /Lücken füllen/ }).first();
    if (await fuell.isEnabled().catch(() => false)) {
      await fuell.click();
      await page.waitForTimeout(4000);
    }
    const slot = page.locator(".elm-slot").first();
    if (await slot.isVisible().catch(() => false)) await slot.click();
    await page.waitForTimeout(1500);
    console.log(w, "einsatz", JSON.stringify(await messe(page)));
    await page.screenshot({ path: path.join(OUT, `${PRE}-einsatz-${w}x${h}.png`) });
    const tab = page.getByTestId("elm-tab-ausruestung");
    if (await tab.isVisible().catch(() => false)) {
      await tab.click();
      await page.waitForTimeout(1200);
      await page.screenshot({ path: path.join(OUT, `${PRE}-einsatz-rechnung-${w}x${h}.png`) });
    } else {
      console.log(w, "Kontext-Tab nicht sichtbar (Blatt?)");
    }
    await page.context().close();
  }
} finally {
  await browser.close();
}
