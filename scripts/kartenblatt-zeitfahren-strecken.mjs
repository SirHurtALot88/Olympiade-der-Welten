// KONTAKTBOGEN DER ZEITFAHR-STRECKEN (14.12.): sechs aufeinanderfolgende Seeds ("blatt-1" bis "blatt-6", nicht ausgesucht) der Hoellenschlund-Welt
// aus der echten App als Karten (zfStreckeKarte) in einem Blatt, mit Grundform und Untergrund je Karte.
// Aufruf: AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3377 node scripts/kartenblatt-zeitfahren-strecken.mjs <ordner> [praefix] [--seeds=blatt-1,blatt-2,...]
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [OUT, PRAEFIX = "kartenblatt"] = args.filter((a) => !a.startsWith("--"));
const PORT = process.env.AV_PORT || "3377", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "D-P";
const SEEDS = flag("seeds", "blatt-1,blatt-2,blatt-3,blatt-4,blatt-5,blatt-6").split(",");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
const karten = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage(); page.setDefaultTimeout(240000);
  await page.goto(`http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
  const zur = page.getByText(/Zur (Battle )?Arena/i).first(); await zur.waitFor({ state: "visible", timeout: 120000 }).catch(() => undefined); await zur.click().catch(() => undefined);
  const st = page.getByTestId("arena-vorstellung-start");
  await Promise.race([st.waitFor({ state: "visible", timeout: 120000 }), page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 120000 })]).catch(() => undefined);
  if (await st.isVisible().catch(() => false)) { await st.click().catch(() => undefined); await page.waitForTimeout(2500); }
  await page.waitForFunction(() => window.__arena && window.__arena.zfProbe, null, { timeout: 120000 });
  await page.evaluate((k) => window.__arena.kulisseQa(k), "etappe-vulkan");
  await page.evaluate(() => window.__arena.setDisc("time-trial")); await page.waitForTimeout(1500);
  await page.evaluate(() => window.__arena.zfAnsicht("iso"));
  for (const seed of SEEDS) {
    await page.evaluate((s) => window.__arena.zfStrecke(s), seed);
    let karte = null;
    for (let i = 0; i < 80 && !karte; i++) { await page.waitForTimeout(400); karte = await page.evaluate(() => window.__arena.zfStreckeKarte && window.__arena.zfStreckeKarte(960)); }
    const probe = await page.evaluate(() => window.__arena.zfStreckeProbe());
    karten.push({ seed, karte, form: probe.erzeugt && probe.erzeugt.form, untergrund: probe.erzeugt && probe.erzeugt.untergrund, seen: probe.erzeugt && probe.erzeugt.seen, laenge: probe.laenge, nahMin: probe.nahMin, randMin: probe.randMin, vulkan: probe.vulkan });
  }
  const b = await ctx.newPage(); await b.setViewportSize({ width: 2000, height: 1250 });
  await b.setContent(`<body style="margin:0;background:#0b0505;color:#e8d8c8;font:20px sans-serif"><div id=g style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:10px"></div></body>`);
  await b.evaluate((ks) => { const g = document.getElementById("g"); for (const k of ks) { const d = document.createElement("div"); d.innerHTML = `<img src="${k.karte}" style="width:100%;display:block"><div style="padding:2px 8px">${k.seed}: ${k.form}, Untergrund ${k.untergrund}, ${k.seen} Lavasee(n), ${Math.round(k.laenge)} m</div>`; g.appendChild(d); } }, karten);
  await b.waitForTimeout(800);
  await b.screenshot({ path: path.join(OUT, `${PRAEFIX}.png`), fullPage: true });
  writeFileSync(path.join(OUT, `${PRAEFIX}.json`), JSON.stringify(karten.map(({ karte, ...r }) => r), null, 1) + "\n");
  console.log(JSON.stringify(karten.map(({ karte, ...r }) => r)));
} finally { await browser.close(); }
