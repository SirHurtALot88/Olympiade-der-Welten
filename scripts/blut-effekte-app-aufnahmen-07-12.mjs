// ===================================================================================
// BLUT- UND TREFFER-EFFEKTE IN DER ECHTEN APP (Bau 07.12., docs/design/blut-effekte-bau-07-12.md): Aufnahmen fuer den
// Abgleich mit dem Mockup public/mockups/blut-effekte-07-12.html.
// Auf einer SPIELSTAND-KOPIE (nie der echte Stand), deren aktueller Spieltag ein gebuchtes TDM-Spiel enthaelt:
//   OLY_APP_SQLITE_PATH=<kopie> AHD_MATCHDAY=<spieltag> npx tsx scripts/arena-alle-disziplinen-vorbereiten.ts <saveId> <teamId> tdm
// Produktions-Server auf der Kopie (Port BE_PORT), dann (nur EIN Browser zugleich):
//   BE_SAVE=<saveId> BE_TEAM=<teamId> BE_PORT=3377 flock -w 1800 /tmp/oly-aufnahme.lock timeout 1800 node scripts/blut-effekte-app-aufnahmen-07-12.mjs <ordner> [1920x1080,2560x1440]
// Ablauf je Fenstergroesse: Arena oeffnen, Kampf starten (Tempo 1x), echte Treffer mitten im Gefecht festhalten; dann ueber
// window.__arena.blutProbe() je Stoff Treffer, Volltreffer und Tod an einem stehenden Kaempfer ausloesen (nur Anzeige) und
// festhalten, zuletzt den Schalter auf "aus" (Klick auf den Knopf in der Bedienleiste) und dieselben Stufen noch einmal.
// Gibt je Bild aus, welcher Kaempfer welchen Stoff hat und wie voll die Listen sind; Ausschnitte um den Kaempfer legt
// scripts/blut-effekte-ausschnitte.py daneben.
// ===================================================================================
import { chromium } from "playwright";
import { existsSync, mkdirSync, appendFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const PORT = process.env.BE_PORT || "3377";
const SAVE = process.env.BE_SAVE;
const TEAM = process.env.BE_TEAM || "D-P";
if (!SAVE) throw new Error("BE_SAVE fehlt");
const OUT = path.resolve(process.argv[2] || "docs/design/blut-effekte-bau-07-12");
const VPS = (process.argv[3] || "1920x1080").split(",").map((x) => x.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const LOG = path.join(OUT, "aufnahmen.jsonl");
if (!process.env.BE_ANHAENGEN) writeFileSync(LOG, "");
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
      const probe = (o) => page.evaluate((o2) => (window.__arena && window.__arena.blutProbe ? window.__arena.blutProbe(o2) : null), o || {});
      const cvRect = () => page.evaluate(() => { const c = document.querySelector("#cv"); if (!c) return null; const b = c.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; });
      const bild = async (name, extra = {}) => {
        const p = await probe({});
        const r = await cvRect();
        await page.mouse.move(2, 2);
        const datei = `blut-${name}-${w}x${h}.png`;
        await page.screenshot({ path: path.join(OUT, datei), timeout: 240_000 });
        const zeile = { datei, w, h, cv: r, W: p && p.W, H: p && p.H, menge: p && p.menge, stand: p && p.stand, bilder: p && p.bilder, ...extra };
        appendFileSync(LOG, JSON.stringify(zeile) + "\n");
        console.log(datei, JSON.stringify({ menge: zeile.menge, stand: zeile.stand, bilder: zeile.bilder, ...extra }));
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
      // Schalter auf "voll" (der Wert ist je Browser gespeichert; frischer Kontext = Standard).
      await probe({ menge: "voll" });
      await page.evaluate(() => { const spd = document.getElementById("spd"); for (let i = 0; i < 3 && spd && !/1/.test(spd.textContent || ""); i += 1) spd.click(); });
      const start = page.getByRole("button", { name: /Kampf starten/i }).first();
      if (await start.isVisible().catch(() => false)) await start.click().catch(() => undefined);
      else await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
      // 1) Echte Treffer mitten im Gefecht (keine Sonde): alle 0,7 s nachsehen, die ersten drei Bilder mit Effekten festhalten.
      let echte = 0;
      for (let i = 0; i < 90 && echte < 3; i += 1) {
        await page.waitForTimeout(700);
        const p = await probe({});
        if (p && p.stand && p.stand.oben >= 2) { echte += 1; await bild(`echt-${echte}`, { quelle: "Spiel" }); await page.waitForTimeout(2500); }
      }
      // 2) Je Stoff ein stehender Kaempfer: Treffer, Volltreffer, Tod per Sonde.
      const p0 = await probe({});
      console.log("Stoffe:", JSON.stringify((p0 && p0.stoffe) || []));
      const gesehen = new Set();
      const wahl = [];
      for (const k of (p0 && p0.stoffe) || []) if (!k.down && !gesehen.has(k.stoff)) { gesehen.add(k.stoff); wahl.push(k); }
      const stufen = [["wenig", 260], ["viel", 300], ["tod", 1800]];
      const zeigeStufen = async (praefix) => {
        for (const k of wahl.slice(0, 4)) {
          for (const [stufe, warte] of stufen) {
            await probe({ leeren: true });
            await probe({ ausloesen: { name: k.n, stufe } });
            await page.waitForTimeout(warte);
            const pk = await probe({});
            const jetzt = ((pk && pk.stoffe) || []).find((x) => x.n === k.n) || k;
            await bild(`${praefix}-${k.stoff}-${stufe}`, { kaempfer: k.n, stoff: k.stoff, stufe, x: jetzt.x, y: jetzt.y });
          }
        }
      };
      // 2b) Alle Stoffe an EINEM stehenden Kaempfer (Sonde mit `wie`: Stoff und Farben einer Vorbild-Figur, nur fuer den
      // Abgleich mit der Mockup-Matrix -- im Spiel bestimmt die Figur selbst den Stoff).
      const VORBILD = { gruen: "Gram", blau: "Chyros", schwarzrot: "Tremble", stein: "Stone Golem", metall: "Iron Golem", lava: "Lava Golem",
        eis: "Frosttitan", kristall: "Krag'Zul", blaetter: "Bluschel", bausteine: "Morphobrick" };
      const traeger = wahl.find((k) => k.stoff === "rot") || wahl[0];
      for (const [stoff, wie] of Object.entries(VORBILD)) {
        if (!traeger) break;
        for (const [stufe, warte] of stufen) {
          await probe({ leeren: true });
          await probe({ ausloesen: { name: traeger.n, wie, stufe } });
          await page.waitForTimeout(warte);
          const pk = await probe({});
          const jetzt = ((pk && pk.stoffe) || []).find((x) => x.n === traeger.n) || traeger;
          // Das Gefecht laeuft weiter: faellt der Traeger waehrend der Wartezeit wirklich, liegt seine eigene Lache (rot)
          // ueber der Sonden-Lache (Review 07.12., Zelle "blau/Tod" der 1920er-Matrix). Vermerken, nicht verschweigen.
          await bild(`stoff-${stoff}-${stufe}`, { kaempfer: traeger.n, wie, stoff, stufe, x: jetzt.x, y: jetzt.y, traegerGefallen: !!jetzt.down });
        }
      }
      await zeigeStufen("sonde");
      // 3) Schalter "aus" ueber den Knopf in der Bedienleiste, dieselben Stufen.
      const aus = page.locator('[data-blutmenge="kampf"] button[data-m="aus"]');
      if (await aus.isVisible().catch(() => false)) await aus.click();
      else console.log("  Schalter nicht sichtbar -- per Sonde");
      await probe({ menge: "aus" });
      await zeigeStufen("aus");
      for (const [stoff, wie] of [["lava", "Lava Golem"], ["stein", "Stone Golem"], ["blaetter", "Bluschel"]]) {
        for (const [stufe, warte] of stufen) {
          if (!traeger) break;
          await probe({ leeren: true });
          await probe({ ausloesen: { name: traeger.n, wie, stufe } });
          await page.waitForTimeout(warte);
          await bild(`aus-${stoff}-${stufe}`, { kaempfer: traeger.n, wie, stoff, stufe, x: traeger.x, y: traeger.y });
        }
      }
      await probe({ menge: "voll" });
      if (fehler.length) console.log("Fehler:", fehler.join(" | "));
      appendFileSync(LOG, JSON.stringify({ w, h, fehler }) + "\n");
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
