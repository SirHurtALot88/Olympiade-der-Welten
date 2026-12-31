// ZAUBER-PROBE (31.12.): Film vom Testkampf im Team Deathmatch mit Feuerwand, Ranken und Eisblock (von Hand ueber
// window.__arena.tdmZauber ausgeloest). Seite public/mockups/battle-mode.html, Uhr steht unter Playwright (Bild fuer Bild).
// Aufruf: node scripts/aufnahme-tdm-zauber.mjs <ordner>      (braucht ffmpeg)
import { chromium } from "playwright";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { pruefKader } from "./lib/pruefkader.mjs";

const OUT = process.argv[2];
if (!OUT) throw new Error("Ausgabeordner noetig");
const FRAMES = "/tmp/zauber-frames";
rmSync(FRAMES, { recursive: true, force: true }); mkdirSync(FRAMES, { recursive: true }); mkdirSync(OUT, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".css": "text/css", ".woff2": "font/woff2" };
const server = createServer((q, r) => {
  const f = path.join("public", decodeURIComponent(new URL(q.url, "http://x").pathname));
  if (!f.startsWith("public") || !existsSync(f) || !statSync(f).isFile()) { r.statusCode = 404; return r.end(); }
  r.setHeader("content-type", MIME[path.extname(f)] || "application/octet-stream"); r.end(readFileSync(f));
});
await new Promise((res) => server.listen(0, res));
const browser = await chromium.launch({ ...(existsSync("/opt/pw-browsers/chromium") ? { executablePath: "/opt/pw-browsers/chromium" } : {}), args: ["--disable-gpu", "--no-sandbox"] });
const protokoll = { konsole: [], zauber: [] };
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  await page.clock.install({ time: new Date("2026-01-01T10:00:00Z") });
  await page.goto(`http://localhost:${server.address().port}/mockups/battle-mode.html`);
  await page.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.tdmFormat, null, { timeout: 180000 });
  await page.clock.pauseAt(new Date("2026-01-01T10:10:00Z"));   // ab hier laeuft die Uhr nur noch ueber runFor
  const fam = pruefKader();
  await page.evaluate((fam) => { const a = window.__arena; if (a.arenaKern) a.arenaKern("neu"); a.tdmFormat("respawn"); if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); a.setDisc("tdm"); }, fam);
  await page.evaluate(() => { document.querySelector('[aria-controls="p2"]').click(); });
  await page.clock.runFor(3000);
  // Nur die Arena filmen: Leinwand auf die volle Breite ziehen.
  await page.evaluate(() => { const c = document.getElementById("cv"); Object.assign(c.style, { position: "fixed", left: "0", top: "0", width: "100vw", height: "auto", zIndex: "99999" }); });
  await page.evaluate(() => document.getElementById("play").click());
  const lage = () => page.evaluate(() => window.__arena.tdmZauberLage());
  for (let i = 0; i < 400; i++) { await page.clock.runFor(100); const l = await lage(); if (l && l.takt >= 1) break; }
  let n = 0;
  const film = async (sek, markeBei) => {
    for (let i = 0; i < Math.round(sek * 25); i++) {
      await page.clock.runFor(40);
      await page.locator("#cv").screenshot({ path: path.join(FRAMES, String(n++).padStart(5, "0") + ".jpg"), type: "jpeg", quality: 92 });
      if (markeBei && markeBei[i]) await page.locator("#cv").screenshot({ path: path.join(OUT, markeBei[i] + ".png") });
    }
  };
  // Ziel waehlen: ein Gegner des Zaubernden, der gleich ein Stueck laeuft und in Wurfweite steht.
  const waehle = (l, schon) => {
    const d = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.7);
    const lebt = l.figuren.filter((f) => !f.raus && !f.faellt);
    let beste = null;
    for (const z of lebt) for (const w of lebt) {
      if (w.seite === z.seite || schon.includes(w.i) || schon.includes(z.i)) continue;
      const weg = z.bald[1] ? d(z, z.bald[1]) : 0, abst = d(w, z);
      if (abst < 110 || abst > (schon.length ? 320 : 460)) continue;
      if (schon.length === 0 && weg < 40) continue;
      if (z.leben < 0.6 || w.leben < 0.4) continue;
      // wenig Gedraenge um das Ziel (bei der Wand: um die Stelle, an der sie steht), sonst sieht man den Zauber nicht
      const ort = schon.length === 0 && z.bald[1] ? { x: (z.x + z.bald[1].x) / 2, y: (z.y + z.bald[1].y) / 2 } : z;
      const gedraenge = lebt.filter((f) => f.i !== z.i && d(f, ort) < 130).length;
      const wert = Math.min(weg, 150) - gedraenge * 90 + (w.rolle === "fernkampf" || w.rolle === "heiler" ? 120 : 0);
      if (!beste || wert > beste.wert) beste = { w, z, weg, abst, wert };
    }
    return beste;
  };
  await film(1.0);
  const schon = [];
  for (const art of ["wand", "ranken", "eis"]) {
    let p = null;
    for (let i = 0; i < 100 && !p; i++) { p = waehle(await lage(), schon); if (!p) await film(0.2); }
    if (!p) throw new Error("kein Paar fuer " + art);
    const opt = art === "wand" && p.z.bald[1] ? { x: (p.z.x + p.z.bald[1].x) / 2, y: (p.z.y + p.z.bald[1].y) / 2 } : null;
    await page.evaluate(([art, w, z, o]) => window.__arena.tdmZauber(art, w, z, o), [art, p.w.i, p.z.i, opt]);
    protokoll.zauber.push({ art, start: (await lage()).uhr, bild: n, wer: p.w.n, ziel: p.z.n });
    schon.push(p.w.i, p.z.i);
    const dauer = art === "wand" ? 6.4 : art === "ranken" ? 4.8 : 4.4;
    await film(dauer, { 22: art + "-a", 55: art + "-b", 90: art + "-c" });
    protokoll.zauber.at(-1).stand = await lage().then((l) => ({ brennt: l.brennt, takt: l.takt, uhr: l.uhr }));
  }
  await film(1.0);
} finally {
  writeFileSync(path.join(OUT, "protokoll.json"), JSON.stringify(protokoll, null, 1));
  await browser.close(); server.close();
}
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "25", "-i", path.join(FRAMES, "%05d.jpg"), "-vf", "scale=1600:-2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23", path.join(OUT, "zauber-probe.mp4")]);
console.log(JSON.stringify(protokoll));
