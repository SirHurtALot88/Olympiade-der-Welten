// SICHTPRUEFUNG FORMAT-VARIANTEN IN DER ECHTEN APP (29.11., docs/design/format-varianten-bau-29-11.md).
// Spielplan (Saison-Leiste + Spieltag-Kopf, Disziplinen-Tabelle), Einsatzliste, Arena-Kopf und Endstand bei 1920x1080 und 2560x1440.
// Voraussetzung: Dev-Server auf einer SPIELSTAND-KOPIE mit einer Saison mit Ziehung, der aktuelle Spieltag gebucht
// (scripts/format-varianten-sicht-vorbereiten.ts), z. B.
//   OLY_APP_SQLITE_PATH=<kopie> OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 IS_WEBPACK_TEST=1 NODE_OPTIONS=--max-old-space-size=6144 PORT=3291 npm run dev
// Aufruf (nur EIN Browser zugleich):
//   FV_SAVE=<saveId> FV_TEAM=<teamId> flock /tmp/oly-aufnahme.lock node scripts/format-varianten-aufnahmen.mjs <ausgabeOrdner> [schritte]
// schritte (Komma): spielplan,disziplinen,einsatzliste,arena  (Standard: alle)
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

const PORT = process.env.FV_PORT || "3291";
const SAVE = process.env.FV_SAVE;
const TEAM = process.env.FV_TEAM || "D-P";
if (!SAVE) throw new Error("FV_SAVE fehlt");
const OUT = path.resolve(process.argv[2] || "docs/design/format-varianten-bau-29-11");
const SCHRITTE = new Set((process.argv[3] || "spielplan,disziplinen,einsatzliste,arena").split(","));
const VPS = (process.env.FV_VPS || "1920x1080,2560x1440").split(",").map((x) => x.split("x").map(Number));
const PRAEFIX = process.env.FV_PRAEFIX || "";
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const basis = `http://localhost:${PORT}/foundation`;
const url = (view, extra = "") => `${basis}?view=${view}&team=${TEAM}&saveId=${SAVE}${extra}`;

const MASSE = `(() => ({ scroll: [document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight, innerWidth, innerHeight],
  marken: Array.from(document.querySelectorAll('[data-testid^="spielplan-slot-name"],[data-testid^="elm-format-"],[data-testid="spielplan-slot-format"]')).map((e) => e.textContent.trim()).slice(0, 8),
  zeilen: Array.from(document.querySelectorAll('[data-testid$="-format"]')).map((e) => e.textContent.trim()).slice(0, 24) }))()`;

async function weg(page) {
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/, /^Schließen$/]) {
    const b = page.getByRole("button", { name: n });
    if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined);
  }
}

async function main() {
  const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  try {
    for (const [w, h] of VPS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
      const page = await ctx.newPage();
      const fehler = [];
      page.on("pageerror", (e) => fehler.push("pageerror: " + e.message.slice(0, 200)));
      const bild = async (name) => {
        const m = await page.evaluate(MASSE).catch(() => null);
        await page.screenshot({ path: path.join(OUT, `${PRAEFIX}${name}-${w}.png`) });
        console.log(`${PRAEFIX}${name}-${w}`, JSON.stringify(m));
      };
      if (SCHRITTE.has("spielplan")) {
        await page.goto(url("diszis"), { waitUntil: "domcontentloaded", timeout: 600_000 });
        await weg(page);
        await page.getByTestId("spielplan-tag-1").first().waitFor({ state: "visible", timeout: 300_000 });
        await page.waitForTimeout(2500);
        // Einen Spieltag mit Variante waehlen (FV_TAG), damit Kopf und Leiste eine Variante zeigen.
        await page.getByTestId(`spielplan-tag-${process.env.FV_TAG || "7"}`).first().click().catch(() => undefined);
        await page.waitForTimeout(1200);
        await bild("01-spielplan-saison");
      }
      if (SCHRITTE.has("disziplinen")) {
        if (!SCHRITTE.has("spielplan")) {
          await page.goto(url("diszis"), { waitUntil: "domcontentloaded", timeout: 600_000 });
          await weg(page);
        }
        await page.getByTestId("spielplan-ansicht-disziplinen").click().catch(() => console.log("  kein Disziplinen-Reiter"));
        await page.waitForTimeout(2000);
        await bild("02-spielplan-disziplinen");
      }
      if (SCHRITTE.has("einsatzliste")) {
        await page.goto(url("lineup"), { waitUntil: "domcontentloaded", timeout: 600_000 });
        await weg(page);
        await page.locator('[data-testid^="elm-format-"]').first().waitFor({ state: "visible", timeout: 300_000 }).catch(() => console.log("  keine Formatmarke in der Einsatzliste"));
        await page.waitForTimeout(2500);
        await bild("03-einsatzliste");
      }
      if (SCHRITTE.has("arena")) {
        await page.goto(url("matchday-arena"), { waitUntil: "domcontentloaded", timeout: 600_000 });
        await weg(page);
        const zur = page.getByText(/Zur Battle Arena/).first();
        await zur.waitFor({ state: "visible", timeout: 120_000 }).catch(() => console.log("  kein 'Zur Battle Arena'"));
        await zur.click().catch(() => undefined);
        const st = page.getByTestId("arena-vorstellung-start");
        await st.waitFor({ state: "visible", timeout: 240_000 }).catch(() => console.log("  keine Vorstellung"));
        await page.waitForTimeout(1500);
        await st.click().catch(() => undefined);
        await page.waitForTimeout(2500);
        await page.evaluate(() => {
          const spd = document.getElementById("spd");
          for (let i = 0; i < 3 && spd && !/4/.test(spd.textContent || ""); i += 1) spd.click();
          const play = document.getElementById("play");
          if (play && !/Pause/i.test(play.textContent || "")) play.click();
        });
        await page.waitForTimeout(6000);
        await bild("04-arena-kopf");
        // Tab-Tafel (gehalten), Vollbild (F), Tastenhilfe (?) -- dieselben Tasten wie in scripts/arena-alle-disziplinen-aufnahmen.mjs.
        await page.keyboard.down("Tab");
        await page.waitForTimeout(600);
        await bild("04b-arena-tab");
        await page.keyboard.up("Tab");
        await page.waitForTimeout(400);
        await page.keyboard.press("f");
        await page.waitForTimeout(1200);
        await bild("04c-arena-vollbild");
        await page.keyboard.press("f");
        await page.waitForTimeout(800);
        await page.keyboard.press("Shift+Slash");
        await page.waitForTimeout(500);
        await bild("04d-arena-hilfe");
        await page.keyboard.press("Shift+Slash");
        await page.waitForTimeout(300);
        await page.getByTestId("oly-arena-buehne-quicksim").click().catch(() => console.log("  kein Quick-Sim-Knopf"));
        await page.getByText(/Spiel zu Ende|Endstand/).first().waitFor({ state: "visible", timeout: 240_000 }).catch(() => console.log("  kein Spielende"));
        await page.waitForTimeout(2500);
        await bild("05-arena-endstand");
      }
      if (fehler.length) console.log("  Fehler:", JSON.stringify(fehler.slice(0, 5)));
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}
void main();
