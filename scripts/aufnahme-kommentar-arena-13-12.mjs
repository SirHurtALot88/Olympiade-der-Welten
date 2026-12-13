// AUFNAHME KOMMENTAR-ABSPIELER IN DER ECHTEN APP (13.12.): Produktions-Server auf der Spielstand-KOPIE, Spieltag mit Zeitfahren vorbereitet
// (scripts/arena-alle-disziplinen-vorbereiten.ts). Der Cloud-Browser hat kein Audiogeraet, ein Video traegt deshalb keinen Ton: die Seite
// protokolliert jeden WIRKLICHEN play()/pause()/ended-Aufruf der Kommentar-Dateien (Wandzeit), und mit ffmpeg wird aus genau diesem Protokoll
// die Tonspur gelegt (dieselben Dateien, dieselben Einsatzzeiten, dieselbe Lautstaerke wie in der App). Die Bilder sind das echte Video.
// Aufruf: AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3377 AV_QA=qa3 node scripts/aufnahme-kommentar-arena-13-12.mjs <ordner> [--sek=120] [--tempo2ab=45] [--vp=1920x1080]
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [OUT] = args.filter((a) => !a.startsWith("--"));
const PORT = process.env.AV_PORT || "3377", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "D-P", QA = process.env.AV_QA || "";
const MAXS = +flag("sek", "130"), TEMPO2AB = +flag("tempo2ab", "45"), VP = flag("vp", "1920x1080").split("x").map(Number);
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium"].find(existsSync);
const protokoll = { qa: QA, konsole: [], kommentar: null };
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
try {
  const ctx = await browser.newContext({ viewport: { width: VP[0], height: VP[1] }, deviceScaleFactor: 1, colorScheme: "dark", recordVideo: { dir: OUT, size: { width: VP[0], height: VP[1] } } });
  // Wiedergabeprotokoll der Kommentar-Dateien (nur Beobachtung, aendert nichts am Abspielen)
  await ctx.addInitScript(() => {
    window.__komLog = [];
    const orig = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      try {
        if (/\/audio\/kommentar\//.test(this.src) && !this.__logAn) {
          this.__logAn = true;
          const e = { url: new URL(this.src).pathname, start: Date.now(), vol: this.volume, ende: null, art: null };
          window.__komLog.push(e);
          this.addEventListener("ended", () => { e.ende = Date.now(); e.art = "ended"; });
          this.addEventListener("pause", () => { if (e.ende == null) { e.ende = Date.now(); e.art = "pause"; e.volEnde = this.volume; } });
        }
      } catch (err) { /* nur Protokoll */ }
      return orig.apply(this, arguments);
    };
  });
  const page = await ctx.newPage();
  const videoT0 = Date.now();
  page.setDefaultTimeout(240000);
  page.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") protokoll.konsole.push(m.text().slice(0, 200)); });
  page.on("response", (r) => { if (r.status() >= 400) protokoll.konsole.push(r.status() + " " + r.url().replace(/^http:\/\/localhost:\d+/, "")); });
  await page.goto(`http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
  const zur = page.getByText(/Zur (Battle )?Arena/i).first();
  await zur.waitFor({ state: "visible", timeout: 120000 }).catch(() => console.log("kein Zur-Arena-Knopf"));
  await zur.click().catch(() => undefined);
  const st = page.getByTestId("arena-vorstellung-start");
  await Promise.race([st.waitFor({ state: "visible", timeout: 120000 }), page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 120000 })]).catch(() => undefined);
  if (await st.isVisible().catch(() => false)) { await st.click().catch(() => undefined); await page.waitForTimeout(2500); }
  await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 120000 }).catch(() => undefined);
  await page.waitForFunction(() => window.__arena && window.__arena.zfProbe && window.__arena.kommentarProbe, null, { timeout: 120000 });
  await page.evaluate(() => window.__arena.kulisseQa("etappe-vulkan"));
  await page.evaluate(() => window.__arena.setDisc("time-trial")); await page.waitForTimeout(1500);
  await page.evaluate(() => window.__arena.zfAnsicht("iso"));
  if (QA) await page.evaluate((q) => window.__arena.bahnKontakt(q), QA);
  protokoll.vorStart = await page.evaluate(() => window.__arena.kommentarProbe());
  const lauf0 = Date.now();
  await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
  const tempo = () => page.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
  const stelle = async (ziel) => { for (let i = 0; i < 6 && !(await tempo()).includes(ziel); i++) await page.evaluate(() => document.getElementById("spd").click()); };
  const probe = () => page.evaluate(() => ({ z: window.__arena.zfProbe(), k: window.__arena.kommentarProbe() }));
  protokoll.zeitlinie = [];
  let tempo2 = false;
  while ((Date.now() - lauf0) / 1000 < MAXS) {
    await page.waitForTimeout(2000);
    const p = await probe();
    if (!tempo2 && p.z.rennT >= TEMPO2AB) { await stelle("2×"); tempo2 = true; }
    protokoll.zeitlinie.push({ wall: +((Date.now() - lauf0) / 1000).toFixed(1), rennT: +p.z.rennT.toFixed(1), done: p.z.done, laeuft: p.k.laeuft && p.k.laeuft.id, wartend: p.k.wartend });
    if (p.z.done) break;
  }
  await page.waitForTimeout(9000);   // Schlussworte ausklingen lassen
  await page.screenshot({ path: path.join(OUT, "endbild.png") });
  protokoll.kommentar = await page.evaluate(() => window.__arena.kommentarProbe());
  protokoll.wiedergabe = await page.evaluate(() => window.__komLog);
  protokoll.videoT0 = videoT0;
  protokoll.videoDatei = await page.video().path().catch(() => null);
  await ctx.close();
  protokoll.videoDatei = await page.video().path();
} finally { await browser.close(); }
writeFileSync(path.join(OUT, "wiedergabe.json"), JSON.stringify(protokoll, null, 1) + "\n");
console.log(JSON.stringify(protokoll.konsole.slice(0, 6)));
console.log("gespielt:", (protokoll.kommentar?.gespielt || []).map((g) => g.id + (g.name ? "(" + g.name + ")" : "")).join(", "));
console.log("video:", protokoll.videoDatei);
