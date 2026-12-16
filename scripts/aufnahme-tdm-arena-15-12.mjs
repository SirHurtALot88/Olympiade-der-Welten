// SICHTPRUEFUNG TDM-ARENEN IN DER ECHTEN APP (15.12., P4b, docs/design/tdm-benchmark-bau-13-12.md). Produktions-Server (`npm run build`, `npm run start`) auf einer SPIELSTAND-KOPIE.
// Aufruf: AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3217 flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-tdm-arena-15-12.mjs <ordner> <kulisse: frost|basis|lava> [--vps=1920x1080,2560x1440]
// Der Spieltag der Kopie hat kein TDM: die Disziplin wird per setDisc("tdm") in die Arena gelegt (Aufnahme-Artefakt), die Kulisse per kulisseQa(<id>).
// Bilder: anpfiff (Totale vor dem Start), gefecht (Totale im Lauf), nah (freier Modus, Kamera folgt einer Figur, Nahaufnahme).
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { pruefKader } from "./lib/pruefkader.mjs";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [OUT, KULISSE] = args.filter((a) => !a.startsWith("--"));
const PORT = process.env.AV_PORT || "3217", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "D-P";
const VPS = flag("vps", "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
const FIGUR = Number(flag("figur", "3"));
if (!SAVE || !OUT || !KULISSE) throw new Error("AV_SAVE, Ordner und Kulisse noetig");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
const konsole = [];
try {
  const page = await (await browser.newContext({ viewport: { width: VPS[0][0], height: VPS[0][1] }, deviceScaleFactor: 1, colorScheme: "dark" })).newPage();
  page.setDefaultTimeout(240000);
  page.on("pageerror", (e) => konsole.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") konsole.push(m.text().slice(0, 200)); });
  await page.goto(`http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
  const zur = page.getByText(/Zur (Battle )?Arena/i).first();
  await zur.waitFor({ state: "visible", timeout: 10000 }).catch(() => undefined);
  await zur.click().catch(() => undefined);
  const st = page.getByTestId("arena-vorstellung-start");
  await Promise.race([st.waitFor({ state: "visible", timeout: 60000 }), page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 60000 })]).catch(() => undefined);
  if (await st.isVisible().catch(() => false)) { await st.click().catch(() => undefined); await page.waitForTimeout(2500); }
  await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 120000 }).catch(() => undefined);
  const ansehen = page.getByText(/Arena ansehen/).first();
  if (await ansehen.isVisible().catch(() => false)) { await ansehen.click().catch(() => undefined); await page.waitForTimeout(800); }
  await page.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.kulisseQa, null, { timeout: 120000 });
  const fam = pruefKader(); await page.evaluate(([k, fam]) => { const a = window.__arena; if (a.arenaKern) a.arenaKern("neu"); if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); a.setDisc("tdm"); a.kulisseQa(k); }, [KULISSE, fam]);   // 15.12.: Kader MIT Bild   // arenaKern "neu": der alte Spielstand CF1 hat den Stempel noch nicht (Aufnahme-Artefakt)
  await page.waitForTimeout(6000);
  const thema = await page.evaluate(() => window.__arena.tdmBuehne());
  console.log("buehne", JSON.stringify(thema));
  const mach = async (name) => {
    for (const [w, h] of VPS) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(900); await page.mouse.move(2, 2);
      await page.screenshot({ path: path.join(OUT, `${KULISSE}-${name}-${w}.jpg`), type: "jpeg", quality: 90 });
    }
    await page.setViewportSize({ width: VPS[0][0], height: VPS[0][1] }); await page.waitForTimeout(300);
  };
  const pausiert = () => page.evaluate(() => { const p = document.getElementById("play"); return !!p && !/Pause/i.test(p.textContent || ""); });
  const setzePlay = async (an) => { if ((await pausiert()) === an) await page.evaluate(() => document.getElementById("play").click()); };
  await mach("anpfiff");
  await setzePlay(true);
  await page.waitForTimeout(25000);
  await setzePlay(false); await page.waitForTimeout(400);
  await mach("gefecht");
  const frei = await page.evaluate((f) => { const A = window.__arena; return A.regieFrei ? !!A.regieFrei({ figur: f }) : null; }, FIGUR);
  console.log("frei", frei);
  await setzePlay(true); await page.waitForTimeout(2500); await setzePlay(false); await page.waitForTimeout(400);
  await mach("nah");
} finally { await browser.close(); }
console.log("konsole", JSON.stringify(konsole.slice(0, 6)));
