// SPEZIALISTEN-RAHMEN UND PFEIL IN DER ECHTEN APP (15.12.): Rundfahrt-Etappe (Feld, Frostpass, bergig) mit Stempel streckenAbschnitte im Produktions-Server auf der Spielstand-KOPIE
// (ohne Spieltag vorzubereiten; Disziplin per setDisc). Aufruf: AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3217 flock /tmp/oly-aufnahme.lock node scripts/aufnahme-spezialisten-app-15-12.mjs <ordner> <praefix> [--typ=bergig]
// Bilder: Aufstellung am Start (Rangband und Karten mit Rahmen), dann der erste Pfeil eines Bergfahrers / Sprinters / Spezialisten (Bild 1,2 s nach Beginn).
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [OUT, PRAEFIX] = args.filter((a) => !a.startsWith("--"));
const PORT = process.env.AV_PORT || "3217", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "D-P";
const [VW, VH] = flag("vp", "1920x1080").split("x").map(Number), TYP = flag("typ", "bergig"), PFEIL = flag("pfeile", "berg,sprint,spez").split(",");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const protokoll = { bilder: [], konsole: [] };
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
try {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") protokoll.konsole.push(m.text().slice(0, 200)); });
  await page.goto(`http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
  const zur = page.getByText(/Zur (Battle )?Arena/i).first();
  await zur.waitFor({ state: "visible", timeout: 120000 }).catch(() => console.log("kein Zur-Arena-Knopf"));
  await zur.click().catch(() => undefined);
  const st = page.getByTestId("arena-vorstellung-start");
  await Promise.race([st.waitFor({ state: "visible", timeout: 120000 }), page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 120000 })]).catch(() => undefined);
  if (await st.isVisible().catch(() => false)) { await st.click().catch(() => undefined); await page.waitForTimeout(2500); }
  await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 120000 }).catch(() => undefined);
  // Steht der Spieltag schon im Endstand (gebuchte Disziplin), liegt der Spielende-Bildschirm ueber der Arena: „Arena ansehen“ blendet ihn aus.
  const arenaAnsehen = async () => { const b = page.getByText(/Arena ansehen/).first(); if (await b.isVisible().catch(() => false)) { await b.click().catch(() => undefined); await page.waitForTimeout(800); } };
  await arenaAnsehen();
  await page.waitForFunction(() => window.__arena && window.__arena.zfProbe, null, { timeout: 120000 });
  await page.evaluate((typ) => { const a = window.__arena; a.zeitfahrenRundfahrt([{ art: "feld", typ, gebiet: "frostpass" }, { art: "zeitfahren", typ: "flach", gebiet: "frostpass" }, { art: "feld", typ: "kopfstein", gebiet: "wuestenpfad" }]); a.streckenAbschnitte(1); }, TYP);
  await page.evaluate(() => window.__arena.setDisc("time-trial")); await page.waitForTimeout(1500);
  await arenaAnsehen();
  await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
  const tempo = () => page.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
  const stelle = async (ziel) => { for (let i = 0; i < 6 && !(await tempo()).includes(ziel); i++) await page.evaluate(() => document.getElementById("spd").click()); };
  const bild = async (name) => { await page.mouse.move(2, 2); await page.screenshot({ path: path.join(OUT, `${PRAEFIX}-${name}.png`) }); protokoll.bilder.push(name); };
  await page.waitForFunction(() => window.__arena.zfProbe().rennT >= 1.2, null, { timeout: 120000, polling: 50 });
  await stelle("1×"); await bild("start");
  protokoll.rollen = await page.evaluate(() => window.__arena.zfAbschnitte().rollen);
  await stelle("4×");
  for (const typ of PFEIL) {
    const ok = await page.waitForFunction((t) => { const A = window.__arena, st = A.zfAbschnitte(), pr = A.zfProbe(); if (pr.done) return { ende: true }; const pf = (st.pfeile || []).filter((n) => (st.rollen.find((r) => r.n === n) || {}).typ === t && (pr.laeufer.find((u) => u.n === n) || { pos: 0 }).pos >= 0.2); return pf.length ? { pf, rennT: pr.rennT } : false; }, typ, { timeout: 300000, polling: 40 }).then((h) => h.jsonValue()).catch(() => null);
    if (!ok || ok.ende) { protokoll.bilder.push("kein-" + typ); continue; }
    await page.evaluate((n) => { const a = window.__arena; a.zfAbschnitteQa({ fokus: n }); }, ok.pf[0]);
    await stelle("1×"); await page.waitForTimeout(900); await bild("pfeil-" + typ); protokoll["pfeil-" + typ] = ok;
    await stelle("4×");
  }
} finally { await browser.close(); }
writeFileSync(path.join(OUT, `${PRAEFIX}.json`), JSON.stringify(protokoll, null, 1) + "\n");
console.log(JSON.stringify(protokoll.konsole.slice(0, 5)), protokoll.bilder.join(" | "));
