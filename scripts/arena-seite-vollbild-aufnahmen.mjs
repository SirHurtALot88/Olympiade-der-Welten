// Messung "kein Seitenscroll in der Arena-Seite" (05.12., docs/design/arena-seite-vollbild-05-12/).
// Je Disziplin: Spieltag der SPIELSTAND-KOPIE vorbereiten (scripts/arena-alle-disziplinen-vorbereiten.ts), Arena in der echten App
// oeffnen, bei 1920x1080, 2560x1440 und 1710x1112 vor dem Start und im laufenden Kampf aufnehmen. Je Aufnahme:
//   scroll   = [scrollWidth, scrollHeight, innerWidth, innerHeight] des Dokuments (Soll: scrollHeight == innerHeight)
//   versuch  = Seitenhoehe nach wheel + window.scrollTo(0, 99999): scrollY (Soll 0) -- ob der Nutzer wirklich scrollen kann
//   unten    = tiefste Unterkante aller sichtbaren Elemente im Fluss (nicht position:fixed) -- was die Seitenhoehe aufbaut
// Dev-Server auf der KOPIE (Port AV_PORT, Standard 3217):
//   OLY_APP_SQLITE_PATH=<kopie> OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 IS_WEBPACK_TEST=1 NODE_OPTIONS=--max-old-space-size=6144 PORT=3217 npm run dev
// Aufruf (nur EIN Browser zugleich):
//   AV_SAVE=<saveId> AV_TEAM=<teamId> AV_SQLITE=<kopie> flock /tmp/oly-aufnahme.lock node scripts/arena-seite-vollbild-aufnahmen.mjs <ausgabeOrdner> <praefix> [disziplin,...]
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, appendFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = process.env.AV_PORT || "3217";
const SAVE = process.env.AV_SAVE;
const TEAM = process.env.AV_TEAM || "D-P";
const SQLITE = process.env.AV_SQLITE || process.env.OLY_APP_SQLITE_PATH;
if (!SAVE || !SQLITE) throw new Error("AV_SAVE und AV_SQLITE (Spielstand-KOPIE) fehlen");
const OUT = path.resolve(process.argv[2] || "docs/design/arena-seite-vollbild-05-12");
const PRAEFIX = process.argv[3] || "nachher";
const DISZ = (process.argv[4] || "basketball,spurt,mini-dm").split(",");
// AV_VPS="1920x1080,2560x1440" begrenzt die Fenstergroessen (Standard: alle drei)
const VPS = process.env.AV_VPS ? process.env.AV_VPS.split(",").map((v) => v.split("x").map(Number)) : [[1920, 1080], [2560, 1440], [1710, 1112]];
mkdirSync(OUT, { recursive: true });
const LOG = path.join(OUT, `${PRAEFIX}-messung.jsonl`);
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);

const MASSE = `(() => {
  const vw = innerWidth, vh = innerHeight, se = document.scrollingElement;
  window.scrollTo(0, 99999);
  const versuch = window.scrollY;
  window.scrollTo(0, 0);
  const flussig = (e) => { for (let x = e; x && x !== document.documentElement; x = x.parentElement) if (getComputedStyle(x).position === "fixed") return false; return true; };
  let tief = null, tiefB = 0;
  for (const e of document.body.querySelectorAll("*")) {
    const st = getComputedStyle(e);
    if (st.display === "none" || st.visibility === "hidden") continue;
    const b = e.getBoundingClientRect();
    if (b.width < 2 || b.height < 2 || !flussig(e)) continue;
    if (b.bottom + window.scrollY >= tiefB) { tiefB = b.bottom; tief = (e.id ? "#" + e.id : "") + "." + String(e.className && e.className.baseVal === undefined ? e.className : "").split(" ")[0] + "<" + e.tagName.toLowerCase() + ">"; }
  }
  const cv = document.querySelector("#cv") || document.querySelector("#mdffaCv");
  const cb = cv ? cv.getBoundingClientRect() : null;
  const hud = document.querySelector(".oly-hud-erlebnis");
  const hb = hud ? hud.getBoundingClientRect() : null;
  const bue = document.querySelector(".oly-arena-buehne");
  return { vw, vh, scroll: [se.scrollWidth, se.scrollHeight, vw, vh], versuch, htmlOverflow: getComputedStyle(document.documentElement).overflow, bodyOverflow: getComputedStyle(document.body).overflow,
    voll: bue ? bue.dataset.voll : null, unten: [tief, Math.round(tiefB)], cv: cb ? [Math.round(cb.left), Math.round(cb.top), Math.round(cb.width), Math.round(cb.height)] : null,
    hud: hb ? [Math.round(hb.left), Math.round(hb.top), Math.round(hb.width), Math.round(hb.height)] : null };
})()`;

async function main() {
  const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  try {
    for (const d of DISZ) {
      console.log(`=== ${d}: Vorbereitung`);
      let ok = false;
      for (let versuch = 0; versuch < 4 && !ok; versuch += 1) {
        const p = spawnSync("npx", ["tsx", "scripts/arena-alle-disziplinen-vorbereiten.ts", SAVE, TEAM, d], {
          cwd: W, encoding: "utf8", timeout: 900_000,
          env: { ...process.env, OLY_APP_SQLITE_PATH: SQLITE, OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0" },
        });
        const letzte = (p.stdout + p.stderr).trim().split("\n").slice(-1)[0];
        console.log(letzte);
        ok = p.status === 0 && /status=ready/.test(letzte);
        if (!ok) await new Promise((r) => setTimeout(r, 30_000));
      }
      if (!ok) { console.log("Vorbereitung gescheitert"); continue; }
      const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: "dark" });
      const page = await ctx.newPage();
      page.setDefaultTimeout(240_000);
      const messe = async (name) => {
        await page.mouse.move(2, 2);
        await page.screenshot({ path: path.join(OUT, `${PRAEFIX}-${d}-${name}.png`) });
        const m = await page.evaluate(MASSE).catch((e) => ({ fehler: String(e).slice(0, 120) }));
        appendFileSync(LOG, JSON.stringify({ d, name, ...m }) + "\n");
        console.log(`  ${name}: scroll=${JSON.stringify(m.scroll)} versuch=${m.versuch} html=${m.htmlOverflow} voll=${m.voll} unten=${JSON.stringify(m.unten)} cv=${JSON.stringify(m.cv)}`);
      };
      const url = `http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`;
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 600_000 });
      for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
      const zur = page.getByText(/Zur (Battle )?Arena/i).first();
      await zur.waitFor({ state: "visible", timeout: 120_000 }).catch(() => console.log("  kein Zur-Arena-Knopf"));
      await messe("00-seite");
      await zur.click().catch(() => undefined);
      const st = page.getByTestId("arena-vorstellung-start");
      await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 240_000 }).catch(() => undefined);
      await page.waitForTimeout(2500);
      for (const [w, h] of VPS) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(1500); await messe(`01-bereit-${w}`); }
      await page.setViewportSize({ width: VPS[0][0], height: VPS[0][1] });
      await page.waitForTimeout(800);
      if (await st.isVisible().catch(() => false)) { await st.click().catch(() => undefined); await page.waitForTimeout(2500); }
      await page.evaluate(() => {
        const spd = document.getElementById("spd") || document.getElementById("mdffaSpeedBtn");
        for (let i = 0; i < 3 && spd && !/4/.test(spd.textContent || ""); i += 1) spd.click();
        const play = document.getElementById("play") || document.getElementById("mdffaStart");
        if (play && !/Pause/i.test(play.textContent || "")) play.click();
      });
      await page.waitForTimeout(6000);
      for (const [w, h] of VPS) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(1500); await messe(`02-lauf-${w}`); }
      await ctx.close();
      await new Promise((r) => setTimeout(r, 10_000));
    }
  } finally {
    await browser.close();
  }
}
void main();
