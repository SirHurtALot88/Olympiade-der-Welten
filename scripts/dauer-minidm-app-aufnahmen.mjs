// ===================================================================================
// MINI-DM MIT LANGEN RUNDEN UND FINALE IN DER ECHTEN APP (01.12./06.12., docs/design/dauer-minidm-01-12.md Abschnitt "App-Abnahme").
// Bildfolge ueber das ganze Spiel bei Tempo 1x: Start, Titelkarte, laufende Runde, PAUSE (Leertaste: das Spiel haelt wirklich an, Bilder davor und danach identisch,
// Knopf "Weiter"), Weiterspielen, Finale, Ende. Misst die Wanduhr vom Start bis zum Endstand.
// Auf einer SPIELSTAND-KOPIE (nie der echte Stand), Spieltag 1 mit Mini-DM vorbereitet:
//   OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/arena-alle-disziplinen-vorbereiten.ts <saveId> <teamId> mini-dm
// Dev-Server auf der Kopie (Port MD_PORT):
//   OLY_APP_SQLITE_PATH=<kopie> OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 IS_WEBPACK_TEST=1 NODE_OPTIONS=--max-old-space-size=6144 PORT=3217 npm run dev
// Aufruf (nur EIN Browser zugleich):
//   MD_SAVE=<saveId> MD_TEAM=<teamId> MD_PORT=3217 flock /tmp/oly-aufnahme.lock node scripts/dauer-minidm-app-aufnahmen.mjs <ausgabeOrdner> [1920x1080]
// ===================================================================================
import { chromium } from "playwright";
import { existsSync, mkdirSync, appendFileSync, readFileSync } from "node:fs";
import path from "node:path";

const PORT = process.env.MD_PORT || "3217";
const SAVE = process.env.MD_SAVE;
const TEAM = process.env.MD_TEAM || "N-N";
if (!SAVE) throw new Error("MD_SAVE fehlt");
const OUT = path.resolve(process.argv[2] || "docs/design/dauer-minidm-01-12");
const VPS = (process.argv[3] || "1920x1080").split(",").map((x) => x.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const LOG = path.join(OUT, "app-messung.jsonl");
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);

const MASSE = `(() => {
  const vw = innerWidth, vh = innerHeight;
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
  const T = (id) => { const e = document.getElementById(id); return e ? (e.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 160) : null; };
  const sichtbar = (e) => { const b = e.getBoundingClientRect(); const st = getComputedStyle(e); return b.width > 1 && b.height > 1 && st.visibility !== "hidden" && st.display !== "none"; };
  const hud = document.querySelector(".oly-hud-erlebnis");
  const aus = hud ? Array.from(hud.querySelectorAll("*")).filter((e) => { const b = e.getBoundingClientRect(); return sichtbar(e) && (b.right > vw + 2 || b.bottom > vh + 2 || b.left < -2); }).length : null;
  const A = window.__arena, h = A && A.hudErlebnis ? A.hudErlebnis() : null;
  const md = document.getElementById("minidmffa");
  const karte = document.getElementById("mdffaTitelkarte");
  return { cv: r(document.getElementById("mdffaCv")), scroll: [document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight, vw, vh], ausserhalb: aus,
    start: T("mdffaStart"), tempo: T("mdffaSpeedBtn"), pausiert: !!(md && md.classList.contains("mdffa-pausiert")),
    titel: karte && !karte.hidden ? (karte.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 120) : null,
    banner: T("mdffaRundenbanner"), ticker: T("mdffaTicker"), endstandKopf: (document.getElementById("mdffaEndstandKopf") || {}).hidden === false ? T("mdffaEndstandKopf") : null,
    fortschritt: h ? h.fortschritt : null, disc: h ? h.disc : null };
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
        const puffer = await page.screenshot({ path: path.join(OUT, `app-minidm-${name}-${w}.png`), timeout: 240_000 });
        appendFileSync(LOG, JSON.stringify({ name, w, ...extra, ...m }) + "\n");
        console.log(`app-minidm-${name}-${w}`, JSON.stringify({ ...extra, start: m.start, titel: m.titel, banner: m.banner, pausiert: m.pausiert, fortschritt: m.fortschritt, aus: m.ausserhalb, scroll: m.scroll }));
        return { m, puffer };
      };
      const url = `http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`;
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 600_000 });
      for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
      const zur = page.getByText(/Zur (Battle )?Arena/i).first();
      await zur.waitFor({ state: "visible", timeout: 120_000 }).catch(() => console.log("  kein Zur-Arena-Knopf"));
      await zur.click().catch(() => undefined);
      const st = page.getByTestId("arena-vorstellung-start");
      await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 240_000 }).catch(() => console.log("  kein HUD"));
      await page.waitForTimeout(2500);
      if (await st.isVisible().catch(() => false)) { await bild("00-vorstellung"); await st.click().catch(() => undefined); await page.waitForTimeout(2500); }
      // Tempo 1x sicherstellen (der Knopf zeigt "Tempo 1×" bzw. "Tempo 2×"), dann starten; die Wanduhr misst ab dem Klick.
      await page.evaluate(() => { const b = document.getElementById("mdffaSpeedBtn"); for (let i = 0; i < 3 && b && !/1/.test(b.textContent || ""); i += 1) b.click(); });
      await bild("01-bereit");
      await page.evaluate(() => { const s = document.getElementById("mdffaStart"); if (s) s.click(); });
      const t0 = Date.now();
      let pauseGetan = false, finaleBild = false, naechstesLauf = 20_000, letzterTitel = "", letzterBanner = "";
      let ende = null;
      while (Date.now() - t0 < 600_000) {
        await page.waitForTimeout(500);
        const s = await page.evaluate(MASSE).catch(() => null);
        if (!s) continue;
        const rel = Date.now() - t0;
        // PAUSE: nach rund 40 s mitten in einer Runde. Leertaste, zwei Aufnahmen im Abstand von 3 s muessen bis auf das Byte gleich sein.
        if (!pauseGetan && rel > 40_000 && !s.titel) {
          pauseGetan = true;
          await page.keyboard.press(" ");
          await page.waitForTimeout(700);
          const a = await bild("pause-a", { wandSek: Math.round(rel / 1000) });
          await page.waitForTimeout(3000);
          const b = await bild("pause-b", { wandSek: Math.round(rel / 1000) + 4 });
          const gleich = a.puffer.equals(b.puffer);
          const sa = a.m, sb = b.m;
          console.log(JSON.stringify({ pause: { knopf: sa.start, pausiert: sa.pausiert, bilderGleich: gleich, fortschrittA: sa.fortschritt, fortschrittB: sb.fortschritt } }));
          appendFileSync(LOG, JSON.stringify({ name: "pause-pruefung", w, knopf: sa.start, pausiert: sa.pausiert, bilderGleich: gleich, fortschrittA: sa.fortschritt, fortschrittB: sb.fortschritt }) + "\n");
          await page.keyboard.press(" ");
          await page.waitForTimeout(500);
          continue;
        }
        if (s.titel && s.titel !== letzterTitel) {
          letzterTitel = s.titel;
          await page.waitForTimeout(400);
          await bild(/finale/i.test(s.titel) ? "finale-titel" : "titelkarte", { wandSek: Math.round(rel / 1000), titel: s.titel });
        } else if (s.banner && s.banner !== letzterBanner) {
          letzterBanner = s.banner;
          await page.waitForTimeout(400);
          await bild("rundenbanner", { wandSek: Math.round(rel / 1000), banner: s.banner });
        } else if (rel > naechstesLauf) {
          naechstesLauf += 45_000;
          await bild(`lauf-${Math.round(rel / 1000)}s`, { wandSek: Math.round(rel / 1000) });
        }
        if (s.endstandKopf) { ende = rel; break; }
      }
      await page.waitForTimeout(2500);
      const fin = await bild("99-ende", { wandSekBisEndstand: ende == null ? null : Math.round(ende / 1000) });
      console.log(JSON.stringify({ viewport: `${w}x${h}`, wandSekBisEndstand: ende == null ? null : Math.round(ende / 1000), endstandKopf: fin.m.endstandKopf, fehler: fehler.slice(0, 4) }));
      void finaleBild; void readFileSync;
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}
void main();
