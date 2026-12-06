// Aufnahmen "Bahn-Chassis hinter den Spielerkarten" (06.12., docs/design/bahn-seitenrand-06-12.md).
// Der Spieltag der SPIELSTAND-KOPIE ist schon vorbereitet (scripts/arena-alle-disziplinen-vorbereiten.ts, AHD_MATCHDAY=...); dieses Skript
// oeffnet die Arena in der echten App, startet das Rennen (Tempo 4) und nimmt bei 1920x1080 und 2560x1440 die Bahn vor dem Start und im Lauf auf,
// dazu die Masse der Karten (`.kol.l` / `.kol.r`) und was die Engine als Seitenrand kennt (`__arena.seitenRand()`).
//   BS_SAVE=<saveId> BS_TEAM=D-P BS_PORT=3217 flock /tmp/oly-aufnahme.lock node scripts/bahn-seitenrand-aufnahmen.mjs <ausgabeOrdner> <praefix> <label>
import { chromium } from "playwright";
import { existsSync, mkdirSync, appendFileSync, readFileSync } from "node:fs";
import path from "node:path";

const PORT = process.env.BS_PORT || "3217";
const SAVE = process.env.BS_SAVE;
const TEAM = process.env.BS_TEAM || "D-P";
if (!SAVE) throw new Error("BS_SAVE fehlt");
const OUT = path.resolve(process.argv[2] || "docs/design/bahn-seitenrand-06-12");
const PRAEFIX = process.argv[3] || "vorher";
const LABEL = process.argv[4] || "spurt";
const VPS = (process.env.BS_VPS || "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
const WARTE = Number(process.env.BS_WARTE || 6000);
mkdirSync(OUT, { recursive: true });
const LOG = path.join(OUT, `${PRAEFIX}-messung.jsonl`);
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);

const MASSE = `(() => {
  const vw = innerWidth, vh = innerHeight, se = document.scrollingElement;
  const cv = document.querySelector("#cv");
  const cb = cv ? cv.getBoundingClientRect() : null;
  const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; };
  let sr = null; try { sr = window.__arena && window.__arena.seitenRand ? window.__arena.seitenRand() : null; } catch (e) { sr = String(e).slice(0, 80); }
  return { vw, vh, scroll: [se.scrollWidth, se.scrollHeight], cv: cb ? [Math.round(cb.left), Math.round(cb.top), Math.round(cb.width), Math.round(cb.height)] : null,
    kolL: r(".kol.l"), kolR: r(".kol.r"), seitenRand: sr };
})()`;

async function main() {
  const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  try {
    const ctx = await browser.newContext({ viewport: { width: VPS[0][0], height: VPS[0][1] }, deviceScaleFactor: 1, colorScheme: "dark" });
    const page = await ctx.newPage();
    // BS_ENGINE_ALT=<datei>: die Engine-Gesamtdatei dieses Laufs durch einen aelteren Stand ersetzen (Vorher-Bilder ohne Rueckbau).
    if (process.env.BS_ENGINE_ALT) {
      const alt = readFileSync(process.env.BS_ENGINE_ALT);
      await page.route("**/battle-mode.engine.js*", (r) => r.fulfill({ status: 200, contentType: "application/javascript", body: alt }));
    }
    page.setDefaultTimeout(240_000);
    const messe = async (name) => {
      await page.mouse.move(2, 2);
      await page.screenshot({ path: path.join(OUT, `${PRAEFIX}-${LABEL}-${name}.png`) });
      const m = await page.evaluate(MASSE).catch((e) => ({ fehler: String(e).slice(0, 120) }));
      appendFileSync(LOG, JSON.stringify({ label: LABEL, name, ...m }) + "\n");
      console.log(`  ${name}: scroll=${JSON.stringify(m.scroll)} cv=${JSON.stringify(m.cv)} kolL=${JSON.stringify(m.kolL)} kolR=${JSON.stringify(m.kolR)} seitenRand=${JSON.stringify(m.seitenRand)}`);
    };
    const url = `http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`;
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 600_000 });
    for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
    const zur = page.getByText(/Zur (Battle )?Arena/i).first();
    await zur.waitFor({ state: "visible", timeout: 120_000 }).catch(() => console.log("  kein Zur-Arena-Knopf"));
    await zur.click().catch(() => undefined);
    const st = page.getByTestId("arena-vorstellung-start");
    await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 240_000 }).catch(() => undefined);
    await page.waitForTimeout(2500);
    for (const [w, h] of VPS) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(1500); await messe(`01-bereit-${w}`); }
    await page.setViewportSize({ width: VPS[0][0], height: VPS[0][1] });
    await page.waitForTimeout(800);
    if (await st.isVisible().catch(() => false)) { await st.click().catch(() => undefined); await page.waitForTimeout(2500); }
    await page.evaluate(() => {
      const spd = document.getElementById("spd");
      for (let i = 0; i < 3 && spd && !/4/.test(spd.textContent || ""); i += 1) spd.click();
      const play = document.getElementById("play");
      if (play && !/Pause/i.test(play.textContent || "")) play.click();
    });
    await page.waitForTimeout(WARTE);
    for (const [w, h] of VPS) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(1500); await messe(`02-lauf-${w}`); }
    await page.waitForTimeout(WARTE * 2);
    for (const [w, h] of VPS) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(1500); await messe(`03-spaeter-${w}`); }
    await ctx.close();
  } finally {
    await browser.close();
  }
}
void main();
