// Wegwerf: laeuft die Motor-Seite, tastet die Laufrichtung ab und nimmt Bilder an Kurven auf.
import { chromium } from "playwright";
import { existsSync, createReadStream, statSync, writeFileSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";
const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const AUS = flag("aus", "/tmp/lr/aus"), WELT = flag("welt", "hoellenschlund"), STRECKE = flag("strecke", null), KULISSE = flag("kulisse", null);
const ZEITEN = flag("zeiten", "").split(",").filter(Boolean).map(Number), DAUER = Number(flag("dauer", "150")), PRAEFIX = flag("praefix", "lr");
mkdirSync(AUS, { recursive: true });
const server = await new Promise((res) => { const s = createServer((req, rs) => { const u = new URL(req.url, "http://x"); let p = path.join(PUBLIC, decodeURIComponent(u.pathname)); try { if (statSync(p).isDirectory()) p = path.join(p, "index.html"); rs.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(rs); } catch { rs.writeHead(404); rs.end(); } }).listen(0, "127.0.0.1", () => res(s)); });
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args: ["--no-sandbox"] });
const prot = { fehler: [], proben: [] };
try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const seite = await ctx.newPage();
  seite.on("pageerror", (e) => prot.fehler.push(e.message));
  await seite.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
  await seite.evaluate(() => window.__arena.setDisc("time-trial"));
  await seite.evaluate(() => document.getElementById("t2").click());
  await sendungsrahmenAus(seite, { countdown: true, finale: true, nachlauf: false });
  await seite.evaluate(() => window.__arena.zfAnsicht("iso"));
  if (KULISSE) await seite.evaluate((k) => window.__arena.kulisseQa(k), KULISSE);
  else if (WELT !== "-") await seite.evaluate((v) => window.__arena.zfIsoWelt(v), WELT);
  if (STRECKE) await seite.evaluate((v) => window.__arena.zfStrecke(v), STRECKE);
  await seite.evaluate(() => document.getElementById("play").click());
  await warteAufAnpfiff(seite);
  const heim = (process.env.HEIM || "Draco,Lava Golem,Krolach,Johanna,Gram,King Arlen Morgolor").split(","), gast = (process.env.GAST || "Camille,Xelara,Abu T,Akali,Alyssa,Amber").split(",");   // HEIM/GAST: Spielernamen mit Komma (14.12.)
  await seite.evaluate((k) => window.__arena.testKader(k), { heim, gast });
  const tempo = () => seite.evaluate(() => (document.getElementById("spd").textContent || "").trim());
  const stelle = async (z) => { for (let i = 0; i < 6 && !(await tempo()).includes(z); i++) await seite.evaluate(() => document.getElementById("spd").click()); };
  await stelle("1×");
  let letzt = null, nz = 0;
  const probe = async () => { const r = await seite.evaluate(() => ({ t: window.__arena.zfProbe().rennT, p: window.__arena.zfBlickProbe() })); prot.proben.push(r); return r; };
  for (let t = 0; t <= DAUER; t += 1) {
    const jetzt = await seite.evaluate(() => window.__arena.zfProbe().rennT);
    if (t - jetzt > 2) { await stelle("4×"); await seite.waitForFunction((z) => window.__arena.zfProbe().rennT >= z || window.__arena.zfProbe().done, t - 0.8, { timeout: 600000, polling: 50 }); await stelle("1×"); }
    await seite.waitForFunction((z) => window.__arena.zfProbe().rennT >= z || window.__arena.zfProbe().done, t, { timeout: 600000, polling: 30 });
    await probe();
    if (ZEITEN.includes(t)) await seite.locator("#cv").screenshot({ path: path.join(AUS, `${PRAEFIX}-t${String(t).padStart(3, "0")}.png`) });
    if (await seite.evaluate(() => window.__arena.zfProbe().done)) break;
  }
} finally { await browser.close(); server.close(); }
writeFileSync(path.join(AUS, `${PRAEFIX}.json`), JSON.stringify(prot));
console.log("fehler", prot.fehler.slice(0, 3), "proben", prot.proben.length);
