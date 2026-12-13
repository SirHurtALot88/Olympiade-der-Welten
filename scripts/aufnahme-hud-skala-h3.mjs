// SICHTPRUEFUNG HUD-GROESSE (13.12., H3): Arena in der echten App oeffnen, den Regler der Bedienleiste auf 70/100/140 % stellen und je
// Fenstergroesse aufnehmen. Je Stufe wird gemessen: Seitenscroll, Ueberlappung der HUD-Teile (.hud-Kinder des Overlays), abgeschnittener Text.
// Aufruf: AV_SAVE=<saveId> AV_TEAM=T-G AV_PORT=3391 flock /tmp/oly-aufnahme.lock node scripts/aufnahme-hud-skala-h3.mjs <ordner> <praefix> <disziplin> [--stufen=70,100,140] [--vps=1920x1080,2560x1440] [--sek=20]
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [OUT, PRAEFIX, DISZ] = args.filter((a) => !a.startsWith("--"));
const PORT = process.env.AV_PORT || "3391", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "T-G";
const STUFEN = flag("stufen", "70,100,140").split(",").map(Number);
const VPS = flag("vps", "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
const SEK = Number(flag("sek", "20"));
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const protokoll = { disziplin: DISZ, bilder: [], konsole: [] };

const MESSEN = `(() => {
  const se = document.scrollingElement;
  const host = document.querySelector(".oly-hud-erlebnis");
  const teile = [];
  if (host) for (const e of host.children) {
    if (!(e instanceof HTMLElement) || !e.classList.contains("hud")) continue;
    const st = getComputedStyle(e); if (st.display === "none" || st.visibility === "hidden") continue;
    const b = e.getBoundingClientRect(); if (b.width < 2 || b.height < 2) continue;
    teile.push({ n: e.className.replace(/\\s+/g, "."), x: Math.round(b.left), y: Math.round(b.top), r: Math.round(b.right), u: Math.round(b.bottom) });
  }
  const ueber = [];
  for (let i = 0; i < teile.length; i++) for (let j = i + 1; j < teile.length; j++) {
    const a = teile[i], b = teile[j];
    if (a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.u - 1 && b.y < a.u - 1) ueber.push(a.n + " x " + b.n);
  }
  const abgeschnitten = [];
  if (host) for (const e of host.querySelectorAll("*")) {
    if (!(e instanceof HTMLElement)) continue;
    const st = getComputedStyle(e);
    if ((st.overflow === "hidden" || st.textOverflow === "ellipsis") && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && e.textContent && e.textContent.trim()) abgeschnitten.push(e.className + ":" + e.textContent.trim().slice(0, 24));
  }
  const vw = innerWidth, vh = innerHeight;
  const ausserhalb = teile.filter((t) => t.x < -1 || t.r > vw + 1 || t.y < -1 || t.u > vh + 1).map((t) => t.n);
  const cv = document.querySelector("#cv"); const cb = cv ? cv.getBoundingClientRect() : null;
  return { scroll: [se.scrollWidth, se.scrollHeight, vw, vh], teile: teile.length, ueber, abgeschnitten: abgeschnitten.slice(0, 8), ausserhalb, cv: cb ? [Math.round(cb.width), Math.round(cb.height)] : null, r: host ? getComputedStyle(host).fontSize : null };
})()`;

const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
try {
  const ctx = await browser.newContext({ viewport: { width: VPS[0][0], height: VPS[0][1] }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  const log = (m) => console.log(new Date().toISOString().slice(11, 19), m);
  page.on("close", () => log("page closed"));
  page.setDefaultTimeout(240000);
  page.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") protokoll.konsole.push(m.text().slice(0, 200)); });
  await page.goto(`http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
  const zur = page.getByText(/Zur (Battle )?Arena/i).first();
  await zur.waitFor({ state: "visible", timeout: 120000 });
  await zur.click();
  log("nach Zur Buehne");
  const st = page.getByTestId("arena-vorstellung-start");
  await Promise.race([st.waitFor({ state: "visible", timeout: 120000 }), page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 120000 })]).catch(() => undefined);
  if (await st.isVisible().catch(() => false)) { await st.click().catch(() => undefined); await page.waitForTimeout(2500); }
  log("vor HUD");
  await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 120000 }).catch(async (e) => { await page.screenshot({ path: path.join(OUT, "_fehler.png") }); throw e; });
  log("HUD da"); await page.screenshot({ path: "/tmp/h3-hud-da.png" });
  await page.waitForFunction(() => window.__arena, null, { timeout: 60000 }); log("arena da");
  if (process.env.AV_SETDISC) { await page.evaluate((d) => window.__arena.setDisc(d), process.env.AV_SETDISC); await page.waitForTimeout(1500); }
  await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
  log("play gedrueckt");
  // Spielzeit vorspulen: Tempo 4x bis SEK vergangen sind, dann 1x (Szene steht fuer alle Stufen gleich; wir pausieren dann nicht, nur kurz)
  const tempo = () => page.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
  for (let i = 0; i < 6 && !(await tempo()).includes("4×"); i++) await page.evaluate(() => document.getElementById("spd").click());
  await page.waitForTimeout(SEK * 250);
  for (let i = 0; i < 6 && !(await tempo()).includes("1×"); i++) await page.evaluate(() => document.getElementById("spd").click());
  await page.evaluate(() => { const play = document.getElementById("play"); if (play && /Pause/i.test(play.textContent || "")) play.click(); });   // anhalten: gleiche Szene fuer alle Stufen
  for (const [w, h] of VPS) {
    await page.setViewportSize({ width: w, height: h });
    for (const stufe of STUFEN) {
      const knopf = page.locator('[data-hud-erlebnis-knopf="groesse"]');
      if (!(await page.getByTestId("arena-hud-groesse-regler").isVisible().catch(() => false))) await knopf.click();
      await page.getByTestId("arena-hud-groesse-regler").fill(String(stufe));
      const wert = await page.getByTestId("arena-hud-groesse-wert").textContent();
      await page.waitForTimeout(400);
      const mitPop = `${PRAEFIX}-${stufe}-${w}-regler.png`;
      if (stufe === 140 || stufe === 70) await page.screenshot({ path: path.join(OUT, mitPop) });
      await page.keyboard.press("Escape"); await page.waitForTimeout(150); await page.mouse.move(2, 2);
      await page.waitForTimeout(500);
      const name = `${PRAEFIX}-${stufe}-${w}.png`;
      await page.screenshot({ path: path.join(OUT, name) });
      protokoll.bilder.push({ name, wert: (wert || "").trim(), ...(await page.evaluate(MESSEN)), gespeichert: await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith("oly.arena-hud.groesse")))) });
    }
  }
  // Zuruecksetzen pruefen
  await page.locator('[data-hud-erlebnis-knopf="groesse"]').click();
  await page.getByTestId("arena-hud-groesse-reset").click();
  protokoll.nachReset = { wert: (await page.getByTestId("arena-hud-groesse-wert").textContent())?.trim(), gespeichert: await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("oly.arena-hud.groesse"))) };
} finally { await browser.close(); }
writeFileSync(path.join(OUT, `${PRAEFIX}.json`), JSON.stringify(protokoll, null, 1) + "\n");
for (const b of protokoll.bilder) console.log(b.name, b.wert, "scroll", b.scroll.join("x"), "teile", b.teile, "ueber", JSON.stringify(b.ueber), "abgeschn", JSON.stringify(b.abgeschnitten), "aus", JSON.stringify(b.ausserhalb), "cv", b.cv && b.cv.join("x"), "r", b.r);
console.log(JSON.stringify(protokoll.nachReset), JSON.stringify(protokoll.konsole.slice(0, 5)));
