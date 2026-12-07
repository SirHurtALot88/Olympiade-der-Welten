// ===================================================================================
// FELDSPIEL-KAMERA IN DER ECHTEN APP (07.12., docs/design/feldspiel-kamera-feldgroesse-07-12.md): Bildfolgen, die das Mitziehen
// der Kamera zeigen (Abstand etwa 1 s), je Feldspiel-Disziplin und Fenstergroesse, dazu ein Bild "Ganzes Feld" ueber den Knopf.
// Auf einer SPIELSTAND-KOPIE (nie der echte Stand), deren aktueller Spieltag ein gebuchtes Spiel der Disziplin enthaelt:
//   OLY_APP_SQLITE_PATH=<kopie> AHD_MATCHDAY=<spieltag> npx tsx scripts/arena-alle-disziplinen-vorbereiten.ts <saveId> <teamId> <disziplin>
// Produktions-Server auf der Kopie (Port FK_PORT), dann (nur EIN Browser zugleich):
//   FK_SAVE=<saveId> FK_TEAM=<teamId> FK_PORT=3377 flock -w 1800 /tmp/oly-aufnahme.lock timeout 1800 \
//     node scripts/feldspiel-kamera-app-aufnahmen-07-12.mjs <ordner> <disziplin> [1920x1080,2560x1440] [bilder]
// Je Bild: window.__arena.feldKameraProbe() (Zoom, Bildmitte, sichere Zone), Lage des Kamera-Knopfs, Seitenscroll.
// Nie Escape druecken (in der App "zurueck"). Schreibt nichts in den Spielstand ausser dem, was die Arena selbst tut.
// ===================================================================================
import { chromium } from "playwright";
import { existsSync, mkdirSync, appendFileSync } from "node:fs";
import path from "node:path";

const PORT = process.env.FK_PORT || "3377";
const SAVE = process.env.FK_SAVE;
const TEAM = process.env.FK_TEAM || "D-P";
if (!SAVE) throw new Error("FK_SAVE fehlt");
const OUT = path.resolve(process.argv[2] || "docs/design/feldspiel-kamera-07-12");
const DISZ = process.argv[3] || "football";
const VPS = (process.argv[4] || "1920x1080,2560x1440").split(",").map((x) => x.split("x").map(Number));
const BILDER = Number(process.argv[5] || 8);
mkdirSync(OUT, { recursive: true });
const LOG = path.join(OUT, "aufnahmen.jsonl");
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);

async function main() {
  const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  try {
    for (const [w, h] of VPS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
      const page = await ctx.newPage();
      page.setDefaultTimeout(240_000);
      const fehler = [];
      page.on("pageerror", (e) => fehler.push("pageerror: " + e.message.slice(0, 200)));
      const probe = () => page.evaluate(() => (window.__arena && window.__arena.feldKameraProbe ? window.__arena.feldKameraProbe() : null));
      const masse = () => page.evaluate(() => {
        const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
        const k = document.getElementById("kameraschalter");
        const ctrl = k && k.closest(".ctrl");
        const se = document.scrollingElement;
        return { knopf: k && !k.hidden ? { text: k.textContent, rect: r(k), inLeiste: !!ctrl } : null, cv: r(document.querySelector("#cv")),
          scroll: [se.scrollWidth > innerWidth + 1, se.scrollHeight > innerHeight + 1] };
      });
      const bild = async (name, extra = {}) => {
        const p = await probe();
        const m = await masse();
        await page.mouse.move(2, 2);
        const datei = `kamera-${DISZ}-${name}-${w}x${h}.png`;
        await page.screenshot({ path: path.join(OUT, datei), timeout: 240_000 });
        const zeile = { datei, w, h, disziplin: DISZ, kamera: p, ...m, ...extra };
        appendFileSync(LOG, JSON.stringify(zeile) + "\n");
        console.log(datei, JSON.stringify({ kamera: p, knopf: m.knopf && m.knopf.text, scroll: m.scroll, ...extra }));
      };
      const url = `http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`;
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 600_000 });
      for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
      const zur = page.getByText(/Zur (Battle )?Arena/i).first();
      await zur.waitFor({ state: "visible", timeout: 120_000 }).catch(() => console.log("  kein Zur-Arena-Knopf"));
      await zur.click().catch(() => undefined);
      await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 240_000 }).catch(() => console.log("  kein HUD"));
      await page.waitForTimeout(2500);
      const st = page.getByTestId("arena-vorstellung-start");
      if (await st.isVisible().catch(() => false)) { await st.click().catch(() => undefined); await page.waitForTimeout(2000); }
      // Frischer Browser-Kontext = Vorgabe "Aktion".
      await page.evaluate(() => { const spd = document.getElementById("spd"); for (let i = 0; i < 3 && spd && !/1/.test(spd.textContent || ""); i += 1) spd.click(); });
      await bild("vor-start");
      const start = page.getByRole("button", { name: /(Kampf|Spiel) starten/i }).first();
      if (await start.isVisible().catch(() => false)) await start.click().catch(() => undefined);
      else await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
      await page.waitForTimeout(6000);
      for (let i = 1; i <= BILDER; i += 1) { await bild(`folge-${String(i).padStart(2, "0")}`); await page.waitForTimeout(1000); }
      // Schalter: Klick auf den Knopf in der Bedienleiste -> Ganzes Feld, dann zurueck auf Aktion.
      await page.evaluate(() => { const k = document.getElementById("kameraschalter"); if (k) k.click(); });
      await page.waitForTimeout(1500);
      await bild("ganzes-feld", { gespeichert: await page.evaluate(() => { try { return localStorage.getItem("oly-arena-feldkamera"); } catch { return null; } }) });
      await page.evaluate(() => { const k = document.getElementById("kameraschalter"); if (k) k.click(); });
      await page.waitForTimeout(2500);
      await bild("aktion-wieder");
      if (fehler.length) console.log("Fehler:", fehler.slice(0, 5));
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
