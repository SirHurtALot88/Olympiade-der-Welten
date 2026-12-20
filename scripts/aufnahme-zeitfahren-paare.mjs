// AUFNAHME ZEITFAHREN PAAR-MARKE (20.12., Abwandlung von aufnahme-zeitfahren-support.mjs): Standbilder aus der echten App (Testansicht ?view=battleArena, ohne Login) im Augenblick, in dem eine Paar-Karte steht
//   (Support: Anschieben/Hilfe; Regie: Abloesung, Windschatten, Nachjagen, Beziehung), je Karte NACHHER (Marke an) und VORHER (Hebel zfPaarMarke(false), gleicher Augenblick) mit den Abstaenden des Paars (Sonde zfPaarMarke().log).
// Voraussetzung: Produktions-Build laeuft (OLY_APP_SQLITE_PATH=<leere oder Kopie>, PORT=3217). Aufruf:
//   AV_PORT=3217 flock /tmp/oly-aufnahme.lock node scripts/aufnahme-zeitfahren-paare.mjs <ordner> [--saat=7] [--gebiet=hoellenschlund] [--etappe=feld|zeitfahren] [--je-art=2] [--max=10]
// Kontakt-Naehe in echten Metern ist an (Stempel zeitfahrenKontaktNaehe "neu", wie in neuen Spielen). Reine Anzeige und Werkzeug: keine Wertung, kein Spielstand.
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
  await page.evaluate((a) => { const A = window.__arena; A.bahnKontakt("neu"); A.zeitfahrenKontaktNaehe(true); A.zeitfahrenRundfahrt(a.satz); A.kulisseQa(a.kulisse); A.saatQa(a.saat); }, { satz, kulisse: KULISSE, saat: SAAT });
  await page.evaluate(() => window.__arena.setDisc("time-trial"));
  await page.locator("button.tab", { hasText: /^Arena$/ }).first().click().catch(() => undefined);
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__arena.zfAnsicht("iso"));
  await page.evaluate((w) => window.__arena.zfIsoWelt(w), GEBIET);
  await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
  await page.evaluate(() => { const s = document.getElementById("spd"); if (s) { s.click(); s.click(); } });
  const cdp = await ctx.newCDPSession(page);
  await page.evaluate(() => {
    window.__pm = { neu: null, gesehen: {}, jeArt: {} };
    const play = () => document.getElementById("play");
    const schritt = () => {
      const A = window.__arena, s = A.zfPaarMarke();
      for (const k of s.steht) {
        const key = k.art + "|" + k.akteur + "|" + k.ziel + "|" + k.bis;
        const e = s.log.find((q) => q.akteur === k.akteur && q.ziel === k.ziel && Math.abs(q.bis - k.bis) < 0.01);
        if (!e || !e.gezeichnet) continue;
        if (window.__pm.gesehen[key]) continue;
        window.__pm.gesehen[key] = true;
        const art = k.art === "hilfe" || k.art === "anschieben" ? "support" : k.art;
        window.__pm.jeArt[art] = (window.__pm.jeArt[art] || 0);
        if (window.__pm.neu || window.__pm.jeArt[art] >= window.__pm.maxJeArt) continue;
        window.__pm.jeArt[art]++;
        window.__pm.neu = { karte: k, art, eintrag: e };
        if (play() && /Pause/i.test(play().textContent || "")) play().click();
      }
      requestAnimationFrame(schritt);
    };
    requestAnimationFrame(schritt);
  });
  await page.evaluate((m) => { window.__pm.maxJeArt = m; }, Number(flag("je-art", "2")));
  const MAX = Number(flag("max", "10"));
  const t0 = Date.now(); let n = 0;
  bericht.karten = [];
  while (Date.now() - t0 < 1500000 && n < MAX) {
    await page.waitForTimeout(150);
    const p = await page.evaluate(() => ({ done: window.__arena.zfProbe().done, neu: window.__pm.neu }));
    if (p.done) break;
    if (!p.neu) continue;
    n++;
    await page.mouse.move(2, 2); await page.waitForTimeout(500);
    const name = `paar-${String(n).padStart(2, "0")}-${p.neu.art}`;
    const r = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 88 });
    writeFileSync(path.join(OUT, `${name}-nachher.jpg`), Buffer.from(r.data, "base64"));
    const e = await page.evaluate(() => { const z = window.__arena.hudErlebnis().zf.regie.einb; return { einb: z ? z.art + ": " + z.titel : null, log: window.__arena.zfPaarMarke().log.slice(-3) }; });
    await page.evaluate(() => window.__arena.zfPaarMarke(false)); await page.waitForTimeout(400);
    const r2 = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 88 });
    writeFileSync(path.join(OUT, `${name}-vorher.jpg`), Buffer.from(r2.data, "base64"));
    await page.evaluate(() => window.__arena.zfPaarMarke(null));
    bericht.karten.push({ datei: name, art: p.neu.art, karte: p.neu.karte, regieEinblender: e.einb, abstaende: p.neu.eintrag, logEnde: e.log });
    await page.evaluate(() => { window.__pm.neu = null; const pl = document.getElementById("play"); if (pl && !/Pause/i.test(pl.textContent || "")) pl.click(); });
  }
  bericht.ueberblick = await page.evaluate(() => ({ jeArt: window.__pm.jeArt, gesehen: Object.keys(window.__pm.gesehen).length, log: window.__arena.zfPaarMarke().log }));
} finally { await browser.close(); }
writeFileSync(path.join(OUT, "bericht.json"), JSON.stringify(bericht, null, 2));
console.log(JSON.stringify(bericht));
