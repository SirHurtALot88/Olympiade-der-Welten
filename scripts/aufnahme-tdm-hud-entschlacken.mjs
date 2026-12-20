// AUFNAHME TDM-HUD ENTSCHLACKEN (20.12.): Standbilder aus der echten App (Testansicht ?view=battleArena, ohne Login) mit dem React-HUD, 1920x1080.
// Voraussetzung: App laeuft (npm run dev oder start), OLY_APP_SQLITE_PATH=<leere Datei>, Port in AV_PORT (Standard 3100). Aufruf:
//   AV_PORT=3100 node scripts/aufnahme-tdm-hud-entschlacken.mjs <ordner> [--name=vorher|nachher] [--je=3] [--abstand=12] [--hover] [--karte=links|rechts --nr=0]   (--hover: Maus auf der Rollen-Legende; --karte: Maus auf einer Spielerkarte, Hover-Karte)
// Bilder: <name>-1.png ... (Abstand in Sekunden Wandzeit bei Tempo 4x), dazu <name>-masse.json (Ueberlappung und Abstaende der HUD-Kaesten).
// Reine Anzeige und Werkzeug: keine Wertung, kein Spielstand.
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const OUT = path.resolve(args.find((a) => !a.startsWith("--")) || "/tmp/tdm-hud");
const NAME = flag("name", "nachher"), JE = Number(flag("je", "3")), ABSTAND = Number(flag("abstand", "12"));
const PORT = process.env.AV_PORT || "3100";
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
const masse = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  await page.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await page.goto(`http://localhost:${PORT}/foundation?view=battleArena`, { waitUntil: "domcontentloaded", timeout: 600000 });
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
  await page.getByRole("button", { name: /^TDM/i }).first().click({ timeout: 240000 });
  await page.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 240000 });
  await page.locator("button.tab", { hasText: /^Arena$/ }).first().click().catch(() => undefined);
  await page.waitForTimeout(1500);
  const start = page.getByRole("button", { name: /Kampf starten/i }).first();
  if (await start.isVisible().catch(() => false)) await start.click();
  await page.evaluate(() => { const s = document.getElementById("spd"); if (s) { s.click(); s.click(); } });
  const cdp = await ctx.newCDPSession(page);
  for (let i = 1; i <= JE; i++) {
    await page.waitForTimeout(ABSTAND * 1000);
    if (args.some((a) => a.startsWith("--karte"))) { const seite = flag("karte", "links"), nr = Number(flag("nr", "0")); const c = await page.locator(seite === "rechts" ? "a.sk[data-sp^='1|']" : "a.sk[data-sp^='0|']").nth(nr).boundingBox(); if (c) await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await page.waitForTimeout(400); console.log("karte", JSON.stringify(c), await page.evaluate((p) => { const e = document.elementFromPoint(p[0], p[1]); const h = document.querySelector(".bc-hk"); return { unter: e ? e.className + " | " + (e.closest("a.sk") ? "sk" : "nicht-sk") : null, hk: h ? [h.getBoundingClientRect().left, h.getBoundingClientRect().top, getComputedStyle(h).visibility] : null }; }, [c.x + c.width / 2, c.y + c.height / 2])); }
    else if (args.includes("--hover")) { const l = await page.locator(".kr-legende").first().boundingBox(); if (l) await page.mouse.move(l.x + 20, l.y + l.height / 2); await page.waitForTimeout(300); } else await page.mouse.move(2, 2);
    const r = await cdp.send("Page.captureScreenshot", { format: "png" });
    writeFileSync(path.join(OUT, `${NAME}-${i}.png`), Buffer.from(r.data, "base64"));
    masse.push(await page.evaluate(() => {
      const box = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return b.width < 2 ? null : [b.left, b.top, b.right, b.bottom].map(Math.round); };
      const cv = document.getElementById("cv");
      const k = ["[data-testid=arena-regie-feld]", "[data-testid=arena-regie-fenster]", "[data-testid=arena-regie-karte]", ".kr-legende", "#cv"].map((s) => [s, box(s)]);
      const ber = (a, b) => a && b && a[0] < b[2] - 1 && b[0] < a[2] - 1 && a[1] < b[3] - 1 && b[1] < a[3] - 1;
      const o = Object.fromEntries(k);
      return { kaesten: o, regieXKarte: ber(o["[data-testid=arena-regie-feld]"], o["[data-testid=arena-regie-karte]"]), fensterXKarte: ber(o["[data-testid=arena-regie-fenster]"], o["[data-testid=arena-regie-karte]"]), uhr: document.querySelector(".sb")?.textContent?.slice(0, 80) || null, cv: cv ? [cv.width, cv.height] : null, puste: document.querySelectorAll("[data-testid=arena-kampf-puste]").length };
    }));
  }
  writeFileSync(path.join(OUT, `${NAME}-masse.json`), JSON.stringify(masse, null, 1));
  console.log(JSON.stringify(masse, null, 1));
} finally { await browser.close(); }
