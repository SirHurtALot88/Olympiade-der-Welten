/* eslint-disable no-console */
/**
 * AUFNAHMEN AUS DER ECHTEN APP fuer die Saisonende-Feier (29.11., docs/design/saisonende-feier-bau-29-11.md).
 * Liest die Wegwerf-Kopie (`scripts/baue-feier-wegwerfkopie.ts`), startet den Dev-Server (Auto-Export AUS) gegen genau diese Datei, nimmt
 * jede Ansicht bei 1920x1080, 2560x1440 und 1710x1112 auf und legt zu jedem Mockup-Bild ein Paar „Mockup | App“ daneben.
 * Immer unter `flock /tmp/oly-aufnahme.lock` aufrufen.
 *
 * Aufruf: OLY_APP_SQLITE_PATH=/tmp/feier-kopie.sqlite OLY_SHOT_SAVE=<saveId> npx tsx scripts/screenshot-saisonende-feier.ts
 * Optional: OLY_SHOT_NUR=<Regex auf den Aufnahmenamen>, OLY_SHOT_TEAM=<Team-ID des Betrachters (URL-Parameter team)>, OLY_SHOT_PRAEFIX=<Namenspraefix, z. B. "live-">, OLY_SHOT_LIVE=1 (zusaetzlich die Aufnahme
 * „Feier oeffnet sich von selbst“ ohne gewaehlte Ansicht)
 */
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { chromium, type Browser, type Page } from "@playwright/test";

const PORT = process.env.SCREENSHOT_PORT ?? "3218";
const BASE_URL = `http://localhost:${PORT}`;
const OUT = path.join(process.cwd(), "docs", "design", "saisonende-feier-bau-29-11");
const MOCKUP = path.join(process.cwd(), "docs", "design", "saisonende-feier-29-11");
const SQLITE = process.env.OLY_APP_SQLITE_PATH ?? "";
const SAVE = process.env.OLY_SHOT_SAVE ?? "";

async function erreichbar(ms: number) {
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), ms);
    const r = await fetch(`${BASE_URL}/foundation`, { cache: "no-store", signal: c.signal });
    clearTimeout(t);
    return r.status < 500;
  } catch {
    return false;
  }
}

async function schliesseBriefing(page: Page) {
  const backdrop = page.getByTestId("season-briefing-backdrop");
  if (!(await backdrop.isVisible().catch(() => false))) return;
  for (const name of [/^Erledigt$/, /^Später$/]) {
    const b = page.getByRole("button", { name });
    if (await b.isVisible().catch(() => false)) {
      await b.click();
      break;
    }
  }
  await backdrop.waitFor({ state: "hidden", timeout: 20_000 }).catch(() => undefined);
}

const GROESSEN: Array<[number, number]> = [[1920, 1080], [2560, 1440], [1710, 1112]];

async function paar(browser: Browser, mockupDatei: string, appDatei: string, ziel: string) {
  const ctx = await browser.newContext({ viewport: { width: 2000, height: 1200 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const lies = async (p: string) => `data:image/png;base64,${(await fs.readFile(p)).toString("base64")}`;
  const html = `<body style="margin:0;background:#111;color:#eee;font:600 20px sans-serif"><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:8px">
    <div>Mockup<br><img style="width:100%" src="${await lies(mockupDatei)}"></div><div>App<br><img style="width:100%" src="${await lies(appDatei)}"></div></div></body>`;
  await page.setContent(html);
  await page.waitForTimeout(300);
  await page.screenshot({ path: ziel, fullPage: true });
  await ctx.close();
}

async function main() {
  if (!/^\/tmp\//.test(SQLITE) || !SAVE) throw new Error("OLY_APP_SQLITE_PATH (unter /tmp) und OLY_SHOT_SAVE setzen.");
  await fs.mkdir(OUT, { recursive: true });
  const server: ChildProcess = spawn("npm", ["run", "dev"], {
    env: { ...process.env, OLY_APP_SQLITE_PATH: SQLITE, PORT, OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0" },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  console.log(`[aufnahme] Dev-Server PID ${server.pid}`);
  let browser: Browser | null = null;
  try {
    const frist = Date.now() + 900_000;
    while (!(await erreichbar(40_000))) {
      if (Date.now() > frist) throw new Error("Dev-Server nicht erreichbar");
      await delay(2000);
    }
    browser = await chromium.launch({ args: ["--disable-dev-shm-usage", "--disable-gpu"] });
    const aufnahme = async (name: string, query: Record<string, string>, mockup: string | null, vorher: (p: Page) => Promise<void> = async () => undefined) => {
      if (process.env.OLY_SHOT_NUR && !new RegExp(process.env.OLY_SHOT_NUR).test(name)) return;
      for (const [b, h] of GROESSEN) {
        for (let versuch = 1; versuch <= 3; versuch += 1) {
          const ctx = await browser!.newContext({ viewport: { width: b, height: h }, deviceScaleFactor: 1 });
          try {
            const page = await ctx.newPage();
            const fehler: string[] = [];
            page.on("pageerror", (e) => fehler.push(String(e).slice(0, 200)));
            const url = new URL("/foundation", BASE_URL);
            for (const [k, v] of Object.entries({ saveId: SAVE, ...(process.env.OLY_SHOT_TEAM ? { team: process.env.OLY_SHOT_TEAM } : {}), ...query })) url.searchParams.set(k, v);
            await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 120_000 });
            await schliesseBriefing(page);
            await page.getByTestId("foundation-regieband").waitFor({ state: "visible", timeout: 120_000 });
            await page.waitForFunction(() => !/WIRD GELADEN/i.test(document.body.innerText), undefined, { timeout: 150_000 }).catch(() => undefined);
            await page.waitForTimeout(1500);
            await schliesseBriefing(page);
            await page.waitForTimeout(4000);
            if (query.view && !page.url().includes(`view=${query.view}`)) {
              await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 120_000 });
              await page.waitForTimeout(5000);
            }
            await page.getByTestId("saisonende-feier").first().waitFor({ state: "visible", timeout: 150_000 });
            await vorher(page);
            await page.waitForTimeout(1200);
            const messung = await page.evaluate(() => {
              const w = document.querySelector<HTMLElement>('[data-testid="saisonende-feier"]');
              const abgeschnitten: string[] = [];
              w?.querySelectorAll<HTMLElement>("b, span, small, h2, h3, p, a, button").forEach((e) => {
                if (e.children.length === 0 && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== "visible" && getComputedStyle(e).textOverflow === "ellipsis") {
                  abgeschnitten.push((e.textContent ?? "").slice(0, 40));
                }
              });
              const kaputt = Array.from(document.images).filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src.slice(-60));
              return {
                scrollH: document.documentElement.scrollHeight - window.innerHeight,
                scrollB: document.documentElement.scrollWidth - window.innerWidth,
                wurzelH: w ? Math.round(w.getBoundingClientRect().height) : -1,
                abgeschnitten: abgeschnitten.slice(0, 6),
                kaputteBilder: kaputt.slice(0, 6),
              };
            });
            const datei = path.join(OUT, `app-${process.env.OLY_SHOT_PRAEFIX ?? ""}${name}-${b}.png`);
            await page.screenshot({ path: datei });
            console.log(`[aufnahme] app-${name}-${b}.png  Seitenscroll v=${messung.scrollH} h=${messung.scrollB} Wurzelhoehe=${messung.wurzelH} Ellipsen=${JSON.stringify(messung.abgeschnitten)} kaputteBilder=${JSON.stringify(messung.kaputteBilder)} Fehler=${fehler.length}${fehler.length ? ` ${fehler[0]}` : ""}`);
            await ctx.close();
            if (mockup) {
              const m = path.join(MOCKUP, `${mockup}-${b}.png`);
              const vorhanden = await fs.stat(m).then(() => true, () => false);
              if (vorhanden && (b === 1920 || b === 2560)) await paar(browser!, m, datei, path.join(OUT, `paar-${process.env.OLY_SHOT_PRAEFIX ?? ""}${name}-${b}.png`));
            }
            break;
          } catch (e) {
            console.log(`[aufnahme] ${name} ${b} Versuch ${versuch}: ${String(e).slice(0, 140)}`);
            await ctx.close().catch(() => undefined);
          }
        }
      }
    };
    const wahl = (muster: RegExp) => async (p: Page) => {
      await p.getByTestId("saisonende-feier").locator("a[data-testid^='feier-wahl-']").filter({ hasText: muster }).first().click();
    };
    if (process.env.OLY_SHOT_LIVE === "1") {
      // Stand DIREKT NACH DEM LETZTEN SPIELTAG (Wegwerf-Kopie `*.live.sqlite`): die Feier oeffnet sich von selbst, ohne dass eine Ansicht gewaehlt wird.
      await aufnahme("auto-oeffnen-live", {}, null, async (p) => {
        console.log(`[aufnahme] auto-oeffnen: URL ${p.url().replace(BASE_URL, "")}`);
      });
    }
    await aufnahme("feier-liga1", { view: "saisonFeier" }, "01-feier-liga1");
    await aufnahme("feier-liga2", { view: "saisonFeier" }, "02-feier-liga2", wahl(/Liga 2/));
    await aufnahme("feier-mannschaftsfoto", { view: "saisonFeier" }, "03-feier-mannschaftsfoto", wahl(/Dein Team/));
    await aufnahme("rueckblick", { view: "saisonFeier" }, "04-rueckblick", async (p) => {
      await p.getByTestId("feier-reiter-rueckblick").click();
    });
    await aufnahme("album", { view: "erinnerungsfotos" }, "05-galerie");
    await aufnahme("album-gross", { view: "erinnerungsfotos" }, "06-galerie-gross", async (p) => {
      await p.getByTestId("album-gross").click();
    });
  } finally {
    await browser?.close().catch(() => undefined);
    try {
      if (server.pid) process.kill(-server.pid, "SIGTERM");
    } catch {
      /* schon beendet */
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
