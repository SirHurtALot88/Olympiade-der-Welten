// SICHTPRUEFUNG TDM-REGIE IN DER ECHTEN APP (13.12., TDM-Benchmark P5, docs/design/tdm-benchmark-bau-13-12.md).
// Dev-Server auf einer SPIELSTAND-KOPIE mit TDM-Spiel am Spieltag (wie P3):
//   OLY_APP_SQLITE_PATH=<kopie> OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 IS_WEBPACK_TEST=1 NODE_OPTIONS=--max-old-space-size=6144 PORT=3325 npm run dev
// Aufruf: AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3325 flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-tdm-regie-p5.mjs <ordner> <praefix> [--vps=1920x1080,2560x1440] [--modus=stills|film|spur|alt] [--tempo=2] [--kulisse=frost] [--erzwinge=1]
// stills: je Lage (Ansage, Nahaufnahme mit Fenster, Mittel, Totale bei knappem Ende, freier Modus) ein Bild je Fenstergroesse.
// film:   Einzelbilder bei Tempo 1 ueber mehrere Schnitte (ffmpeg macht danach MP4 und GIF), Bildrate ca. 6 je Sekunde.
// spur:   nur der Verlauf von regieStand (Schnitte, Dauer, Abstaende) als JSON, ohne Bilder.
// alt:    Gegenprobe mit Stempel "alt" (Messhebel arenaKern): feste Totale, kein Regie-Feld.
// Misst je Bild: Seitenscroll, HUD-Teile ausserhalb des Fensters, abgeschnittene Texte, Ueberlappung der Hauptteile.
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pruefKader } from "./lib/pruefkader.mjs";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [OUT, PRAEFIX] = args.filter((a) => !a.startsWith("--"));
const PORT = process.env.AV_PORT || "3325", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "D-P";
const VPS = flag("vps", "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
const MODUS = flag("modus", "stills");
const TEMPO = Number(flag("tempo", "2"));
const NUR_ENDE = flag("nur", "") === "ende";
const MAXSEK = Number(flag("maxsek", "420"));
const ERZWINGE = flag("erzwinge", "") === "1";   // 15.12.: Spieltag ohne TDM: Disziplin per setDisc("tdm") in die Arena legen (Aufnahme-Artefakt)
const KULISSE = flag("kulisse", "");   // 15.12.: erzwingt die Kulisse (und damit das Arena-Thema): "frost" = Eis-Arena, "basis"/"lava" = Sandarena
if (!SAVE) throw new Error("AV_SAVE fehlt");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const protokoll = { bilder: [], konsole: [], spur: [] };

const MASSE = `(() => {
  const vw = innerWidth, vh = innerHeight;
  const sichtbar = (e) => { const b = e.getBoundingClientRect(); const st = getComputedStyle(e); return b.width > 1 && b.height > 1 && st.visibility !== "hidden" && st.display !== "none" && +st.opacity > 0.05; };
  const hud = document.querySelector(".oly-hud-erlebnis");
  const aus = [], abgeschnitten = [];
  if (hud) for (const e of hud.querySelectorAll("*")) {
    if (!sichtbar(e)) continue;
    const b = e.getBoundingClientRect();
    if (b.right > vw + 2 || b.bottom > vh + 2 || b.left < -2 || b.top < -2) { if (aus.length < 8) aus.push((String(e.className && e.className.baseVal === undefined ? e.className : e.tagName).split(" ")[0]) + "@" + [b.left, b.top, b.right, b.bottom].map(Math.round).join(",")); }
    const st = getComputedStyle(e);
    if (e.children.length === 0 && (st.overflow === "hidden" || st.textOverflow === "ellipsis") && e.scrollWidth > e.clientWidth + 2 && e.textContent.trim().length > 2) { if (abgeschnitten.length < 10) abgeschnitten.push(e.textContent.trim().slice(0, 40)); }
  }
  const teile = hud ? Array.from(hud.querySelectorAll(":scope > .hud")).filter(sichtbar) : [];
  const ueber = [];
  const rs = teile.map((e) => [e, e.getBoundingClientRect()]);
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const [a, ra] = rs[i], [b, rb] = rs[j]; if (ra.left < rb.right - 1 && rb.left < ra.right - 1 && ra.top < rb.bottom - 1 && rb.top < ra.bottom - 1) ueber.push(String(a.className).split(" ").slice(0, 2).join(".") + " x " + String(b.className).split(" ").slice(0, 2).join(".")); }
  const se = document.scrollingElement;
  const A = window.__arena;
  const rg = A && A.regieStand ? A.regieStand() : null;
  return { scroll: [se.scrollWidth, se.scrollHeight, vw, vh], ausserhalb: aus, abgeschnitten, ueberlappung: ueber, regieFeld: !!document.querySelector(".rg-feld"), regieFenster: !!document.querySelector(".rg-fenster"), regieKarte: !!document.querySelector(".rg-karte"),
    regie: rg ? { ende: rg.ende, modus: rg.modus, einstellung: rg.einstellung, ortName: rg.ortName, ansage: rg.ansage, fenster: rg.fenster && rg.fenster.ortName, uhr: rg.uhr } : null };
})()`;

const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
try {
  const filmOrdner = path.join(OUT, PRAEFIX + "-video");
  const ctx = await browser.newContext({ viewport: { width: VPS[0][0], height: VPS[0][1] }, deviceScaleFactor: 1, colorScheme: "dark", ...(MODUS === "film" ? { recordVideo: { dir: filmOrdner, size: { width: VPS[0][0], height: VPS[0][1] } } } : {}) });
  const videoStart = Date.now();
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on("pageerror", (e) => protokoll.konsole.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") protokoll.konsole.push(m.text().slice(0, 200)); });
  await page.goto(`http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
  const zur = page.getByText(/Zur (Battle )?Arena/i).first();
  await zur.waitFor({ state: "visible", timeout: 10000 }).catch(() => undefined);
  await zur.click().catch(() => undefined);
  const st = page.getByTestId("arena-vorstellung-start");
  await Promise.race([st.waitFor({ state: "visible", timeout: 180000 }), page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 180000 })]).catch(() => undefined);
  if (await st.isVisible().catch(() => false)) { await st.click().catch(() => undefined); await page.waitForTimeout(2500); }
  await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 180000 }).catch(() => undefined);
  if (ERZWINGE) {
    const ansehen = page.getByText(/Arena ansehen/).first();
    if (await ansehen.isVisible().catch(() => false)) { await ansehen.click().catch(() => undefined); await page.waitForTimeout(800); }
    await page.waitForFunction(() => window.__arena && window.__arena.setDisc, null, { timeout: 120000 });
    const fam = pruefKader(); await page.evaluate((fam) => { if (fam) window.__arena.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); window.__arena.setDisc("tdm"); }, fam); await page.waitForTimeout(1500);   // 15.12.: Kader MIT Bild
  }
  await page.waitForFunction(() => window.__arena && window.__arena.hudErlebnis && window.__arena.hudErlebnis().disc === "tdm", null, { timeout: 120000 });
  if (KULISSE) await page.evaluate((id) => window.__arena.kulisseQa(id), KULISSE);
  if (MODUS === "alt") await page.evaluate(() => window.__arena.arenaKern("alt"));
  await page.waitForTimeout(1500);

  const pausiert = () => page.evaluate(() => { const p = document.getElementById("play"); return !!p && !/Pause/i.test(p.textContent || ""); });
  const setzePlay = async (an) => { if ((await pausiert()) === an) await page.evaluate(() => document.getElementById("play").click()); };
  const tempoText = () => page.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
  const setzeTempo = async (z) => { for (let i = 0; i < 8 && !(await tempoText()).includes(z + "×"); i++) await page.evaluate(() => document.getElementById("spd").click()); };
  const mach = async (name) => {
    for (const [w, h] of VPS) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(700); await page.mouse.move(2, 2);
      const datei = `${PRAEFIX}-${name}-${w}.png`;
      await page.screenshot({ path: path.join(OUT, datei) });
      protokoll.bilder.push({ datei, ...(await page.evaluate(MASSE)) });
    }
    await page.setViewportSize({ width: VPS[0][0], height: VPS[0][1] }); await page.waitForTimeout(300);
  };
  const stand = () => page.evaluate(() => { const r = window.__arena.regieStand && window.__arena.regieStand(); const s = window.__arena.tdmReplayStand && window.__arena.tdmReplayStand(); return { r, s, f: window.__arena.hudErlebnis().fortschritt }; });

  await setzePlay(true);
  await setzeTempo(MODUS_TEMPO());
  function MODUS_TEMPO() { return MODUS === "film" ? 1 : TEMPO; }

  if (MODUS === "alt") {
    await page.waitForFunction(() => window.__arena.hudErlebnis().fortschritt > 0.18, null, { timeout: 600000, polling: 200 });
    await setzePlay(false); await page.waitForTimeout(600); await mach("alt-lauf");
  } else if (MODUS === "spur") {
    const t0 = Date.now();
    while (Date.now() - t0 < MAXSEK * 1000) {
      const x = await stand(); if (x.r) protokoll.spur.push({ uhr: x.r.uhr, e: x.r.einstellung, ort: x.r.ortName, w: x.r.regie && x.r.regie.wichtigkeit, an: x.r.ansage && x.r.ansage.text, fe: x.r.fenster && x.r.fenster.ortName, mo: x.r.modus });
      if (x.f > 0.97) break;
      await page.waitForTimeout(100);
    }
  } else if (MODUS === "film") {
    // Bildschirmfilm (Playwright-Video) bei Tempo 1: wir merken uns, wann die erste Ansage kam, und laufen bis zum vierten Schnitt danach.
    let schnitte = 0, letzte = null, ersteAnsage = null;
    const t0 = Date.now();
    while (Date.now() - t0 < MAXSEK * 1000) {
      const x = await stand();
      if (x.r && ersteAnsage == null && x.r.ansage) ersteAnsage = (Date.now() - videoStart) / 1000;
      if (ersteAnsage != null) {
        const k = x.r && x.r.einstellung + "|" + x.r.ortName;
        if (letzte && k !== letzte) schnitte++;
        letzte = k;
        if (schnitte >= 5 && !(x.r && x.r.ansage)) break;
      }
      if (x.f > 0.97) break;
      await page.waitForTimeout(100);
    }
    protokoll.film = { ersteAnsageSek: ersteAnsage, endeSek: (Date.now() - videoStart) / 1000, schnitte };
  } else {
    // stills: ruhig laufen, bei der ersten Lage jeder Art anhalten, Bild machen, weiter
    const gemacht = new Set();
    const lagen = [
      ["ansage", (r) => r.ansage && r.ansage.inSek < 0.9 && r.ansage.inSek > 0.2],
      ["nah-fenster", (r) => r.einstellung === "Nahaufnahme" && r.fenster && !r.ansage],
      ["mittel", (r) => r.einstellung === "Mittel" && !r.ansage],
      ["nah", (r) => r.einstellung === "Nahaufnahme" && !r.fenster && !r.ansage],
    ];
    const t0 = Date.now();
    if (NUR_ENDE) { lagen.length = 0; gemacht.add("nah-fenster"); gemacht.add("frei"); }
    while (Date.now() - t0 < MAXSEK * 1000 && gemacht.size < lagen.length + 2 + (NUR_ENDE ? 1 : 0)) {
      const x = await stand();
      if (x.f > 0.985 && !NUR_ENDE) break;
      if (x.r) {
        for (const [name, test] of lagen) if (!gemacht.has(name) && test(x.r)) {
          await setzePlay(false); await page.waitForTimeout(300); await mach(name); gemacht.add(name); await setzePlay(true);
        }
        // knappes Ende: Totale in der Schlussphase
        if (!gemacht.has("ende") && x.r.ende && x.r.ende.knapp && x.r.einstellung === "Totale") { await setzePlay(false); await page.waitForTimeout(300); await mach("ende-totale"); gemacht.add("ende"); await setzePlay(true); }
        // freier Modus: einmal auf eine Figur klicken, wenn Nah schon gesehen
        if (gemacht.has("nah-fenster") && !gemacht.has("frei")) {
          await setzePlay(false);
          const ok = await page.evaluate(() => { const A = window.__arena; return !!A.regieFrei({ figur: 3 }); });
          await setzePlay(true); await page.waitForTimeout(1500); await setzePlay(false); await page.waitForTimeout(300);
          await mach("frei"); gemacht.add("frei");
          await page.keyboard.press("Escape"); await setzePlay(true);
          protokoll.freiOk = ok;
        }
      }
      await page.waitForTimeout(80);
    }
    protokoll.gemacht = [...gemacht];
  }
} finally { await browser.close(); }
writeFileSync(path.join(OUT, `${PRAEFIX}.json`), JSON.stringify(protokoll, null, 1) + "\n");
console.log(JSON.stringify(protokoll.konsole.slice(0, 6)));
for (const b of protokoll.bilder) console.log(b.datei, "scroll", b.scroll.join("x"), "aus", b.ausserhalb.length, "abg", b.abgeschnitten.length, "ueber", b.ueberlappung.length, "regie", JSON.stringify(b.regie));
if (protokoll.film) console.log("film", JSON.stringify(protokoll.film));
if (MODUS === "spur") console.log("spur-punkte", protokoll.spur.length);
