// Abgleich der PixelLab-Kulissen vom 07.12., zweite Runde, in der ECHTEN App (docs/design/kulissen-ispy-breaking-07-12.md): I-Spy (sechs Hallen) und Breaking (Folterkeller, Runde 2).
// Wie scripts/kulissen-app-aufnahmen-07-12.mjs; Spielstand, Team und Spieltag ueber AKA_SAVE, AKA_TEAM, AHD_MATCHDAY (Vorgabe: Chris laufende Saison, Death Peaches, Spieltag 2), Namensvorsatz AKA_VORSATZ.
// Urspruenglicher Kopf: Climbing (lange Route) und
// Takeshi (Kurs weit) als Spieltag 1 einer SPIELSTAND-KOPIE (scripts/arena-alle-disziplinen-vorbereiten.ts: KI-Aufstellungen, Vorlauf per
// Node-Quick-Sim), Arena im Prod-Server, je Fenstergroesse alle AKA_TAKT Sekunden ein Bild der ganzen Seite (Spielerkarten, HUD) bis zum Endstand.
// Dazu je Bild: liegt die Leinwand im Fenster, wie viel davon decken die Spielerkarten-Spalten (.oly-hud-erlebnis .kol) ab.
// Voraussetzung: Prod-Server auf der KOPIE (Port AKA_PORT), z. B.
//   OLY_APP_SQLITE_PATH=<kopie> OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 NODE_ENV=production PORT=3377 npx tsx server.ts
// Aufruf: AKA_SQLITE=<kopie> AKA_BASIS=<unberuehrte kopie> flock -w 1800 /tmp/oly-aufnahme.lock timeout 1800 node scripts/kulissen-app-aufnahmen-07-12.mjs <ordner> [disziplinen] [1920x1080,2560x1440]
// Nie Escape/Backspace druecken (in der App "zurueck").
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, appendFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = process.env.AKA_PORT || "3377";
const SAVE = process.env.AKA_SAVE || "new-game-1795114260527-nzr0z9";
const TEAM = process.env.AKA_TEAM || "D-P";
const SQLITE = process.env.AKA_SQLITE;
if (!SQLITE) throw new Error("AKA_SQLITE (Spielstand-KOPIE) fehlt");
const OUT = path.resolve(process.argv[2] || "docs/design/kulissen-ispy-breaking-07-12/app");
const DISZ = (process.argv[3] || "i-spy,breaking").split(",");
const VPS = (process.argv[4] || "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
const TAKT = Number(process.env.AKA_TAKT || "12"), TEMPO_KLICKS = Number(process.env.AKA_TEMPO_KLICKS || "1");
mkdirSync(OUT, { recursive: true });
const LOG = path.join(OUT, "messung.jsonl");
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const MASSE = `(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
  const cv = document.querySelector("#cv");
  const kol = [...document.querySelectorAll(".oly-hud-erlebnis .kol")].filter((e) => e.offsetParent).map(r);
  const s = window.__arena && window.__arena.anpfiffStatus ? window.__arena.anpfiffStatus() : {};
  const c = cv ? r(cv) : null;
  const deckung = c ? kol.reduce((a, k) => a + Math.max(0, Math.min(k[0] + k[2], c[0] + c[2]) - Math.max(k[0], c[0])) * Math.max(0, Math.min(k[1] + k[3], c[1] + c[3]) - Math.max(k[1], c[1])), 0) / (c[2] * c[3]) : null;
  return { fenster: [innerWidth, innerHeight], leinwand: c, leinwandImFenster: !!c && c[0] >= 0 && c[1] >= 0 && c[0] + c[2] <= innerWidth + 1 && c[1] + c[3] <= innerHeight + 1,
    seitenscroll: document.documentElement.scrollWidth > innerWidth + 1, karten: kol, kartenDeckung: deckung == null ? null : +deckung.toFixed(3), done: !!s.done,
    uhr: (document.getElementById("clock") || {}).textContent || null };
})()`;

const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
try {
  for (const d of DISZ) for (const VP of VPS) {
    const p = spawnSync("npx", ["tsx", "scripts/arena-alle-disziplinen-vorbereiten.ts", SAVE, TEAM, d], { cwd: W, encoding: "utf8", timeout: 900_000,
      env: { AHD_MATCHDAY: "season-2-matchday-2", ...process.env, OLY_APP_SQLITE_PATH: SQLITE, AHD_BASIS: process.env.AKA_BASIS || "", OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0" } });
    const letzte = (p.stdout + p.stderr).trim().split("\n").slice(-1)[0];
    console.log(d, VP.join("x"), letzte.slice(0, 200));
    if (!(p.status === 0 && /status=ready/.test(letzte))) { console.log("  Vorbereitung gescheitert"); continue; }
    const ctx = await browser.newContext({ viewport: { width: VP[0], height: VP[1] }, deviceScaleFactor: 1, colorScheme: "dark" });
    const page = await ctx.newPage();
    const fehler = [];
    page.on("pageerror", (e) => fehler.push(e.message.slice(0, 200)));
    const url = `http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`;
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 300_000 });
    for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
    const zur = page.getByText(/Zur Battle Arena/).first();
    await zur.waitFor({ state: "visible", timeout: 120_000 }).catch(() => console.log("  kein 'Zur Battle Arena'"));
    await zur.click().catch(() => undefined);
    const st = page.getByTestId("arena-vorstellung-start");
    await st.waitFor({ state: "visible", timeout: 240_000 }).catch(() => console.log("  keine Vorstellung"));
    await page.waitForTimeout(1500);
    await st.click().catch(() => undefined);
    await page.waitForTimeout(2500);
    for (let i = 0; i < TEMPO_KLICKS; i += 1) await page.evaluate(() => { const b = document.getElementById("spd"); if (b) b.click(); });
    const tempo = await page.evaluate(() => ((document.getElementById("spd") || {}).textContent || "").trim());
    await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
    const t0 = Date.now();
    let naechstes = 4;
    for (;;) {
      const z = (Date.now() - t0) / 1000;
      const m = await page.evaluate(MASSE).catch(() => ({}));
      if (z >= naechstes || m.done) {
        const name = `${process.env.AKA_VORSATZ || "app"}-${d}-${VP[0]}-${String(Math.round(z)).padStart(3, "0")}s.jpg`;
        await page.screenshot({ path: path.join(OUT, name), type: "jpeg", quality: 80 });
        appendFileSync(LOG, JSON.stringify({ d, bild: name, tempo, ...m, fehler: fehler.length }) + "\n");
        console.log("  ", name, "uhr", m.uhr, "karten", m.kartenDeckung, "imFenster", m.leinwandImFenster, "scroll", m.seitenscroll);
        naechstes += TAKT;
      }
      if (m.done || z > 420) break;
      await page.waitForTimeout(400);
    }
    if (fehler.length) console.log("  Seitenfehler:", fehler.slice(0, 3));
    await ctx.close();
  }
} finally { await browser.close(); }
