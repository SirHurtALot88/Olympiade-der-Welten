// TDM-SKILLS FILM (31.12.): Testkampf im Team Deathmatch mit allen sechs Skills (Skills reihum fest auf die Pruefkader verteilt), je Skill der erste
// sinnvolle Einsatz als Ausschnitt. Seite public/mockups/battle-mode.html, Uhr unter Playwright (Bild fuer Bild).
// Aufruf: node scripts/aufnahme-tdm-skills.mjs <ordner>      (braucht ffmpeg)
import { chromium } from "playwright";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { pruefKader } from "./lib/pruefkader.mjs";

const OUT = process.argv[2];
if (!OUT) throw new Error("Ausgabeordner noetig");
const FRAMES = "/tmp/skill-frames";
rmSync(FRAMES, { recursive: true, force: true }); mkdirSync(FRAMES, { recursive: true }); mkdirSync(OUT, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".css": "text/css", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const server = createServer((q, r) => {
  const f = path.join("public", decodeURIComponent(new URL(q.url, "http://x").pathname));
  if (!f.startsWith("public") || !existsSync(f) || !statSync(f).isFile()) { r.statusCode = 404; return r.end(); }
  r.setHeader("content-type", MIME[path.extname(f)] || "application/octet-stream"); r.end(readFileSync(f));
});
await new Promise((res) => server.listen(0, res));
const browser = await chromium.launch({ ...(existsSync("/opt/pw-browsers/chromium") ? { executablePath: "/opt/pw-browsers/chromium" } : {}), args: ["--disable-gpu", "--no-sandbox"] });
const SECHS = ["feuerwand", "ranken", "eisblock", "verlangsamen", "schild", "heilen"];
const protokoll = { konsole: [], ausschnitte: [] };
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  await page.clock.install({ time: new Date("2026-01-01T10:00:00Z") });
  await page.goto(`http://localhost:${server.address().port}/mockups/battle-mode.html`);
  await page.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.tdmSkills, null, { timeout: 180000 });
  await page.clock.pauseAt(new Date("2026-01-01T10:10:00Z"));
  const fam = pruefKader();
  const mit = (l, ab) => l.slice(0, 6).map((p, i) => ({ ...p, tdmSkill: SECHS[(ab + i) % 6] }));
  await page.evaluate(([h, g]) => { const a = window.__arena; if (a.arenaKern) a.arenaKern("neu"); a.tdmFormat("respawn"); a.tdmSkills("an"); a.kaderSetzen({ heim: h, gast: g }); a.setDisc("tdm"); }, [mit(fam.heim, 0), mit(fam.gast, 3)]);
  await page.evaluate(() => { document.querySelector('[aria-controls="p2"]').click(); });
  await page.clock.runFor(3000);
  await page.evaluate(() => { const c = document.getElementById("cv"); Object.assign(c.style, { position: "fixed", left: "0", top: "0", width: "100vw", height: "auto", zIndex: "99999" }); });
  await page.evaluate(() => document.getElementById("play").click());
  const lage = () => page.evaluate(() => window.__arena.tdmSkillLage());
  for (let i = 0; i < 100 && !(await lage()); i++) await page.clock.runFor(200);
  const l0 = await lage();
  protokoll.alle = l0.liste.map((e) => ({ takt: e.takt, art: e.art, wer: e.wer, ziel: e.ziel }));
  // je Skill der erste Einsatz nach Takt 3, mit Abstand zum vorigen Ausschnitt
  const wahl = [];
  for (const e of l0.liste.slice().sort((a, b) => a.um - b.um)) {
    if (e.takt < 3 || wahl.some((w) => w.art === e.art) || wahl.some((w) => e.um - w.um < 5)) continue;
    wahl.push(e);
  }
  for (const e of l0.liste) if (!wahl.some((w) => w.art === e.art)) wahl.push(e);
  wahl.sort((a, b) => a.um - b.um);
  let n = 0;
  for (const e of wahl) {
    for (let i = 0; i < 4000; i++) { const l = await lage(); if (l.t >= e.um - 0.6) break; await page.clock.runFor(Math.min(1000, Math.max(40, Math.round((e.um - 0.6 - l.t) * l.zf * 500)))); }
    const start = n, dauer = e.art === "feuerwand" ? 7 : 5;
    for (let i = 0; i < dauer * 25; i++) {
      await page.clock.runFor(40);
      await page.locator("#cv").screenshot({ path: path.join(FRAMES, String(n++).padStart(5, "0") + ".jpg"), type: "jpeg", quality: 90 });
    }
    protokoll.ausschnitte.push({ art: e.art, takt: e.takt, wer: e.wer, ziel: e.ziel, abBild: start, bisBild: n - 1 });
    console.log(e.art, e.takt, start);
  }
} finally {
  writeFileSync(path.join(OUT, "protokoll.json"), JSON.stringify(protokoll, null, 1));
  await browser.close(); server.close();
}
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "25", "-i", path.join(FRAMES, "%05d.jpg"), "-vf", "scale=1600:-2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "24", path.join(OUT, "skills.mp4")]);
console.log("fertig", JSON.stringify(protokoll.konsole));
