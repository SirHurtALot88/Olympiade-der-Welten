// Kurze Aufnahmen (30 Bilder je Sekunde) der Leinwand aus der Motor-Seite, Uhr in festen Schritten (27.12., Schrittbild aus dem Weg).
// Aufruf: flock /tmp/oly-aufnahme.lock node scripts/aufnahme-laufbilder-27-12.mjs <ordner> [disziplin,...] [--vor=8] [--dauer=6] [--namen="Greenkraut,Lava Golem"]
import { chromium } from "playwright";
import { createReadStream, statSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";
import { pruefKader } from "./lib/pruefkader.mjs";

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2" };
const args = process.argv.slice(2), frei = args.filter((a) => !a.startsWith("--"));
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const OUT = frei[0] || "/tmp/laufbilder";
const DISZ = (frei[1] || "basketball,football,hockey,tennis,showcase").split(",");
const VOR = Number(flag("vor", "4")), DAUER = Number(flag("dauer", "6"));
mkdirSync(OUT, { recursive: true });
const server = await new Promise((res) => { const s = createServer((req, rs) => { const p = path.join(PUBLIC, decodeURIComponent(new URL(req.url, "http://x").pathname)); try { statSync(p); rs.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); createReadStream(p).pipe(rs); } catch { rs.writeHead(404); rs.end(); } }).listen(0, "127.0.0.1", () => res(s)); });
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--disable-dev-shm-usage", "--disable-gpu"] });
try {
  for (const d of DISZ) {
    const seite = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    const fehler = [];
    seite.on("pageerror", (e) => fehler.push(e.message));
    await seite.clock.install();
    await seite.goto(`http://127.0.0.1:${server.address().port}/mockups/battle-mode.html`, { waitUntil: "domcontentloaded" });
    await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 60000 });
    const fam = pruefKader(); if (flag("namen", "") && fam) { const n = flag("namen", "").split(","); fam.heim = n.map((name, i) => ({ ...fam.heim[i], n: name, name })); }
    await seite.evaluate(([d, fam]) => { const a = window.__arena; if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); a.setDisc(d); }, [d, fam]);
    await seite.evaluate(() => document.getElementById("t2")?.click());
    await sendungsrahmenAus(seite, { countdown: true, finale: true, nachlauf: true });
    await seite.clock.runFor(1500);
    await seite.evaluate(() => document.getElementById("play").click());
    // vorspulen, dabei echte Zeit lassen, damit Bilder laden
    for (let i = 0; i < VOR * 10; i += 1) { await seite.clock.runFor(100); if (i % 5 === 0) await new Promise((r) => setTimeout(r, 120)); }
    const tmp = path.join(OUT, "_" + d); mkdirSync(tmp, { recursive: true });
    for (let n = 0; n < DAUER * 30; n += 1) {
      await seite.clock.runFor(n % 3 === 0 ? 34 : 33);
      const url = await seite.evaluate(() => document.getElementById("cv").toDataURL("image/jpeg", 0.9));
      writeFileSync(path.join(tmp, String(n).padStart(4, "0") + ".jpg"), Buffer.from(url.split(",")[1], "base64"));
    }
    spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "30", "-i", path.join(tmp, "%04d.jpg"), "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "22", path.join(OUT, d + ".mp4")], { stdio: "inherit" });
    if (!args.includes("--behalten")) rmSync(tmp, { recursive: true });
    console.log(d, "fertig", JSON.stringify(fehler.slice(0, 4)));
    await seite.close();
  }
} finally { await browser.close(); server.close(); }
