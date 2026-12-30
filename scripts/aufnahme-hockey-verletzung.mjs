// Aufnahme des Verletzungs-Moments im Hockey (34-06): node scripts/aufnahme-hockey-verletzung.mjs <faktor 0.5|0> <name>
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, createReadStream, statSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const fest = "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp" };

const faktor=Number(process.argv[2]), name=process.argv[3], OUT="/mnt/project-files/abnahme/verletzung-moment-30-12";
const v = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten[0];
const server = await new Promise((resolve) => {
  const s = createServer((req, res) => {
    const p = path.join(PUBLIC, decodeURIComponent(new URL(req.url, "http://localhost").pathname));
    if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    try { statSync(p); res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(res); }
    catch { res.writeHead(404); res.end(); }
  });
  s.listen(0, "127.0.0.1", () => resolve(s));
});

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
try {
  const seite = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const fehler = []; seite.on("pageerror", (e) => fehler.push(String(e)));
  const heim = JSON.parse(JSON.stringify(v.heim));
  heim[Number(process.argv[5] || 2)].vm = { hockey: { ab: Number(process.argv[4] || 0.12), faktor, name: faktor ? "Rippenprellung" : "Schulter ausgerenkt", schwere: faktor ? "mittel" : "schwer", ursache: "einsatz" } };
  await seite.addInitScript((k) => { window.__olyArenaKader = k; }, { heim, gast: v.gast, formatByDisciplineId: { hockey: "rollen" } });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "networkidle" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 30000 });
  await seite.evaluate(() => window.__arena.setDisc("hockey"));
  await seite.click("#t2");
  await sendungsrahmenAus(seite, { countdown: true, finale: false, nachlauf: false });
  await seite.click("#play");
  await warteAufAnpfiff(seite);
  await seite.waitForFunction(() => [...document.querySelectorAll("#feed div")].some((d) => /verletzt sich/.test(d.textContent)), null, { timeout: 200000, polling: 100 });
  for (const [ms, k] of [[900, "a-moment"], [2200, "b-szene"], [6000, "c-danach"]]) {
    await seite.waitForTimeout(ms); await seite.screenshot({ path: `${OUT}/hockey-${name}-${k}.png` });
  }
  console.log(await seite.evaluate(() => [...document.querySelectorAll("#feed div")].filter((d) => /verletzt/.test(d.textContent)).map((d) => d.textContent)), "Fehler:", fehler.slice(0, 3));
} finally { await browser.close(); server.close(); }
