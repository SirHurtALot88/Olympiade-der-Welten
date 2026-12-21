// VIDEO-AUFNAHME TDM ROLLEN-STAFFEL (21.12.): ein laufendes Gefecht als Video, daraus Einzelbilder mit ffmpeg (alle 2 s). Rest wie aufnahme-tdm-rollen-t2.mjs. Statische Seite public/mockups/battle-mode.html (kein Next-Build), Disziplin tdm, Format Respawn, kampfLeicht an.
//   flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-tdm-rollen-video.mjs <ordner> [--name=nachher] [--rollen=an|alt] [--sekunden=60] [--tempo=2]
//   danach: ffmpeg -i <ordner>/<name>.webm -vf fps=0.5 <ordner>/<name>-f%03d.jpg
// `--rollen=an` stellt den Hebel `tdmRollen("an")` (Stempel tdmRollen), `--rollen=alt` rechnet den Stand davor. Kader: AV_FAMILIE=<n> (3 = zwei Heiler je Seite), Standard 3.
// Bilder `<name>-<n>-1920.png` (ganze Leinwand im Standbild) und Protokoll `<name>.json`: je Bild die Orte aus `tdmKoerperStand()`, der groesste Pulk (Figuren in 100 Punkten), je Heiler Abstand zum naechsten
// Gegner und zur naechsten eigenen Figur, je Fernkaempfer/Magier Abstand zum naechsten Gegner.
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { pruefKader } from "./lib/pruefkader.mjs";
import { sendungsrahmenAus } from "./lib/arena-anpfiff.mjs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const WURZEL = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PUBLIC = path.join(WURZEL, "public");
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const OUT = args.find((a) => !a.startsWith("--"));
if (!OUT) throw new Error("Ausgabeordner fehlt");
fs.mkdirSync(OUT, { recursive: true });
const NAME = flag("name", "nachher"), ROLLEN = flag("rollen", "an"), JE = Number(flag("je", "4")), TEMPO = Number(flag("tempo", "2")), WARTE = Number(flag("warte", "7000"));
if (process.env.AV_FAMILIE == null) process.env.AV_FAMILIE = "3";
const exe = process.env.OLY_CHROME || (fs.existsSync("/opt/pw-browsers/chromium-1243/chrome-linux64/chrome") ? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome" : undefined);
const TYP = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".otf": "font/otf", ".jpg": "image/jpeg" };
const server = http.createServer((q, r) => {
  const f = path.join(PUBLIC, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(PUBLIC) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { "content-type": TYP[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));

const b = await chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"] });
const SEK = Number(flag("sekunden", "60"));
try {
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: OUT, size: { width: 1280, height: 720 } } });
  const seite = await ctx.newPage();
  await seite.addInitScript(() => { document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = ".oly-battle-arena .wrap{max-width:none!important;width:100%!important;padding:0!important}"; document.head.appendChild(st); }); });
  await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`);
  await seite.waitForFunction("window.__arena&&window.__arena.setDisc&&window.__arena.tdmFormat&&window.__arena.kampfLeicht&&window.__arena.tdmRollen", null, { timeout: 120000 });
  await sendungsrahmenAus(seite);
  const fam = pruefKader();
  await seite.evaluate(({ fam, rollen }) => { const a = window.__arena; if (a.arenaKern) a.arenaKern("neu"); a.tdmFormat("respawn"); a.kampfLeicht("an"); a.tdmRollen(rollen); a.regieKamera(true); if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); a.setDisc("tdm"); }, { fam, rollen: ROLLEN });
  await seite.evaluate(() => document.getElementById("t2").click());
  await seite.waitForTimeout(3000);
  await seite.evaluate(() => document.getElementById("cv").scrollIntoView({ block: "center" }));
  const spielt = () => seite.evaluate(() => { const p = document.getElementById("play"); return !!p && /Pause/i.test(p.textContent || ""); });
  if (!(await spielt())) await seite.evaluate(() => document.getElementById("play").click());
  for (let i = 0; i < 8; i++) { const t = await seite.evaluate(() => (document.getElementById("spd")?.textContent || "").trim()); if (t.includes(TEMPO + "×")) break; await seite.evaluate(() => document.getElementById("spd").click()); }
  await seite.waitForTimeout(SEK * 1000);
  const v = seite.video();
  await ctx.close();
  fs.renameSync(await v.path(), path.join(OUT, NAME + ".webm"));
} finally { await b.close(); server.close(); }
