// ===================================================================================
// TDM ALS SERIE IN DER ECHTEN APP (01.12., docs/design/dauer-tdm-minidm-01-12.md Abschnitt 6): Bildfolge ueber das ganze Spiel und Messung.
// Auf einer SPIELSTAND-KOPIE (nie der echte Stand), deren aktueller Spieltag ein TDM-Spiel enthaelt und GEBUCHT ist:
//   OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/arena-alle-disziplinen-vorbereiten.ts <saveId> <teamId> tdm     (Disziplin auf Spieltag 1, optional)
//   OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/format-varianten-sicht-vorbereiten.ts <saveId>                   (bucht den Spieltag per Node-Quick-Sim)
// Dev-Server auf der Kopie (Port DT_PORT):
//   OLY_APP_SQLITE_PATH=<kopie> OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 IS_WEBPACK_TEST=1 NODE_OPTIONS=--max-old-space-size=6144 PORT=3217 npm run dev
// Aufruf (nur EIN Browser zugleich):
//   DT_SAVE=<saveId> DT_TEAM=<teamId> DT_PORT=3217 flock /tmp/oly-aufnahme.lock node scripts/dauer-tdm-app-aufnahmen.mjs <ausgabeOrdner> [1920x1080,2560x1440]
// Spielt die Arena in Echtzeit (Tempo 1x) von "Start" bis zum Ende, misst die Wanduhr, haelt Bilder an den Tafeln, im Anmarsch jedes Gefechts, mitten im Gefecht
// und am Ende fest und gibt Gefechtstand, Uhr (steht sie in der Tafel?) und Endstand aus (zum Vergleich mit der Buchung).
// ===================================================================================
import { chromium } from "playwright";
import { existsSync, mkdirSync, appendFileSync } from "node:fs";
import path from "node:path";

const PORT = process.env.DT_PORT || "3217";
const SAVE = process.env.DT_SAVE;
const TEAM = process.env.DT_TEAM || "N-N";
if (!SAVE) throw new Error("DT_SAVE fehlt");
const OUT = path.resolve(process.argv[2] || "docs/design/dauer-tdm-minidm-01-12");
const VPS = (process.argv[3] || "1920x1080").split(",").map((x) => x.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const LOG = path.join(OUT, "app-messung.jsonl");
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);

const MASSE = `(() => {
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
  const vw = innerWidth, vh = innerHeight;
  const hud = document.querySelector(".oly-hud-erlebnis");
  const aus = hud ? Array.from(hud.querySelectorAll("*")).filter((e) => { const b = e.getBoundingClientRect(); return b.width > 1 && (b.right > vw + 2 || b.bottom > vh + 2 || b.left < -2); }).length : null;
  const A = window.__arena, st = A && A.tdmReplayStand ? A.tdmReplayStand() : null;
  const h = A && A.hudErlebnis ? A.hudErlebnis() : null;
  return { cv: r(document.querySelector("#cv")), scroll: [document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight, vw, vh], ausserhalb: aus, replay: st,
    score: (document.getElementById("score") || {}).textContent || null, phase: (document.getElementById("phase") || {}).textContent || null,
    uhr: (document.getElementById("clock") || {}).textContent || null, suffix: (document.getElementById("klsuffix") || {}).textContent || null,
    hudStand: h ? h.stand : null, disc: h ? h.disc : null };
})()`;

async function main() {
  const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  try {
    for (const [w, h] of VPS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
      const page = await ctx.newPage();
      page.setDefaultTimeout(240_000);
      const fehler = [];
      page.on("pageerror", (e) => fehler.push("pageerror: " + e.message.slice(0, 200)));
      const bild = async (name, extra = {}) => {
        const m = await page.evaluate(MASSE).catch((e) => ({ fehler: String(e).slice(0, 100) }));
        await page.mouse.move(2, 2);
        await page.screenshot({ path: path.join(OUT, `app-tdm-${name}-${w}.png`), timeout: 240_000 });
        appendFileSync(LOG, JSON.stringify({ name, w, ...extra, ...m }) + "\n");
        console.log(`app-tdm-${name}-${w}`, JSON.stringify({ ...extra, score: m.score, phase: m.phase, uhr: m.uhr, suffix: m.suffix, replay: m.replay, aus: m.ausserhalb, cv: m.cv, scroll: m.scroll }));
        return m;
      };
      const url = `http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`;
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 600_000 });
      for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
      const zur = page.getByText(/Zur (Battle )?Arena/i).first();
      await zur.waitFor({ state: "visible", timeout: 120_000 }).catch(() => console.log("  kein Zur-Arena-Knopf"));
      await zur.click().catch(() => undefined);
      // Neue Arena (30.11.): nach "Zur Arena" steht der HUD mit dem Knopf "KAMPF STARTEN" (alte Fassung: Vorstellung `arena-vorstellung-start`).
      const st = page.getByTestId("arena-vorstellung-start");
      await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 240_000 }).catch(() => console.log("  kein HUD"));
      await page.waitForTimeout(2500);
      if (await st.isVisible().catch(() => false)) { await bild("00-vorstellung"); await st.click().catch(() => undefined); await page.waitForTimeout(2500); }
      await bild("00-bereit");
      // Tempo 1x sicherstellen und starten; die Wanduhr misst ab dem Klick auf "Kampf starten".
      await page.evaluate(() => {
        const spd = document.getElementById("spd");
        for (let i = 0; i < 3 && spd && !/1/.test(spd.textContent || ""); i += 1) spd.click();
      });
      const start = page.getByRole("button", { name: /Kampf starten/i }).first();
      if (await start.isVisible().catch(() => false)) await start.click().catch(() => undefined);
      else await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
      const t0 = Date.now();
      let letzteTafel = -1, letzterIdx = -1, naechstesMitte = 25_000;
      const tafelUhr = [];
      let ende = null, vorherT = null, vorherTafel = false;
      while (Date.now() - t0 < 600_000) {
        await page.waitForTimeout(700);
        const s = await page.evaluate(MASSE).catch(() => null);
        if (!s || !s.replay) continue;
        const rel = Date.now() - t0;
        if (vorherTafel && s.replay.tafel && vorherT != null) tafelUhr.push(Math.abs(s.replay.t - vorherT) < 1e-6);
        vorherT = s.replay.t; vorherTafel = s.replay.tafel;
        if (s.replay.tafel && s.replay.idx !== letzteTafel) {
          letzteTafel = s.replay.idx;
          await page.waitForTimeout(1200);
          await bild(`tafel-nach-gefecht-${s.replay.idx + 1}`, { wandSek: Math.round(rel / 1000) });
        } else if (!s.replay.tafel && s.replay.idx !== letzterIdx && s.replay.idx > 0) {
          letzterIdx = s.replay.idx;
          await page.waitForTimeout(2500);
          await bild(`gefecht-${s.replay.idx + 1}-anmarsch`, { wandSek: Math.round(rel / 1000) });
        } else if (rel > naechstesMitte && !s.replay.tafel) {
          naechstesMitte += 60_000;
          await bild(`lauf-${Math.round(rel / 1000)}s`, { wandSek: Math.round(rel / 1000) });
        }
        if (s.replay.done) { ende = rel; break; }
      }
      await page.waitForTimeout(2500);
      const fin = await bild("99-ende", { wandSekBisDone: ende == null ? null : Math.round(ende / 1000), uhrSteht: tafelUhr.length ? tafelUhr.every(Boolean) : null, tafelMessungen: tafelUhr.length });
      console.log(JSON.stringify({ viewport: `${w}x${h}`, wandSekBisDone: ende == null ? null : Math.round(ende / 1000), endstand: fin.score, replaySiege: fin.replay && fin.replay.siege, uhrSteht: tafelUhr.every(Boolean), tafelMessungen: tafelUhr.length, fehler: fehler.slice(0, 4) }));
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}
void main();
