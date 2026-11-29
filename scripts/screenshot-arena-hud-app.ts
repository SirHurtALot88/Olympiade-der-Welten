// Aufnahme des Arena-HUD „Spielerlebnis“ aus der laufenden App (28.11., docs/design/arena-hud-bau-28-11.md).
// Voraussetzung: ein laufender Dev-Server auf einer SQLite-KOPIE (nie dem echten Stand), z. B.
//   OLY_APP_SQLITE_PATH=/tmp/abb/hud.sqlite OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 PORT=3217 npm run dev
// Aufruf (unter flock /tmp/oly-aufnahme.lock, ein Browser zugleich):
//   HUD_PORT=3217 HUD_SAVE=<saveId> HUD_TEAM=<teamId> npx tsx scripts/screenshot-arena-hud-app.ts <ausgabeOrdner> <name> [viewports] [schritte]
// schritte: Komma-Liste aus start, warte<ms>, blatt<1-4>, hud, karten (Taste S), ende, foto<suffix>, d2 (zweite Disziplin waehlen)
import fs from "node:fs/promises";
import path from "node:path";
import { chromium, type Page } from "@playwright/test";

const PORT = process.env.HUD_PORT ?? "3217";
const BASE = `http://localhost:${PORT}`;
const OUT = path.resolve(process.argv[2] ?? "docs/design/arena-hud-bau-28-11");
const NAME = process.argv[3] ?? "app";
const VPS = (process.argv[4] ?? "1920x1080").split(",").map((v) => v.split("x").map(Number) as [number, number]);
const SCHRITTE = (process.argv[5] ?? "start,warte8000,foto").split(",");

async function dismiss(page: Page) {
  for (const name of [/^Erledigt$/, /^Später$/, /^Schließen$/, /^Verstanden$/]) {
    const b = page.getByRole("button", { name });
    if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined);
  }
}

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({
    args: ["--disable-dev-shm-usage", "--disable-gpu"],
    ...(process.env.HUD_CHROMIUM ? { executablePath: process.env.HUD_CHROMIUM } : {}),
  });
  try {
    for (const [w, h] of VPS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
      const page = await ctx.newPage();
      const fehler: string[] = [];
      page.on("pageerror", (e) => fehler.push(`pageerror: ${e.message}`));
      page.on("console", (m) => {
        if (m.type() === "error") fehler.push(`console: ${m.text().slice(0, 240)}`);
      });
      const url = new URL("/foundation", BASE);
      url.searchParams.set("view", "matchday-arena");
      if (process.env.HUD_TEAM) url.searchParams.set("team", process.env.HUD_TEAM);
      if (process.env.HUD_SAVE) url.searchParams.set("saveId", process.env.HUD_SAVE);
      // Erster Aufruf nach dem Start des Dev-Servers: das Uebersetzen laeuft noch, die Seite stuerzt dabei gelegentlich ab
      // („Page crashed“) -- dann einmal neu laden.
      await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 600_000 }).catch(async (e) => {
        console.log("[hud] erneut laden:", String(e).split("\n")[0]);
        await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 600_000 });
      });
      await page.waitForTimeout(3000);
      await dismiss(page);
      const zur = page.getByText(/Zur Battle Arena/).first();
      if (await zur.isVisible().catch(() => false)) await zur.click().catch(() => undefined);
      for (const s of SCHRITTE) {
        if (s === "d2") {
          await page.getByTestId("arena-discipline-select").selectOption({ index: 1 }, { force: true }).catch((e) => console.log("[hud] select:", String(e).split("\n")[0]));
          await page.waitForTimeout(2000);
        } else if (s === "start") {
          const st = page.getByTestId("arena-vorstellung-start");
          await st.waitFor({ state: "visible", timeout: 300_000 }).catch(() => console.log("[hud] keine Vorstellung"));
          await st.click().catch(() => undefined);
          await page.waitForTimeout(2500);
          await page.evaluate(() => {
            const spd = document.getElementById("spd");
            for (let i = 0; i < 3 && spd && !/4/.test(spd.textContent ?? ""); i += 1) spd.click();
            const play = document.getElementById("play");
            if (play && !/Pause/i.test(play.textContent ?? "")) play.click();
          });
        } else if (s.startsWith("warte")) {
          await page.waitForTimeout(Number(s.slice(5)) || 1000);
        } else if (s.startsWith("blatt")) {
          await page.keyboard.press(s.slice(5) || "1");
          await page.waitForTimeout(400);
        } else if (s === "pause") {
          await page.evaluate(() => {
            const play = document.getElementById("play");
            if (play && /Pause/i.test(play.textContent ?? "")) play.click();
          });
          await page.waitForTimeout(400);
        } else if (s === "karten") {
          // Spielerkarten ein-/ausblenden (Taste S, 29.11.).
          await page.keyboard.press("s");
          await page.waitForTimeout(400);
        } else if (s === "hud") {
          await page.keyboard.press("h");
          await page.waitForTimeout(400);
        } else if (s === "ende") {
          await page.getByTestId("oly-arena-buehne-quicksim").click().catch(() => undefined);
          await page.getByText(/Spiel zu Ende/).first().waitFor({ state: "visible", timeout: 240_000 }).catch(() => console.log("[hud] kein Spielende"));
          await page.waitForTimeout(1500);
        } else if (s.startsWith("foto")) {
          await page.mouse.move(w - 2, 60);
          const datei = path.join(OUT, `${NAME}${s.slice(4) ? "-" + s.slice(4) : ""}-${w}.png`);
          await page.screenshot({ path: datei });
          // Als Text, nicht als Funktion: tsx haengt sonst __name-Helfer an innere Funktionen, die es im Browser nicht gibt.
          const mass = (await page.evaluate(`(() => {
            function r(sel) { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect();
              return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; }
            function sichtbar(e) { const b = e.getBoundingClientRect(); const st = getComputedStyle(e);
              return b.width > 0 && b.height > 0 && st.visibility !== "hidden" && st.display !== "none"; }
            const a = window.__arena;
            return { scroll: [document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight, innerWidth, innerHeight],
              cv: r("#cv"), mdffa: r("#mdffaCv"), fortsetzung: r(".oly-arena-fortsetzung"), kolL: r(".oly-hud-erlebnis .kol.l"), top: r(".oly-hud-erlebnis .top"), stand: r('[data-testid="arena-hud-stand"]'), ctrl: r(".arenaraum>.ctrl"),
              leisten: Array.from(document.querySelectorAll(".ctrl,.mdffa-ctrl,.bed")).filter(sichtbar).length,
              karten: document.querySelectorAll(".oly-hud-erlebnis .sk").length,
              hud: a && a.hudErlebnis ? a.hudErlebnis() : null };
          })()`)) as { hud: unknown } & Record<string, unknown>;
          console.log(`[hud] ${path.basename(datei)} ${JSON.stringify({ ...mass, hud: mass.hud ? { disc: (mass.hud as { disc: string }).disc, stand: (mass.hud as { stand: string }).stand, p: (mass.hud as { fortschritt: number }).fortschritt } : null })}`);
        }
      }
      if (fehler.length) console.log("[hud] Fehler:", JSON.stringify(fehler.slice(0, 8)));
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}

void main();
