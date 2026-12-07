// SICHTPRUEFUNG SHOOTOUT-HUD IN DER ECHTEN APP (06.12., docs/design/shootout-hud-06-12.md): Arena auf einer Spielstand-Kopie,
// deren aktueller Spieltag ein gebuchtes Hockey-Shootout enthaelt. Szenen ueber die Lesesonde hockeyShootoutStand() und
// szeneSchritt() (Ansage, laufendes Fenster, Regel-Blatt per Taste R, Endstand).
//   HS_SAVE=<saveId> HS_TEAM=D-P HS_PORT=3481 flock /tmp/oly-aufnahme.lock node scripts/hockey-shootout-hud-aufnahmen.mjs <ordner>
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

const PORT = process.env.HS_PORT || "3377";
const SAVE = process.env.HS_SAVE || "new-game-1795114260527-nzr0z9";
const TEAM = process.env.HS_TEAM || "D-P";
const OUT = path.resolve(process.argv[2] || "docs/design/shootout-hud-06-12");
const VPS = (process.env.HS_VPS || "1920x1080,2560x1440").split(",").map((x) => x.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell"].find(existsSync);
const url = `http://localhost:${PORT}/foundation?view=matchdayArena&team=${TEAM}&saveId=${SAVE}`;

async function weg(page) {
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/, /^Schließen$/]) {
    const b = page.getByRole("button", { name: n });
    if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined);
  }
}
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
try {
  for (const [w, h] of VPS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
    const page = await ctx.newPage();
    page.setDefaultTimeout(240_000);
    const fehler = [];
    page.on("pageerror", (e) => fehler.push("pageerror: " + e.message.slice(0, 200)));
    const bild = async (name) => { await page.mouse.move(w - 4, h - 4); await page.screenshot({ path: path.join(OUT, `app-${name}-${w}.png`), timeout: 240_000 }); console.log(`app-${name}-${w}`); };
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 600_000 });
    await weg(page);
    // Vorraum (gebuchter Spieltag): Hockey im Auswahlfeld waehlen, "Zur Arena" oeffnet den Motor, "Auftakt" startet die Vorstellung.
    const sel = page.getByTestId("arena-discipline-select");
    await sel.waitFor({ state: "visible", timeout: 200_000 }).catch(async () => { console.log("  keine Auswahl"); await bild("diagnose-auswahl"); });
    const opts = await sel.locator("option").allTextContents().catch(() => []);
    console.log("  Disziplinen:", JSON.stringify(opts));
    const idx = opts.findIndex((t) => /hockey/i.test(t));
    if (idx >= 0) await sel.selectOption({ index: idx }).catch(() => undefined);
    await page.waitForTimeout(4000);
    await page.getByRole("button", { name: /Zur Arena/i }).first().click({ timeout: 120_000 }).catch(() => console.log("  kein 'Zur Arena'"));
    await page.locator("#play").waitFor({ state: "visible", timeout: 150_000 }).catch(() => console.log("  kein Auftakt-Knopf"));
    await page.waitForTimeout(2500);
    await page.locator("#play").click().catch(() => undefined);
    await page.waitForTimeout(3000);
    const stand = await page.evaluate(() => (window.__arena && window.__arena.hockeyShootoutStand ? (({ dauer, n, wertung, fenster, schuesse }) => ({ dauer, n, wertung, fenster, schuesse }))(window.__arena.hockeyShootoutStand()) : null));
    if (!stand) { console.log("  KEIN Shootout aktiv"); await bild("kein-shootout"); await ctx.close(); continue; }
    console.log(`  Shootout: ${stand.fenster.length} Fenster, Dauer ${stand.dauer.toFixed(1)} s, ${stand.schuesse.length} Schuesse, ${stand.wertung}`);
    const f = stand.fenster[Math.min(2, stand.fenster.length - 1)];
    const zu = async (t) => page.evaluate((z) => { const s = window.__arena.hockeyShootoutStand(); return window.__arena.szeneSchritt(Math.max(0, Math.round((z - s.t) * 60))); }, t);
    await page.evaluate(() => { const play = document.getElementById("play"); if (play && /Pause/i.test(play.textContent || "")) play.click(); });
    await zu(f.start - 1.4); await page.waitForTimeout(500); await bild("ansage");
    await zu(f.start + 11.5); await page.waitForTimeout(500); await bild("lauf");
    await page.keyboard.press("r"); await page.waitForTimeout(500); await bild("regeln");
    await page.keyboard.press("r"); await page.waitForTimeout(200);
    await zu(stand.dauer + 0.6); await page.waitForTimeout(2500); await bild("ende");
    if (fehler.length) console.log("  Fehler:", JSON.stringify(fehler.slice(0, 5)));
    await ctx.close();
  }
} finally { await browser.close(); }
