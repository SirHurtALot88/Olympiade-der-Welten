// SICHTPRUEFUNG SHOWCASE ISO-BUEHNE (S1, 18.12.): nimmt die Arena-Leinwand des Showcase in der Motor-Seite (public/mockups/battle-mode.html, eigener kleiner
// Dateiserver, kein Next-Build) auf. Die Motor-Seite ist dieselbe Engine wie in der App; das HUD "Spielerlebnis" haengt in der App (HudErlebnis), nicht an der
// Motor-Seite -- fuer die App-Aufnahme siehe scripts/aufnahme-tdm-arena-15-12.mjs (dieselbe Vorgehensweise mit setDisc("showcase")).
// Aufruf: flock /tmp/oly-aufnahme.lock node scripts/aufnahme-showcase-iso-s1.mjs <ordner> [--k=6] [--vp=1920x1080] [--kern=neu|alt] [--zeiten=1,6,14] [--praefix=s1] [--nur-leinwand] [--ohne-banner] [--dsf=2]
// Zeiten sind Sekunden der Buehnen-Uhr (buehneT, Tempo 1x). Es wird bei jedem Zeitpunkt pausiert, aufgenommen und weitergespielt.
import { chromium } from "playwright";
import { existsSync, createReadStream, statSync, mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";
import { pruefKader } from "./lib/pruefkader.mjs";

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".otf": "font/otf", ".ttf": "font/ttf" };
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const OUT = args.find((a) => !a.startsWith("--")) || "/tmp/showcase-iso";
const K = Number(flag("k", "6"));
const [VW, VH] = flag("vp", "1920x1080").split("x").map(Number);
const KERN = flag("kern", "neu");
const ZEITEN = flag("zeiten", "0.5,6,14").split(",").filter(Boolean).map(Number);
const PRAEFIX = flag("praefix", "s1");
const NUR_LEINWAND = args.includes("--nur-leinwand");
const DSF = Number(flag("dsf", "1"));
const OHNE_BANNER = args.includes("--ohne-banner");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const server = await new Promise((res) => { const s = createServer((req, rs) => { const u = new URL(req.url, "http://x"); let p = path.join(PUBLIC, decodeURIComponent(u.pathname)); try { if (statSync(p).isDirectory()) p = path.join(p, "index.html"); rs.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(rs); } catch { rs.writeHead(404); rs.end(); } }).listen(0, "127.0.0.1", () => res(s)); });
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"] });
const konsole = [];
try {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: DSF });
  const seite = await ctx.newPage();
  seite.on("pageerror", (e) => konsole.push("pageerror: " + e.message));
  seite.on("console", (m) => { if (m.type() === "error") konsole.push(m.text().slice(0, 240)); });
  seite.on("response", (r) => { if (r.status() >= 400) konsole.push(r.status() + " " + r.url().slice(-90)); });
  await seite.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
  if (OHNE_BANNER) await seite.addStyleTag({ content: "#bbugcallout{display:none !important}" });
  const fam = pruefKader();
  await seite.evaluate(([k, kern, fam]) => {
    const a = window.__arena;
    if (a.arenaKern) a.arenaKern(kern);
    if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) });
    a.setDisc("showcase");
    a.buehneJeSeiteQa(k);
  }, [K, KERN, fam]);
  await seite.evaluate(() => document.getElementById("t2").click());
  await sendungsrahmenAus(seite, { countdown: true, finale: true, nachlauf: true });
  await seite.waitForTimeout(1500);
  const lies = () => seite.evaluate(() => (window.__showcaseIsoQa ? window.__showcaseIsoQa() : null));
  const knipp = async (name) => {
    await seite.waitForTimeout(250);
    const ziel = path.join(OUT, `${PRAEFIX}-${name}.png`);
    if (NUR_LEINWAND) await seite.locator("#cv").screenshot({ path: ziel });
    else await seite.screenshot({ path: ziel });
    console.log("bild", ziel, JSON.stringify(await lies()));
  };
  const buehnenZeit = async () => { const q = await lies(); return q ? q.t : null; };
  // Anfangsbild (vor dem Start)
  await knipp(`k${K}-start`);
  await seite.evaluate(() => document.getElementById("play").click());
  await warteAufAnpfiff(seite);
  const tempo = () => seite.evaluate(() => (document.getElementById("spd").textContent || "").trim());
  const stelle = async (z) => { for (let i = 0; i < 6 && !(await tempo()).includes(z); i++) await seite.evaluate(() => document.getElementById("spd").click()); };
  await stelle("1×");
  const pausiert = () => seite.evaluate(() => { const p = document.getElementById("play"); return !!p && !/Pause/i.test(p.textContent || ""); });
  for (const z of ZEITEN) {
    for (let n = 0; n < 4000; n += 1) {
      const t = await buehnenZeit();
      if (t == null || t >= z) break;
      if (z - t > 3) { await stelle("4×"); } else { await stelle("1×"); }
      await seite.waitForTimeout(z - t > 3 ? 400 : 60);
    }
    await stelle("1×");
    if (!(await pausiert())) await seite.evaluate(() => document.getElementById("play").click());
    await knipp(`k${K}-t${String(Math.round(z * 10)).padStart(4, "0")}`);
    if (await pausiert()) await seite.evaluate(() => document.getElementById("play").click());
  }
  const stand = await lies();
  if (stand) writeFileSync(path.join(OUT, `${PRAEFIX}-k${K}-stand.json`), JSON.stringify(stand, null, 1));
} finally { await browser.close(); server.close(); }
console.log("konsole", JSON.stringify(konsole.slice(0, 8)));
