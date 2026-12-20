// AUFNAHME ZEITFAHREN SUPPORT-KARTE (20.12., Abwandlung von aufnahme-zeitfahren-einblender.mjs): Standbilder aus der echten App (Testansicht ?view=battleArena, ohne Login) im Augenblick, in dem eine Support-Karte (Anschieben, Hilfe) erscheint,
//   je Karte mit Abstand Akteur-Ziel (Rechnung, Boden, Bild) und ob beide im Bild stehen (Sonde zfSupportKarte). Pausiert im Bild, in dem die Karte erscheint. Alte Kopfzeile des Vorbilds: Standbilder mit dem React-HUD, 1920x1080.
// Voraussetzung: Produktions-Build laeuft (OLY_APP_SQLITE_PATH=<leere oder Kopie>, PORT=3217). Aufruf:
//   AV_PORT=3217 flock /tmp/oly-aufnahme.lock node scripts/aufnahme-zeitfahren-support.mjs <ordner> [--saat=7] [--gebiet=hoellenschlund] [--etappe=feld|zeitfahren] [--karten=6]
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
  // Sonde im Seiten-Takt: jede NEUE Karte (nach ereignisT) bleibt im ersten Bild stehen, in dem sie steht; das Rennen pausiert genau dort. Ausserdem werden alle Support-Ereignisse gezaehlt, deren Karte nie stand (verworfen oder abgeloest).
  await page.evaluate(() => {
    window.__sup = { neu: null, gesehen: {}, pausen: 0, tick: 0 };
    const play = () => document.getElementById("play");
    const schritt = () => {
      const A = window.__arena, s = A.zfSupportKarte();
      window.__sup.tick++;
      if (s.karte) {
        const key = s.karte.ereignisT + "|" + s.karte.akteur + "|" + s.karte.ziel;
        const g = window.__sup.gesehen[key] || (window.__sup.gesehen[key] = { ...s.karte, stand: false, erstImBild: false });
        if (s.imBild[0] && s.imBild[1]) g.erstImBild = true;
        if (s.karte.steht && !g.stand && !window.__sup.neu) { g.stand = true; window.__sup.neu = { ...s, key }; if (play() && /Pause/i.test(play().textContent || "")) play().click(); }
      }
      requestAnimationFrame(schritt);
    };
    requestAnimationFrame(schritt);
  });
  const MAX = Number(flag("karten", "6"));
  const t0 = Date.now(); let n = 0;
  bericht.karten = [];
  while (Date.now() - t0 < 900000 && n < MAX) {
    await page.waitForTimeout(150);
    const p = await page.evaluate(() => ({ done: window.__arena.zfProbe().done, neu: window.__sup.neu }));
    if (p.done) break;
    if (!p.neu) continue;
    n++;
    await page.mouse.move(2, 2); await page.waitForTimeout(500);
    const name = `support-${String(n).padStart(2, "0")}-${p.neu.karte.art}`;
    const r = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 88 });
    writeFileSync(path.join(OUT, `${name}.jpg`), Buffer.from(r.data, "base64"));
    const e = await page.evaluate(() => window.__arena.hudErlebnis().zf.regie.einb);
    bericht.karten.push({ datei: `${name}.jpg`, ...p.neu, regieEinblender: e ? e.art : null });
    await page.evaluate(() => { window.__sup.neu = null; const pl = document.getElementById("play"); if (pl && !/Pause/i.test(pl.textContent || "")) pl.click(); });
  }
  bericht.ueberblick = await page.evaluate(() => { const g = Object.values(window.__sup.gesehen); return { ereignisse: g.length, gezeigt: g.filter((x) => x.stand).length, nieImBild: g.filter((x) => !x.stand && !x.erstImBild).length, abgeloestOderZuSpaet: g.filter((x) => !x.stand && x.erstImBild).length, takte: window.__sup.tick }; });
} finally { await browser.close(); }
writeFileSync(path.join(OUT, "bericht.json"), JSON.stringify(bericht, null, 2));
console.log(JSON.stringify(bericht));
