// SICHTPRUEFUNG LAUFRICHTUNG IN DER ECHTEN APP (13.12.): Produktions-Server auf der Spielstand-KOPIE, Spieltag vorbereitet wie bei
// scripts/aufnahme-zeitfahren-iso-app.mjs. Nimmt in festen Rennzeit-Schritten (Sim-Sekunden, Tempo 1x) je ein Bild und die Sonden
// zfBlickProbe (Sektor, gezeigte Richtung) und zfIsoProbe (Bildpunkte) auf. Auswertung: scripts/laufrichtung-kontaktbogen.py.
//   AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3377 flock /tmp/oly-aufnahme.lock node scripts/aufnahme-laufrichtung-app-13-12.mjs <ordner> <praefix> --kulisse=etappe-vulkan [--von=0 --bis=90 --schritt=1] [--strecke=<seed>]
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [OUT, PRAEFIX] = args.filter((a) => !a.startsWith("--"));
const PORT = process.env.AV_PORT || "3377", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "D-P";
const KULISSE = flag("kulisse", null), STRECKE = flag("strecke", null), VON = Number(flag("von", "0")), BIS = Number(flag("bis", "90")), SCHRITT = Number(flag("schritt", "1"));
const [VW, VH] = flag("vps", "1920x1080").split("x").map(Number);
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const protokoll = { kulisse: KULISSE, strecke: STRECKE, bilder: [], konsole: [] };
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
try {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  await page.goto(`http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
  const zur = page.getByText(/Zur (Battle )?Arena/i).first();
  await zur.waitFor({ state: "visible", timeout: 120000 }).catch(() => console.log("kein Zur-Arena-Knopf"));
  await zur.click().catch(() => undefined);
  const st = page.getByTestId("arena-vorstellung-start");
  await Promise.race([st.waitFor({ state: "visible", timeout: 120000 }), page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 120000 })]).catch(() => undefined);
  if (await st.isVisible().catch(() => false)) { await st.click().catch(() => undefined); await page.waitForTimeout(2500); }
  await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 120000 }).catch(() => undefined);
  await page.waitForFunction(() => window.__arena && window.__arena.zfProbe, null, { timeout: 120000 });
  if (KULISSE) await page.evaluate((k) => window.__arena.kulisseQa(k), KULISSE);
  await page.evaluate(() => window.__arena.zfAnsicht("iso"));
  if (STRECKE) await page.evaluate((v) => window.__arena.zfStrecke(v), STRECKE);
  await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__arena.testKader({ heim: ["Draco", "Lava Golem", "Krolach", "Johanna", "Gram", "King Arlen Morgolor"], gast: ["Camille", "Xelara", "Abu T", "Akali", "Alyssa", "Amber"] }));
  const tempo = () => page.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
  const stelle = async (ziel) => { for (let i = 0; i < 6 && !(await tempo()).includes(ziel); i++) await page.evaluate(() => document.getElementById("spd").click()); };
  await stelle("1×");
  for (let t = VON; t <= BIS; t += SCHRITT) {
    const jetzt = await page.evaluate(() => window.__arena.zfProbe().rennT);
    if (t - jetzt > 2) { await stelle("4×"); await page.waitForFunction((z) => window.__arena.zfProbe().rennT >= z || window.__arena.zfProbe().done, t - 0.8, { timeout: 600000, polling: 50 }); await stelle("1×"); }
    await page.waitForFunction((z) => window.__arena.zfProbe().rennT >= z || window.__arena.zfProbe().done, t, { timeout: 600000, polling: 20 });
    const name = `${PRAEFIX}-t${String(Math.round(t * 10)).padStart(4, "0")}.jpg`;
    await page.screenshot({ path: path.join(OUT, name), type: "jpeg", quality: 90 });
    const m = await page.evaluate(() => { const cv = document.getElementById("cv"), r = cv.getBoundingClientRect(); const k = window.__arena.zfIsoProbe(); return { rect: [r.left, r.top, r.width, r.height], cv: [cv.width, cv.height], rennT: k.rennT, einstellung: k.einstellung, fokus: k.fokus, bild: k.bild, blick: window.__arena.zfBlickProbe() }; });
    protokoll.bilder.push({ name, ...m });
    if (process.env.AV_LOG) console.log(t, m.rennT, m.einstellung, m.blick.length);
    if (await page.evaluate(() => window.__arena.zfProbe().done)) break;
  }
  protokoll.karte = await page.evaluate(() => { try { return window.__arena.zfStreckeKarte && window.__arena.zfStreckeKarte(1344); } catch (e) { return null; } }).catch(() => null);
  if (protokoll.karte) { writeFileSync(path.join(OUT, `${PRAEFIX}-karte.jpg`), Buffer.from(protokoll.karte.split(",")[1], "base64")); delete protokoll.karte; }
} finally { await browser.close(); }
writeFileSync(path.join(OUT, `${PRAEFIX}.json`), JSON.stringify(protokoll) + "\n");
console.log(protokoll.konsole.slice(0, 5), protokoll.bilder.length, "Bilder");
