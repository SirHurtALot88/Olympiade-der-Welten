// SICHTPRUEFUNG ZEITFAHREN ISO IN DER ECHTEN APP (12.12.): Produktions-Server auf der Spielstand-KOPIE, Spieltag vorbereitet mit
// scripts/arena-alle-disziplinen-vorbereiten.ts (AHD_MATCHDAY=matchday-6 ... time-trial). Aufnahmen bei 1920x1080 und 2560x1440 an mehreren
// Rennzeiten. Aufruf: AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3377 flock /tmp/oly-aufnahme.lock node scripts/aufnahme-zeitfahren-iso-app.mjs <ordner> <praefix> [--zeiten=2,12,30,60] [--ansicht=iso|seite]
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [OUT, PRAEFIX] = args.filter((a) => !a.startsWith("--"));
const PORT = process.env.AV_PORT || "3377", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "D-P";
const ZEITEN = flag("zeiten", "2,12,30,60").split(",").map(Number), ANSICHT = flag("ansicht", "iso");
const WELT = flag("welt", null), KULISSE = flag("kulisse", null), VIDEO = flag("video", null), STRECKE = flag("strecke", null);   // --strecke=<Seed-Text|fest>: Strecke der Hoellenschlund-Welt erzwingen (sonst aus dem Spiel);   // --kulisse=etappe-vulkan pinnt die Kulisse (Welt wie im Spiel); --welt=hoellenschlund erzwingt die Welt; --video=<ordner> nimmt ein webm der ganzen Sitzung auf (nur bei einem Viewport sinnvoll)
const TYP = flag("typ", null);   // --typ=flach|bergig|kopfstein|dirt|klassisch (14.12.): Streckentyp per Messhebel erzwingen (der Live-Spielstand zieht erst ab der naechsten Saison)
const VPS = (flag("vps", "1920x1080,2560x1440")).split(",").map((v) => v.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const protokoll = { ansicht: ANSICHT, bilder: [], konsole: [] };
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
try {
  const ctx = await browser.newContext({ viewport: { width: VPS[0][0], height: VPS[0][1] }, deviceScaleFactor: 1, colorScheme: "dark", ...(VIDEO ? { recordVideo: { dir: VIDEO, size: { width: VPS[0][0], height: VPS[0][1] } } } : {}) });
  const t0 = Date.now();
  const page = await ctx.newPage();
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
  // Steht der Spieltag schon im Endstand (gebuchte Disziplin), liegt der Spielende-Bildschirm ueber der Arena: „Arena ansehen“ blendet ihn aus.
  const arenaAnsehen = async () => { const b = page.getByText(/Arena ansehen/).first(); if (await b.isVisible().catch(() => false)) { await b.click().catch(() => undefined); await page.waitForTimeout(800); } };
  await arenaAnsehen();
  await page.waitForFunction(() => window.__arena && window.__arena.zfProbe, null, { timeout: 120000 });
  if (TYP) await page.evaluate((t) => window.__arena.zeitfahrenTyp(t), TYP);
  if (KULISSE) await page.evaluate((k) => window.__arena.kulisseQa(k), KULISSE);   // --kulisse=etappe-vulkan: die Welt kommt wie im Spiel aus der Kulisse (kein Umschalten)
  if (process.env.AV_SETDISC !== "0") { await page.evaluate(() => window.__arena.setDisc("time-trial")); await page.waitForTimeout(1500); }
  await arenaAnsehen();
  await page.evaluate((a) => window.__arena.zfAnsicht(a), ANSICHT);
  if (WELT) await page.evaluate((v) => window.__arena.zfIsoWelt(v), WELT);
  if (STRECKE) await page.evaluate((v) => window.__arena.zfStrecke(v), STRECKE);
  protokoll.videoStartSek = (Date.now() - t0) / 1000;   // ab hier laeuft das Rennen: mit ffmpeg -ss davor abschneiden
  await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
  await page.waitForTimeout(1500);
  if (process.env.AV_GROESSEN) await page.evaluate((g) => window.__arena.testKader({ groessen: g }), JSON.parse(process.env.AV_GROESSEN));   // nur Aufnahme: Zeichen-Groessen der echten Spieler setzen, keine Namen
  else if (process.env.AV_TESTKADER === "1") await page.evaluate(() => window.__arena.testKader({ heim: ["Draco", "Lava Golem", "Krolach", "Johanna", "Gram", "King Arlen Morgolor"], gast: ["Camille", "Xelara", "Abu T", "Akali", "Alyssa", "Amber"] }));
  const tempo = () => page.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
  const stelle = async (ziel) => { for (let i = 0; i < 6 && !(await tempo()).includes(ziel); i++) await page.evaluate(() => document.getElementById("spd").click()); };
  for (const ziel of ZEITEN) {
    const jetzt = await page.evaluate(() => window.__arena.zfProbe().rennT);
    if (ziel - jetzt > 2) { await stelle("4×"); await page.waitForFunction((z) => window.__arena.zfProbe().rennT >= z || window.__arena.zfProbe().done, ziel - 0.8, { timeout: 600000, polling: 50 }); await stelle("1×"); }
    await page.waitForFunction((z) => window.__arena.zfProbe().rennT >= z || window.__arena.zfProbe().done, ziel, { timeout: 600000, polling: 50 });
    for (const [w, h] of VPS) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(700); await page.mouse.move(2, 2);
      const name = `${PRAEFIX}-t${String(ziel).padStart(3, "0")}-${w}.png`;
      await page.screenshot({ path: path.join(OUT, name) });
      const m = await page.evaluate(() => { const se = document.scrollingElement; return { scroll: [se.scrollWidth, se.scrollHeight, innerWidth, innerHeight] }; });
      protokoll.groessen = await page.evaluate(() => window.__arena.zfProbe().laeufer.map((u) => [u.n, u.groesse, u.id]));
      protokoll.bilder.push({ name, ...m, probe: await page.evaluate(() => window.__arena.zfIsoProbe && window.__arena.zfIsoProbe()) });
    }
    await page.setViewportSize({ width: VPS[0][0], height: VPS[0][1] });
  }
  protokoll.strecke = await page.evaluate(() => window.__arena.zfStreckeProbe && window.__arena.zfStreckeProbe());   // Strecke aus Seed: Kruemmung je Zone, Abstaende, Bruecke (61-09)
  protokoll.streckeKarte = await page.evaluate(() => window.__arena.zfStreckeKarte && window.__arena.zfStreckeKarte(1344));
  if (protokoll.streckeKarte) { const { writeFileSync: wf } = await import("node:fs"); wf(path.join(OUT, `${PRAEFIX}-karte.jpg`), Buffer.from(protokoll.streckeKarte.split(",")[1], "base64")); delete protokoll.streckeKarte; }
  if (process.env.AV_KLICK === "1") {
    // Klicktest: Mini-Karte (freie Kamera), Laeufer im Bild (folgen), ins Leere (Regie zurueck)
    const auf = (px, py) => page.evaluate(([x, y]) => { const r = document.getElementById("cv").getBoundingClientRect(); return [r.left + x * r.width / 1240, r.top + y * r.height / 470]; }, [px, py]);
    const probe = () => page.evaluate(() => { const k = window.__arena.zfIsoProbe(); return { e: k.einstellung, frei: k.frei, folgt: k.folgt, fokus: k.fokus, auto: k.auto, bild: k.bild.length, karte: k.karte }; });
    const vorher = await probe(); protokoll.klick = { vorher };
    // 1) Klick auf einen Laeufer im Bild (frisch gelesen): Kamera folgt, Auto aus
    const sicht = await page.evaluate(() => { const k = window.__arena.zfIsoProbe(); return k.bild.filter((q) => q.x > 380 && q.x < 1000 && q.y > 140 && q.y < 400 && q.id !== k.fokus); });
    if (sicht[0]) { const [fx, fy] = await auf(sicht[0].x, sicht[0].y - 22); await page.mouse.click(fx, fy); await page.waitForTimeout(700); protokoll.klick.laeufer = { gewollt: sicht[0].id, ...(await probe()) }; }
    // 2) Klick auf die Mini-Karte: freie Kamera
    const km = vorher.karte; const [mx, my] = await auf(km.x + km.b * 0.62, km.y + km.h * 0.55);
    await page.mouse.click(mx, my); await page.waitForTimeout(900);
    protokoll.klick.karte = await probe(); await page.screenshot({ path: path.join(OUT, `${PRAEFIX}-klick-karte.png`) });
    // 3) Klick ins Leere: Regie zurueck
    const leer = await auf(1100, 200); await page.mouse.click(leer[0], leer[1]); await page.waitForTimeout(700);
    protokoll.klick.leer = await probe(); protokoll.klick.sichtbareLaeufer = sicht.length;
  }
} finally { await browser.close(); }
writeFileSync(path.join(OUT, `${PRAEFIX}.json`), JSON.stringify(protokoll, null, 1) + "\n");
console.log(JSON.stringify(protokoll.klick||null)); console.log(JSON.stringify(protokoll.konsole.slice(0, 5)), protokoll.bilder.map((b) => [b.name, b.scroll.join("x"), b.probe && b.probe.einstellung + "/" + b.probe.stufe].join(":")).join(" | "));
