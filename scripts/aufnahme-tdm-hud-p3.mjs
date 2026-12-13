// SICHTPRUEFUNG TDM-HUD "KAMPF" IN DER ECHTEN APP (13.12., TDM-Benchmark P3, docs/design/tdm-benchmark-bau-13-12.md).
// Dev-Server auf einer SPIELSTAND-KOPIE, deren Spieltag ein TDM-Spiel traegt (scripts/arena-alle-disziplinen-vorbereiten.ts, AHD_MATCHDAY=...):
//   OLY_APP_SQLITE_PATH=<kopie> OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 IS_WEBPACK_TEST=1 NODE_OPTIONS=--max-old-space-size=6144 PORT=3317 npm run dev
// Aufruf: AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3317 flock /tmp/oly-aufnahme.lock node scripts/aufnahme-tdm-hud-p3.mjs <ordner> <praefix> [--vps=1920x1080,2560x1440] [--rollen=1]
// Bilder: <praefix>-anpfiff-<breite>.png (vor dem Start), -lauf-<breite>.png (mitten im Gefecht), -blatt-<breite>.png (Blatt Leistung, Taste 3).
// --alt=1 schaltet im Motor den Rueckweg "alt" (Messhebel arenaKern), Vergleichsbild "wie vorher".
// --rollen=1 setzt NUR FUER DIE AUFNAHME eine Beispiel-Rollenverteilung auf die Lesesonde (die Rollen kommen im Spiel aus P2).
// Misst je Bild: Seitenscroll, HUD-Teile ausserhalb des Fensters, abgeschnittene Texte, Ueberlappung der Hauptteile.
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const [OUT, PRAEFIX] = args.filter((a) => !a.startsWith("--"));
const PORT = process.env.AV_PORT || "3317", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "D-P";
const VPS = flag("vps", "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
const ROLLEN = flag("rollen", "0") === "1";
const ALT = flag("alt", "0") === "1";
const SCHRITTE = new Set(flag("schritte", "anpfiff,lauf,blatt").split(","));
if (!SAVE) throw new Error("AV_SAVE fehlt");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const protokoll = { bilder: [], konsole: [] };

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
  const ctx = await browser.newContext({ viewport: { width: VPS[0][0], height: VPS[0][1] }, deviceScaleFactor: 1, colorScheme: "dark" });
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
  await page.waitForFunction(() => window.__arena && window.__arena.hudErlebnis && window.__arena.hudErlebnis().disc === "tdm", null, { timeout: 120000 });
  if (ALT) await page.evaluate(() => window.__arena.arenaKern("alt")); // Messhebel des Motors: so sieht TDM mit Stempel "alt" aus
  if (ROLLEN && !ALT) {
    // NUR AUFNAHME: Beispiel-Rollen auf die Lesesonde legen (im Spiel liefert sie P2).
    await page.evaluate(() => {
      const verteilung = ["nahkampf", "nahkampf", "fernkampf", "magie", "heiler", "assassine"];
      const f = window.__arena.hudKampf;
      window.__arena.hudKampf = () => { const r = f(); if (!r) return r; const zaehl = [0, 0]; return { ...r, spieler: r.spieler.map((s) => ({ ...s, rolle: s.rolle || verteilung[zaehl[s.seite]++ % 6] })) }; };
    });
  }
  await page.waitForTimeout(1500);
  const mach = async (name) => {
    for (const [w, h] of VPS) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(900); await page.mouse.move(2, 2);
      const datei = `${PRAEFIX}-${name}-${w}.png`;
      await page.screenshot({ path: path.join(OUT, datei) });
      protokoll.bilder.push({ datei, ...(await page.evaluate(MASSE)) });
    }
    await page.setViewportSize({ width: VPS[0][0], height: VPS[0][1] });
  };
  if (SCHRITTE.has("anpfiff")) await mach("anpfiff");
  if (SCHRITTE.has("lauf") || SCHRITTE.has("blatt")) {
    await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
    const tempo = () => page.evaluate(() => (document.getElementById("spd")?.textContent || "").trim());
    for (let i = 0; i < 6 && !(await tempo()).includes("4×"); i++) await page.evaluate(() => document.getElementById("spd").click());
    // laufen lassen, bis das Gefecht im Gange ist (Anmarsch vorbei, mehrere Takte), dann anhalten
    await page.waitForFunction(() => { const r = window.__arena.tdmReplayStand(); return r && r.t > 0 && window.__arena.hudErlebnis().fortschritt > 0.18; }, null, { timeout: 600000, polling: 200 });
    await page.evaluate(() => { const play = document.getElementById("play"); if (play && /Pause/i.test(play.textContent || "")) play.click(); });
    await page.waitForTimeout(800);
    if (SCHRITTE.has("lauf")) await mach("lauf");
    if (SCHRITTE.has("blatt")) { await page.keyboard.press("3"); await page.waitForTimeout(900); await mach("blatt"); await page.keyboard.press("Escape"); }
  }
} finally { await browser.close(); }
writeFileSync(path.join(OUT, `${PRAEFIX}.json`), JSON.stringify(protokoll, null, 1) + "\n");
console.log(JSON.stringify(protokoll.konsole.slice(0, 6)));
for (const b of protokoll.bilder) console.log(b.datei, "scroll", b.scroll.join("x"), "aus", b.ausserhalb.length, "abg", b.abgeschnitten.length, "ueber", b.ueberlappung.length, "kampf", b.kampfHud);
