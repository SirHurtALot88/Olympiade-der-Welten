// Film des Verletzungs-Moments (Football 33-06, Fechten) aus der ECHTEN APP: Produktions-Server auf einer Spielstand-KOPIE, Testansicht der Arena.
// Aufruf: AV_SAVE=<saveId> AV_TEAM=V-W AV_PORT=3217 flock /tmp/oly-aufnahme.lock AV_DISC=football AV_FORMAT='{"footballFormat":"standard"}' node scripts/aufnahme-verletzung-app.mjs <faktor 0.5|0> <name> <ab> <spielerIndex> <zielordner>
import { createRequire } from "node:module";
import { readFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.AV_PLAYWRIGHT || "/opt/node-tools/node_modules/playwright");
const [faktor, name, ab, idx, OUT] = [Number(process.argv[2]), process.argv[3], Number(process.argv[4]), Number(process.argv[5]), process.argv[6]];
const PORT = process.env.AV_PORT || "3217", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "V-W";
if (!SAVE || !OUT) throw new Error("AV_SAVE und Zielordner noetig");
mkdirSync(OUT, { recursive: true });
const v = JSON.parse(readFileSync("data/generated/kaderfamilie-live-save.json", "utf8")).varianten[0];
const heim = JSON.parse(JSON.stringify(v.heim));
const DISC = process.env.AV_DISC || "football", FORMAT = JSON.parse(process.env.AV_FORMAT || "{}");
heim[idx].vm = { [DISC]: { ab, faktor, name: faktor ? "Rippenprellung" : "Schulter ausgerenkt", schwere: faktor ? "mittel" : "schwer", ursache: "einsatz" } };

const browser = await chromium.launch({ args: ["--disable-dev-shm-usage", "--no-sandbox"] });
const konsole = [];
let video, schnitt;
try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: "dark", recordVideo: { dir: "/tmp/film/roh", size: { width: 1920, height: 1080 } } });
  const t0 = Date.now();
  const page = await ctx.newPage();
  video = page.video();
  page.setDefaultTimeout(240000);
  page.on("pageerror", (e) => konsole.push("pageerror: " + e.message + " " + String(e.stack).split("\n").slice(1, 6).join(" | ")));
  page.on("console", (m) => { if (m.text().startsWith("SAAT")) console.log(m.text()); });
  await page.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await page.goto(`http://localhost:${PORT}/foundation?view=battleArena&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
  const tab = page.getByRole("tab", { name: /^Arena$/i }).first();
  await tab.waitFor({ state: "visible", timeout: 180000 });
  await page.waitForTimeout(3000);
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
  const tut = page.getByTestId("tutorial-start-nie");
  if (await tut.isVisible().catch(() => false)) await tut.click().catch(() => undefined);
  await tab.click();
  await page.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.kaderSetzen, null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  await page.evaluate((fam) => { const a = window.__arena; a.kaderSetzen(fam); if (fam.formatByDisciplineId.footballFormat) a.footballFormat(fam.formatByDisciplineId.footballFormat); a.setDisc(fam.disc); if (fam.saat) a.saatQa(fam.saat); if (fam.suche) { const f = []; for (let s = 1; s <= 150 && f.length < 5; s++) { const x = ((fam.disc === "fechten" ? a.spieleBuehneDuell : a.spieleFeldspiel)(fam.disc, s).verletzungen || [])[0]; if (x && x.art === "treffer") f.push(s + ":" + x.n + "<" + x.von + " " + Number(x.anteil).toFixed(2) + " " + (x.abstandM || 0).toFixed(1)); } console.log("SAAT " + f.join(" | ")); } },
    { heim, gast: v.gast, saat: Number(process.env.AV_SAAT || 0), suche: !!process.env.AV_SUCHE, disc: DISC, formatByDisciplineId: FORMAT });
  if (process.env.AV_SUCHE) { await browser.close(); process.exit(0); }
  await sendungsrahmenAus(page, { countdown: true, finale: true, nachlauf: true });
  await page.mouse.move(2, 2);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${OUT}/app-${name}-start.png` });
  await page.evaluate(() => document.getElementById("play").click());
  await warteAufAnpfiff(page);
  await page.waitForFunction(() => [...document.querySelectorAll("#feed div")].some((d) => /verletzt sich/.test(d.textContent)), null, { timeout: 400000, polling: 100 });
  schnitt = (Date.now() - t0) / 1000;
  for (const [ms, k] of [[900, "a"], [1600, "b"], [3000, "c"]]) { await page.waitForTimeout(ms); await page.screenshot({ path: `${OUT}/app-${name}-${k}.png` }); }
  await page.waitForTimeout(7000);
  console.log(await page.evaluate(() => [...document.querySelectorAll("#feed div")].filter((d) => /verletzt/.test(d.textContent)).map((d) => d.textContent)));
  await ctx.close();
} finally { await browser.close(); }
const roh = await video.path();
const ziel = path.join(OUT, `${DISC}-verletzung-${name}.mp4`);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(Math.max(0, schnitt - Number(process.env.AV_VOR || 3.5))), "-i", roh, "-t", process.env.AV_DAUER || "16", "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p", "-movflags", "+faststart", ziel]);
console.log("film", ziel, "schnitt", schnitt, "konsole", JSON.stringify(konsole.slice(0, 5)));
