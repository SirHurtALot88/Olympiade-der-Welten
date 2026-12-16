// SICHTPRUEFUNG TDM-FORMAT "RESPAWN" IN DER ECHTEN APP (13.12., TDM-Benchmark P7, docs/design/tdm-benchmark-bau-13-12.md Abschnitt P7).
// Dev-Server auf einer SPIELSTAND-KOPIE, deren Spieltag ein TDM-Spiel mit fertigem Vorlauf traegt und deren Saison die Stempel arenaKern und tdmFormat auf "neu" hat
// (scripts/arena-alle-disziplinen-vorbereiten.ts, AHD_MATCHDAY=...):
//   OLY_APP_SQLITE_PATH=<kopie> OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 IS_WEBPACK_TEST=1 NODE_OPTIONS=--max-old-space-size=6144 PORT=3337 npm run dev
// Aufruf: AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3337 flock /tmp/oly-aufnahme.lock node scripts/aufnahme-tdm-format-p7.mjs <ordner> <praefix> [--vps=1920x1080,2560x1440] [--modus=stills|film|verlaengerung]
// stills: je Lage ein Bild je Fenstergroesse: anpfiff (4:00, "TDM · RESPAWN"), rueckkehr (Wartezeit am Tor und Schutzring), schluss (Banner "Letzte 30 Sekunden", Tore zu),
//         verlaengerung (nur wenn das Spiel in die Verlaengerung geht), ende (Endstand).
// film:   das ganze Spiel bei Tempo 4 als Video (1920x1080, WebM), ffmpeg macht danach MP4.
// verlaengerung: QA-Lauf mit verkuerzter Spielzeit (Messhebel tdmRespawnParameter + setDisc), bis das Spiel in die Verlaengerung geht; Bilder verlaengerung-<breite>.png.
// Misst je Bild: Seitenscroll, HUD-Teile ausserhalb des Fensters, abgeschnittene Texte, Ueberlappung der Hauptteile, Lesestand des Formats.
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pruefKader } from "./lib/pruefkader.mjs";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [OUT, PRAEFIX] = args.filter((a) => !a.startsWith("--"));
const PORT = process.env.AV_PORT || "3337", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "D-P";
const VPS = flag("vps", "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
const MODUS = flag("modus", "stills");
if (!SAVE) throw new Error("AV_SAVE fehlt");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const protokoll = { bilder: [], konsole: [], hinweise: [] };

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
  return { scroll: [se.scrollWidth, se.scrollHeight, vw, vh], ausserhalb: aus, abgeschnitten, ueberlappung: ueber, kampfHud: !!document.querySelector("[data-hud-kampf]"), replay: A && A.tdmReplayStand ? A.tdmReplayStand() : null };
})()`;


const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
try {
  const film = MODUS === "film";
  const ctx = await browser.newContext({ viewport: film ? { width: 1920, height: 1080 } : { width: VPS[0][0], height: VPS[0][1] }, deviceScaleFactor: 1, colorScheme: "dark",
    ...(film ? { recordVideo: { dir: path.join(OUT, "video-roh"), size: { width: 1920, height: 1080 } } } : {}) });
  const page = await ctx.newPage();
  page.setDefaultTimeout(600000);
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
  // --setdisc: der Spieltag der Kopie hat kein TDM (CF1): Disziplin per setDisc("tdm") in die Arena legen, Stempel arenaKern und Format "respawn" setzen (Aufnahme-Artefakt)
  if (args.includes("--setdisc")) {
    await page.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.tdmFormat, null, { timeout: 120000 });
    const fam = pruefKader(); await page.evaluate((fam) => { const a = window.__arena; if (a.arenaKern) a.arenaKern("neu"); a.tdmFormat("respawn"); if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) }); a.setDisc("tdm"); }, fam);   // 15.12.: Kader MIT Bild
  }
  await page.waitForFunction(() => window.__arena && window.__arena.hudErlebnis && window.__arena.hudErlebnis().disc === "tdm", null, { timeout: 120000 });
  await page.waitForTimeout(1500);

  const spielt = () => page.evaluate(() => { const p = document.getElementById("play"); return !!p && /Pause/i.test(p.textContent || ""); });
  const setzePlay = async (an) => { if ((await spielt()) !== an) await page.evaluate(() => document.getElementById("play").click()); };
  const tempoText = () => page.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
  const setzeTempo = async (z) => { for (let i = 0; i < 8 && !(await tempoText()).includes(z + "×"); i++) await page.evaluate(() => document.getElementById("spd").click()); };
  // laeuft, bis die Bedingung (JS-Ausdruck ueber A = window.__arena) wahr wird, und haelt dann sofort an (Bild fuer Bild geprueft)
  const halteWenn = (cond, timeoutMs = 600000) => page.evaluate(({ cond, timeoutMs }) => new Promise((res) => {
    const f = new Function("A", "return (" + cond + ")");
    const t0 = performance.now();
    (function tick() {
      let ok = false; try { ok = !!f(window.__arena); } catch (e) { /* noch nicht bereit */ }
      if (ok) { const p = document.getElementById("play"); if (p && /Pause/i.test(p.textContent || "")) p.click(); return res(true); }
      if (performance.now() - t0 > timeoutMs) return res(false);
      requestAnimationFrame(tick);
    })();
  }), { cond, timeoutMs });
  const lesestand = () => page.evaluate(() => { const A = window.__arena, k = A.hudKampf && A.hudKampf(); const r = A.tdmRespStand && A.tdmRespStand();
    return { resp: r, uhr: document.getElementById("clock")?.textContent, phase: document.getElementById("phase")?.textContent, wartend: k ? k.spieler.filter((s) => s.wartet != null).map((s) => [s.n, s.wartet]) : null, geschuetzt: k ? k.spieler.filter((s) => s.schutz).map((s) => s.n) : null,
      stand: document.getElementById("score")?.textContent, marke: document.querySelector(".oly-hud-erlebnis .mi .dn")?.textContent, banner: document.querySelector("[data-testid=arena-kampf-banner]")?.textContent || null }; });
  const mach = async (name) => {
    for (const [w, h] of VPS) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(900); await page.mouse.move(2, 2);
      const datei = `${PRAEFIX}-${name}-${w}.png`;
      await page.screenshot({ path: path.join(OUT, datei) });
      protokoll.bilder.push({ datei, ...(await page.evaluate(MASSE)), format: await lesestand() });
    }
    await page.setViewportSize({ width: VPS[0][0], height: VPS[0][1] });
  };

  // Totale: die Regie-Kamera aus (feste Uebersicht), damit Wartemarken am Tor, Schutzring und Tore im Bild sind; danach die Regie wieder an
  const machTotale = async (name) => {
    await page.evaluate(() => window.__arena.regieKamera(false)); await page.waitForTimeout(2600);
    await mach(name + "-totale");
    await page.evaluate(() => window.__arena.regieKamera(true));
  };

  if (MODUS === "verlaengerung") {
    // QA: Spielzeit verkuerzen, bis das Spiel in die Verlaengerung geht (nur fuer dieses Bild; die Wertung des Spiels bleibt unberuehrt)
    let gefunden = null;
    for (const sek of [5, 7.5, 10, 12, 15, 18, 21, 24, 27, 30, 36, 42, 50, 60, 70, 80, 90]) {
      const r = await page.evaluate((s) => { const A = window.__arena; A.tdmRespawnParameter({ spielSek: s, schlussSek: Math.min(30, Math.floor(s / 3)) }); A.setDisc("tdm"); const x = A.tdmRespStand(); return x ? { g: x.gespielt, r: x.regulaer } : null; }, sek);
      protokoll.hinweise.push(`spielSek ${sek}: ${JSON.stringify(r)}`);
      if (r && r.g > r.r) { gefunden = sek; break; }
    }
    if (gefunden == null) throw new Error("keine Verlaengerung gefunden");
    await page.waitForTimeout(1500);
    await setzeTempo(4); await setzePlay(true);
    const ok = await halteWenn("A.tdmRespStand().phase==='verlaengerung' && A.tdmRespStand().restSek<=26");
    protokoll.hinweise.push("verlaengerung erreicht: " + ok);
    await page.waitForTimeout(600);
    await mach("verlaengerung");
    await machTotale("verlaengerung");
    await setzePlay(true);
    await halteWenn("A.tdmReplayStand().done", 300000);
    await page.waitForTimeout(3500);
    await mach("verlaengerung-ende");
  } else if (MODUS === "film") {
    await setzeTempo(4); await setzePlay(true);
    await halteWenn("A.tdmReplayStand().done", 900000);
    await page.waitForTimeout(6000);
  } else {
    await mach("anpfiff");
    await setzeTempo(4); await setzePlay(true);
    const a = await halteWenn("(()=>{const k=A.hudKampf();return !!(k&&k.format&&k.spieler.some(s=>s.schutz)&&k.spieler.some(s=>s.wartet!=null));})()");
    protokoll.hinweise.push("rueckkehr mit Wartenden: " + a);
    await page.waitForTimeout(200);
    await mach("rueckkehr");
    await machTotale("rueckkehr");
    await setzePlay(true);
    await halteWenn("A.tdmRespStand().phase==='schluss' && A.tdmRespStand().restSek<=26");
    await page.waitForTimeout(400);
    await mach("schluss");
    await machTotale("schluss");
    const imVerl = await page.evaluate(() => { const x = window.__arena.tdmRespStand(); return x.gespielt > x.regulaer; });
    if (imVerl) {
      await setzePlay(true);
      await halteWenn("A.tdmRespStand().phase==='verlaengerung' && A.tdmRespStand().restSek<=26");
      await mach("verlaengerung");
    } else protokoll.hinweise.push("dieses Spiel endet nach 4:00 ohne Verlaengerung (Bild: Modus verlaengerung)");
    await setzePlay(true);
    await halteWenn("A.tdmReplayStand().done", 600000);
    await page.waitForTimeout(3500);
    await mach("ende");
  }
  if (film) await ctx.close();
} finally { await browser.close(); }
writeFileSync(path.join(OUT, `${PRAEFIX}.json`), JSON.stringify(protokoll, null, 1) + "\n");
console.log(JSON.stringify(protokoll.konsole.slice(0, 6)));
for (const h of protokoll.hinweise) console.log("hinweis:", h);
for (const b of protokoll.bilder) console.log(b.datei, "scroll", b.scroll.join("x"), "aus", b.ausserhalb.length, "abg", b.abgeschnitten.length, "ueber", b.ueberlappung.length, "uhr", b.format.uhr, b.format.phase, "wartend", JSON.stringify(b.format.wartend), "schutz", JSON.stringify(b.format.geschuetzt));
