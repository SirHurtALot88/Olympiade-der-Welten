// AUFNAHME ZEITFAHREN EINBLENDER-SLOT (20.12., Abwandlung von aufnahme-zeitfahren-hud-r3.mjs) -- urspruenglich: RUNDE 3 (19.12.): Standbilder aus der echten App (Testansicht ?view=battleArena, ohne Login) mit dem React-HUD, 1920x1080.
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
  // Einblender-Slot (20.12.): Bilder, wenn Meldung der Engine und Regie-Einblender zugleich anstehen (gleichzeitig), nur die Meldung (meldung) oder nur der Einblender (einblender).
  const ZUSTAND = () => page.evaluate(() => {
    const c = document.querySelector("#bbugcallout"), h = window.__arena.hudErlebnis(), p = window.__arena.zfProbe();
    const meldung = !!c && !c.hidden && c.classList.contains("zu") && c.getBoundingClientRect().height > 4;
    const e = h.zf && h.zf.regie ? h.zf.regie.einb : null;
    const k = document.querySelector('[data-testid="arena-zf-einblender"]');
    const sichtbar = !!k && getComputedStyle(k).visibility !== "hidden" && k.getBoundingClientRect().height > 4;
    return { rennT: p.rennT, done: p.done, meldung, einb: !!e, einbArt: e ? e.art : null, einbSichtbar: sichtbar, kartenSichtbar: (meldung ? 1 : 0) + (sichtbar ? 1 : 0) };
  });
  let folge = 0; const t0 = Date.now(), fertig = new Set(); bericht.zustand = { gleichzeitigEngine: 0, hoechstensEine: 0, zweiKarten: 0, proben: 0 };
  while (Date.now() - t0 < 600000) {
    await page.waitForTimeout(120);
    const s = await ZUSTAND();
    if (s.done) break;
    bericht.zustand.proben++;
    if (s.meldung && s.einb) bericht.zustand.gleichzeitigEngine++;
    if (s.kartenSichtbar > 1) bericht.zustand.zweiKarten++; else bericht.zustand.hoechstensEine++;
    folge = s.meldung && s.einb ? folge + 1 : 0;
    if (!fertig.has("gleichzeitig") && folge >= 4) { fertig.add("gleichzeitig"); await knips("gleichzeitig", "Meldung der Engine und Regie-Einblender stehen zugleich an: " + JSON.stringify(s)); }
    if (!fertig.has("meldung") && s.meldung && !s.einb) { fertig.add("meldung"); await knips("meldung", "Nur die Meldung der Engine"); }
    if (!fertig.has("einblender") && !s.meldung && s.einbSichtbar) { fertig.add("einblender"); await knips("einblender", "Nur der Regie-Einblender " + s.einbArt); }
    if (fertig.size === 3) break;
  }
  bericht.fertig = [...fertig];
} finally { await browser.close(); }
writeFileSync(path.join(OUT, "bericht.json"), JSON.stringify(bericht, null, 2));
console.log(JSON.stringify(bericht));
