// Aufnahme je Bully-Art (30.12.): Standbilder und ein kurzer Film je Art. Aufruf: node scripts/aufnahme-hockey-bully.mjs [sekunden] [ziel]
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { sendungsrahmenAus } from "./lib/arena-anpfiff.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.AV_PLAYWRIGHT || "/opt/node-tools/node_modules/playwright");
const DAUER = Number(process.argv[2] || 200), OUT = process.argv[3] || "/mnt/project-files/abnahme/bully-30-12";
mkdirSync(OUT, { recursive: true });
const SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "V-W", PORT = process.env.AV_PORT || "3217";
if (!SAVE) throw new Error("AV_SAVE noetig (Server auf einer Spielstand-KOPIE)");
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const funde = [];
let video, t0, kasten;
try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: "/tmp/film/roh", size: { width: 1920, height: 1080 } } });
  t0 = Date.now();
  const seite = await ctx.newPage(); video = seite.video();
  const fehler = []; seite.on("pageerror", (e) => fehler.push(String(e)));
  await seite.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await seite.goto(`http://localhost:${PORT}/foundation?view=battleArena&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
  const tab = seite.getByRole("tab", { name: /^Arena$/i }).first();
  await tab.waitFor({ state: "visible", timeout: 180000 });
  await seite.waitForTimeout(3000);
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const k = seite.getByRole("button", { name: n }); if (await k.first().isVisible().catch(() => false)) await k.first().click().catch(() => undefined); }
  const tut = seite.getByTestId("tutorial-start-nie");
  if (await tut.isVisible().catch(() => false)) await tut.click().catch(() => undefined);
  await tab.click();
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 180000 });
  await seite.waitForTimeout(1500);
  await seite.evaluate(() => window.__arena.setDisc("hockey"));
  await sendungsrahmenAus(seite, { countdown: true, finale: false, nachlauf: false });
  await seite.waitForTimeout(4000);
  await seite.evaluate(() => document.getElementById("cv").scrollIntoView({ block: "center" }));
  await seite.evaluate(() => document.getElementById("play").click());
  await seite.mouse.move(2, 2);
  const gezaehlt = {};
  const start = Date.now();
  let letzte = "";
  while (Date.now() - start < DAUER * 1000) {
    const s = await seite.evaluate(() => { const b = window.__arena.hockeyBully(); return b.szene && { art: b.szene.art, tor: b.szene.tor, t: b.szene.t, vor: b.szene.vor, auf: b.szene.auf, set: b.szene.set, n: b.log.length, punkt: b.szene.punkt }; });
    if (s) {
      const art = s.art === "bully" ? (s.tor ? "nach-tor" : "nach-fanghand") : s.art;
      const id = art + s.n;
      if (id !== letzte && s.t >= s.vor + s.auf + 0.1) {
        letzte = id; gezaehlt[art] = (gezaehlt[art] || 0) + 1;
        if (gezaehlt[art] === 1) {
          funde.push({ art, ab: (Date.now() - t0) / 1000 - s.t, vor: s.vor, auf: s.auf, set: s.set });
          kasten = await seite.evaluate(() => { const c = document.getElementById("cv").getBoundingClientRect(); return { x: c.x, y: c.y, width: c.width, height: c.height }; });
        }
      }
    }
    await seite.waitForTimeout(80);
  }
  const log = await seite.evaluate(() => window.__arena.hockeyBully().log);
  writeFileSync(`${OUT}/bully-protokoll.json`, JSON.stringify({ log, fehler: fehler.slice(0, 5) }, null, 1));
  console.log("bullys", log.length, "summe_s", log.reduce((a, b) => a + b.dauer, 0).toFixed(1), JSON.stringify(gezaehlt), "fehler", JSON.stringify(fehler.slice(0, 3)));
  await ctx.close();
} finally { await browser.close(); }
const roh = await video.path();
const schnitt = `crop=${Math.floor(kasten.width / 2) * 2}:${Math.floor(kasten.height / 2) * 2}:${Math.floor(kasten.x)}:${Math.floor(kasten.y)}`;
for (const f of funde) {
  const film = `${OUT}/film-${f.art}.mp4`;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(Math.max(0, f.ab - 1.5)), "-i", roh, "-t", "6", "-vf", schnitt, "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p", "-movflags", "+faststart", film]);
  // Standbilder aus dem Film selbst: Aufstellung, Einwurf, gewonnen
  const bei = 1.5 + f.vor + f.auf;
  for (const [name, s] of [["1-aufstellung", bei + 0.2], ["2-einwurf", bei + f.set + 0.12], ["3-gewonnen", bei + f.set + 0.3 + 0.2]])
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(s), "-i", film, "-frames:v", "1", `${OUT}/${f.art}-${name}.png`]);
}
