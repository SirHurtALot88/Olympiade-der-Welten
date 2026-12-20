// AUFNAHME ZEITFAHREN HUD RUNDE 3 (19.12.): Standbilder aus der echten App (Testansicht ?view=battleArena, ohne Login) mit dem React-HUD, 1920x1080.
//   Bilder: start (Pulk mit Schildern, Gruppenleiste), tabelle (Regie-Gesamttabelle am Rand, sobald die Regie sie zeigt), mitte (Rennen mit Hoehenprofil).
// Voraussetzung: Produktions-Build laeuft (OLY_APP_SQLITE_PATH=<leere oder Kopie>, PORT=3217). Aufruf:
//   AV_PORT=3217 flock /tmp/oly-aufnahme.lock node scripts/aufnahme-zeitfahren-hud-r3.mjs <ordner> [--saat=7] [--gebiet=hoellenschlund] [--etappe=feld|zeitfahren]
// Reine Anzeige und Werkzeug: keine Wertung, kein Spielstand (der Rundfahrt-Satz kommt ueber den Messhebel zeitfahrenRundfahrt im Browser).
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const OUT = path.resolve(args.find((a) => !a.startsWith("--")) || "/tmp/hud-r3");
const PORT = process.env.AV_PORT || "3217";
const SAAT = Number(flag("saat", "7")), GEBIET = flag("gebiet", "hoellenschlund"), ART = flag("etappe", "feld");
const KULISSE = { hoellenschlund: "etappe-vulkan", frostpass: "bergzeitfahren-alpen", wuestenpfad: "wueste-hitze", moorwald: "etappe-mittelgebirge" }[GEBIET];
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium"].find(existsSync);
const bericht = { saat: SAAT, gebiet: GEBIET, art: ART, bilder: [], konsole: [] };
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on("pageerror", (e) => bericht.konsole.push("pageerror: " + e.message));
  await page.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await page.goto(`http://localhost:${PORT}/foundation?view=battleArena`, { waitUntil: "domcontentloaded", timeout: 600000 });
  await page.getByRole("button", { name: /^Time-Trial/i }).first().click({ timeout: 120000 });
  await page.waitForFunction(() => window.__arena && window.__arena.zfProbe, null, { timeout: 120000 });
  const satz = ART === "feld"
    ? [{ art: "feld", typ: "klassisch", gebiet: GEBIET, modus: "team" }, { art: "zeitfahren", typ: "flach", gebiet: "wuestenpfad", modus: "team" }, { art: "feld", typ: "kopfstein", gebiet: "moorwald", modus: "team" }]
    : [{ art: "zeitfahren", typ: "klassisch", gebiet: GEBIET, modus: "team" }, { art: "feld", typ: "flach", gebiet: "frostpass", modus: "team" }, { art: "feld", typ: "kopfstein", gebiet: "moorwald", modus: "team" }];
  await page.evaluate((a) => { const A = window.__arena; A.bahnKontakt("neu"); A.zeitfahrenRundfahrt(a.satz); A.kulisseQa(a.kulisse); A.saatQa(a.saat); }, { satz, kulisse: KULISSE, saat: SAAT });
  await page.evaluate(() => window.__arena.setDisc("time-trial"));
  await page.locator("button.tab", { hasText: /^Arena$/ }).first().click().catch(() => undefined);
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__arena.zfAnsicht("iso"));
  await page.evaluate((w) => window.__arena.zfIsoWelt(w), GEBIET);
  await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
  await page.evaluate(() => { const s = document.getElementById("spd"); if (s) { s.click(); s.click(); } });
  const cdp = await ctx.newCDPSession(page);
  const knips = async (name, was) => {
    await page.evaluate(() => document.getElementById("play")?.click());   // Pause
    await page.mouse.move(2, 2); await page.waitForTimeout(400);
    const r = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 88 });
    const { writeFileSync: w } = await import("node:fs"); w(path.join(OUT, `${name}.jpg`), Buffer.from(r.data, "base64"));
    const s = await LIES(); bericht.bilder.push({ datei: `${name}.jpg`, was, rennT: s.rennT });
    await page.evaluate(() => document.getElementById("play")?.click());   // weiter
  };
  const LIES = () => page.evaluate(() => { const p = window.__arena.zfProbe(), h = window.__arena.hudErlebnis(); const el = document.querySelector('[data-testid="arena-zf-tabelle-auto"]'); const sichtbar = !!el && getComputedStyle(el).visibility !== "hidden" && el.getBoundingClientRect().height > 40;
    return { rennT: p.rennT, done: p.done, etappe: h.zf && h.zf.rundfahrt ? h.zf.rundfahrt.etappe : null, tab: sichtbar }; });
  const t0 = Date.now(), fertig = new Set();
  while (Date.now() - t0 < 420000) {
    await page.waitForTimeout(150);
    const s = await LIES();
    if (s.done) break;
    if (!fertig.has("start") && s.rennT > 0.6) { fertig.add("start"); await knips("start", "Start: Pulk mit Schildern, Gruppenleiste, Profil"); }
    if (!fertig.has("tabelle") && s.tab) { await page.waitForTimeout(500); fertig.add("tabelle"); await knips("tabelle", "Regie zeigt die Gesamttabelle (Leiste am Rand)"); }
    if (!fertig.has("mitte") && s.rennT > 12) { fertig.add("mitte"); await knips("mitte", "Rennen laeuft, Profil unten"); }
    if (fertig.size === 3) break;
  }
  // In der Testansicht (12 Fahrer) zeigt die Regie die Tabelle selten: dann die Leistungs-Tabelle (Taste 3) als Klon in die Regie-Leiste setzen (gleiche Klassen, gleiches CSS).
  if (!fertig.has("tabelle")) {
    const html = await page.evaluate(async () => { document.getElementById("play")?.click(); return null; });
    await page.keyboard.press("3"); await page.waitForTimeout(1200);
    const klon = await page.evaluate(() => document.querySelector('[data-testid="arena-zf-tabelle"]')?.outerHTML ?? null);
    await page.keyboard.press("Escape"); await page.waitForTimeout(600);
    if (klon) {
      await page.evaluate((h) => { const d = document.createElement("div"); d.className = "hud zftab auto glas"; d.setAttribute("data-testid", "arena-zf-tabelle-auto"); d.style.visibility = "visible"; d.innerHTML = h; document.querySelector(".oly-hud-erlebnis").appendChild(d); }, klon);
      await page.mouse.move(2, 2); await page.waitForTimeout(500);
      const r = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 88 });
      writeFileSync(path.join(OUT, "tabelle.jpg"), Buffer.from(r.data, "base64"));
      bericht.bilder.push({ datei: "tabelle.jpg", was: "Regie-Tabelle als Leiste am Rand (Klon der Leistungs-Tabelle, weil die Regie sie im 12er-Feld selten zeigt)", rennT: (await LIES()).rennT });
      fertig.add("tabelle");
    }
    void html;
  }
  bericht.fertig = [...fertig];
} finally { await browser.close(); }
writeFileSync(path.join(OUT, "bericht.json"), JSON.stringify(bericht, null, 2));
console.log(JSON.stringify(bericht));
