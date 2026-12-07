// SICHTPRUEFUNG GEWICHTHEBEN "braucht X kg (Y Sinclair)" IN DER ECHTEN APP (07.12., docs/design/heben-kg-ticker-06-12.md, Abschnitt Bild).
// Arena auf einer Spielstand-Kopie, deren aktueller Spieltag ein gebuchtes Gewichtheben im Hantel-Format enthaelt. Ein Haken auf
// CanvasRenderingContext2D.fillText merkt sich Zeichentexte; sobald ein Text mit "braucht" gezeichnet wird, pausiert das Skript
// (Pause-Knopf der Arena) und nimmt die ganze Seite auf. Nur Kopien, nie der echte Store.
//   HB_SAVE=<saveId> HB_TEAM=D-P HB_PORT=3377 flock -w 900 /tmp/oly-aufnahme.lock timeout 900 node scripts/heben-kg-ticker-aufnahmen.mjs <ordner>
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

const PORT = process.env.HB_PORT || "3377";
const SAVE = process.env.HB_SAVE || "new-game-1795114260527-nzr0z9";
const TEAM = process.env.HB_TEAM || "D-P";
const OUT = path.resolve(process.argv[2] || "docs/design/heben-kg-ticker-06-12");
const VPS = (process.env.HB_VPS || "1920x1080").split(",").map((x) => x.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell"].find(existsSync);
const url = `http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`;

async function weg(page) {
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/, /^Schließen$/]) {
    const b = page.getByRole("dialog").getByRole("button", { name: n });
    if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined);
  }
}
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
try {
  for (const [w, h] of VPS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
    await ctx.addInitScript(() => {
      const f = CanvasRenderingContext2D.prototype.fillText;
      window.__texte = [];
      CanvasRenderingContext2D.prototype.fillText = function (t, ...r) {
        try {
          const s = String(t);
          if (/braucht|Sinclair|Team-Score/.test(s)) {
            if (!window.__texte.includes(s)) window.__texte.push(s);
            if (/braucht/.test(s)) window.__braucht = s;
          }
        } catch {}
        return f.call(this, t, ...r);
      };
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(240_000);
    const fehler = [];
    page.on("pageerror", (e) => fehler.push("pageerror: " + e.message.slice(0, 200)));
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 600_000 });
    await weg(page);
    // Vorraum der Arena: der Spieltag ist gebucht, "Zur Arena" oeffnet den Motor mit der ersten Disziplin (Gewichtheben).
    await page.getByRole("button", { name: /Zur Arena/i }).first().waitFor({ state: "visible", timeout: 200_000 });
    await page.getByRole("button", { name: /Zur Arena/i }).first().click();
    await page.locator("#play").waitFor({ state: "visible", timeout: 150_000 });
    await page.waitForTimeout(2500);
    console.log("  Auftakt-Knopf:", await page.locator("#play").textContent());
    await page.locator("#play").click();
    // Warten, bis "braucht" gezeichnet wurde (mitten im Wettkampf: im Stossen), dann pausieren.
    const t0 = Date.now();
    let gefunden = false;
    while (Date.now() - t0 < 420_000) {
      gefunden = await page.evaluate(() => Boolean(window.__braucht)).catch(() => false);
      if (gefunden) break;
      await page.waitForTimeout(250);
    }
    await page.evaluate(() => { const play = document.getElementById("play"); if (play && /Pause/i.test(play.textContent || "")) play.click(); });
    await page.waitForTimeout(600);
    const texte = await page.evaluate(() => ({ braucht: window.__braucht || null, alle: window.__texte }));
    console.log("  gefunden:", gefunden, JSON.stringify(texte));
    await page.mouse.move(w - 4, h - 4);
    await page.screenshot({ path: path.join(OUT, `app-heben-braucht-${w}.png`), timeout: 240_000 });
    console.log(`app-heben-braucht-${w}`);
    if (fehler.length) console.log("  Fehler:", JSON.stringify(fehler.slice(0, 5)));
    await ctx.close();
  }
} finally { await browser.close(); }
