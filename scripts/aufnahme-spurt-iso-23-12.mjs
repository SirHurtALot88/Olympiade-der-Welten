// AUFNAHME SPURT ISO (23.12.): Bilder der Iso-Buehnen (Hatz, HYROX, Huerdenlauf) aus der Motor-Seite, ohne Dev-Server, ohne Spiel. Reine Anzeige.
//   flock /tmp/oly-aufnahme.lock node scripts/aufnahme-spurt-iso-23-12.mjs --format=hatz [--zeiten=1,8,13] [--ausgabe=<ordner>] [--viewport=1920x1080] [--saat=7] [--name=hatz]
// --nach=<s>: zusaetzliche Zuschauzeit nach jedem Stand (fuer Gitter, Jaeger, Zieltafel). --zeiten: Renn-Sekunden (rennT), aufsteigend. Ohne --zeiten wird nur der Start aufgenommen.
import { chromium } from "playwright";
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const FORMAT = flag("format", "hatz");
const ZEITEN = flag("zeiten", "0.2").split(",").map(Number);
const AUSGABE = path.resolve(flag("ausgabe", "/tmp/spurt-iso"));
const NAME = flag("name", FORMAT);
const [VB, VH] = flag("viewport", "1920x1080").split("x").map(Number);

const TYP = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".json": "application/json", ".css": "text/css", ".ttf": "font/ttf", ".woff2": "font/woff2" };
const server = createServer((req, res) => {
  const p = path.join(PUBLIC, decodeURIComponent(req.url.split("?")[0]));
  if (!p.startsWith(PUBLIC) || !existsSync(p) || !statSync(p).isFile()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYP[path.extname(p)] || "application/octet-stream" });
  createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
mkdirSync(AUSGABE, { recursive: true });

const browser = await chromium.launch(existsSync("/opt/pw-browsers/chromium") ? { executablePath: "/opt/pw-browsers/chromium" } : {});
const seite = await browser.newPage({ viewport: { width: VB, height: VH }, deviceScaleFactor: Number(flag("skala", "1")) });
const fehler = [];
// Die Spielschleife zeichnet sonst in jedem Bild neu und bremst die Aufnahme; fuer die gesteuerte Uhr wird requestAnimationFrame ab dem Schalter angehalten.
await seite.addInitScript(() => {
  window.__rafStopp = false;
  const roh = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => (window.__rafStopp ? 0 : roh(f));
});
seite.on("pageerror", (e) => fehler.push(e.message));
seite.on("console", (m) => { if (m.type() === "error") fehler.push(m.text()); });
seite.on("response", (r) => { if (r.status() >= 400) fehler.push(r.status() + " " + r.url()); });
await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "networkidle" });
await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 30000 });
await seite.evaluate((f) => { window.__arena.bahnFlags({ spurtFormat: f }); window.__arena.setDisc("spurt"); }, FORMAT);
await seite.evaluate(() => window.__arena.sondenLauf(1));
try { await seite.click("#t2", { timeout: 3000 }); } catch { /* Arena-Ansicht schon offen */ }
await seite.waitForTimeout(1500);   // Bilder und Figuren nachladen
await seite.evaluate(() => { window.__rafStopp = true; });
for (const t of ZEITEN) {
  // in kleinen Schritten zeichnen, damit die Kamera wie im Spiel nachzieht; --zeiten sind Renn-Sekunden (rennT)
  await seite.evaluate(([z, n]) => window.__arena.spurtVorlauf(z, n), [t, Number(flag("nach", "0"))]);
  await seite.waitForTimeout(150);
  await seite.evaluate(() => window.__arena.sondenLauf(0));
  const datei = path.join(AUSGABE, `${NAME}-t${String(t).replace(".", "_")}.png`);
  writeFileSync(datei, Buffer.from((await seite.evaluate(() => document.getElementById("cv").toDataURL("image/png"))).split(",")[1], "base64"));
  const stand = await seite.evaluate(() => window.__arena.spurtIsoStand());
  console.log(datei, "rennT", stand.rennT.toFixed(2), "fertig", stand.fertig);
}
if (fehler.length) console.log("FEHLER:", [...new Set(fehler)].slice(0, 8));
await browser.close();
server.close();
