// ===================================================================================
// AUFNAHMEN 07.12.: Verkaufs-Einschätzung (neu), Verkaufsfenster und Verhandlungstisch (Verlängerung, Kauf) in der echten App.
// Produktions-Build (`next build`, dann `NODE_ENV=production npx tsx server.ts`) auf einer KOPIE des Live-Abbilds, Auto-Export AUS.
// Es wird nichts gebucht: nur Vorschauen (dryRun). KEIN Escape (in der App heißt Escape „zurück“): Fenster werden über ihr × geschlossen.
//
// AUFRUF (Server läuft schon auf SCREENSHOT_PORT):
//   OLY_APP_SQLITE_PATH=<kopie>.sqlite flock -w 900 /tmp/oly-aufnahme.lock timeout 900 \
//     npx tsx scripts/screenshot-transfermarkt-verkauf-verhandlung-07-12.ts --mit <playerId> --ohne <playerId> --out <ordner>
// Optionen: --team D-P, --nur peek,verk-team,verl-tm,kauf, --groessen 1920x1080,2560x1440,1710x1112
// ===================================================================================
import fs from "node:fs/promises";
import path from "node:path";

import { chromium, type Browser, type Page } from "@playwright/test";

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

const PORT = process.env.SCREENSHOT_PORT ?? "3377";
const BASE_URL = `http://localhost:${PORT}`;
const TEAM = arg("team", "D-P");
const OUT = path.resolve(arg("out", path.join(process.cwd(), "docs", "design", "transfermarkt-verkauf-verhandlung-07-12")));
const NUR = arg("nur", "").split(",").filter(Boolean);
const MIT = arg("mit", "");
const OHNE = arg("ohne", "");
const GROESSEN = arg("groessen", "1920x1080,2560x1440,1710x1112")
  .split(",")
  .map((g) => {
    const [b, h] = g.split("x").map(Number);
    return { breite: b!, hoehe: h! };
  });

async function schliesseBriefing(page: Page) {
  for (let i = 0; i < 6; i += 1) {
    const backdrop = page.getByTestId("season-briefing-backdrop");
    if (!(await backdrop.isVisible().catch(() => false))) return;
    const knopf = page.getByRole("button", { name: /^(Erledigt|Später)$/ }).first();
    if (await knopf.isVisible().catch(() => false)) await knopf.click();
    await page.waitForTimeout(500);
  }
}

async function geh(page: Page, saveId: string, view: string) {
  const url = new URL("/foundation", BASE_URL);
  url.searchParams.set("view", view);
  url.searchParams.set("saveId", saveId);
  url.searchParams.set("team", TEAM);
  await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.waitForLoadState("networkidle", { timeout: 120_000 }).catch(() => undefined);
  await page.waitForTimeout(4000);
  await schliesseBriefing(page);
}

/** Masse: Seitenscroll, Fenster gegen Bildschirm, Spalten mit Überlauf, gekappter Text (Ellipsis), Überlappung der Spalten. */
async function messe(page: Page, name: string, dialog: string) {
  const m = await page.evaluate(`(() => {
    const d = document.querySelector(${JSON.stringify(dialog)});
    const r = d ? d.getBoundingClientRect() : null;
    const spalten = d ? Array.from(d.querySelectorAll(".dsp")).map((e) => e.scrollHeight - e.clientHeight).filter((x) => x > 2) : [];
    const gekappt = d ? Array.from(d.querySelectorAll("*")).filter((e) => {
      const cs = getComputedStyle(e);
      return e.children.length === 0 && (e.textContent || "").trim().length > 0 && e.scrollWidth > e.clientWidth + 1 && (cs.overflow === "hidden" || cs.textOverflow === "ellipsis");
    }).map((e) => (e.textContent || "").trim().slice(0, 40)) : [];
    return {
      seitenscroll: document.documentElement.scrollHeight > window.innerHeight + 1 || document.documentElement.scrollWidth > window.innerWidth + 1,
      fenster: r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) } : null,
      ih: window.innerHeight,
      zuHoch: r ? r.bottom > window.innerHeight + 1 || r.top < -1 : null,
      spaltenUeberlauf: spalten,
      gekappt,
    };
  })()`);
  console.log(`[tm] ${name} ${JSON.stringify(m)}`);
}

async function shot(page: Page, name: string, dialog: string) {
  // Maus in die rechte untere Ecke: die aufgeklappte Icon-Schiene (Hover) würde das Fenster verdecken.
  const vp = page.viewportSize();
  await page.mouse.move((vp?.width ?? 1920) - 3, (vp?.height ?? 1080) - 3);
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, `app-${name}.png`) });
  await messe(page, name, dialog);
}

/** Fenster über sein × schließen (nie Escape). */
async function schliessen(page: Page, dialog: string) {
  await page.locator(`${dialog} .dk .zu`).first().click({ timeout: 30_000 }).catch(() => undefined);
  await page.waitForTimeout(800);
}

async function warteTischGeladen(page: Page) {
  await page.getByTestId("tm-tisch").waitFor({ state: "visible", timeout: 120_000 });
  await page.waitForFunction(`!document.querySelector('[data-testid="tm-tisch"]')?.textContent?.includes("Vorschau lädt")`, undefined, { timeout: 120_000 }).catch(() => console.log("[tm] Vorschau lädt noch"));
  await page.getByTestId("tisch-leistung-tabelle").waitFor({ state: "visible", timeout: 60_000 }).catch(() => undefined);
  await page.waitForTimeout(2500);
}

async function main() {
  if (!process.env.OLY_APP_SQLITE_PATH) throw new Error("OLY_APP_SQLITE_PATH auf eine KOPIE setzen");
  await fs.mkdir(OUT, { recursive: true });
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const save = createPersistenceService().getActiveSave();
  if (!save) throw new Error("Kein aktiver Spielstand.");
  const name = (id: string) => save.gameState.players.find((p) => p.id === id)?.name ?? id;
  const will = (n: string) => NUR.length === 0 || NUR.includes(n);
  const paare: Array<[string, string]> = [["mit", MIT], ["ohne", OHNE]];
  let browser: Browser | null = null;
  try {
    browser = await chromium.launch({ executablePath: process.env.OLY_CHROME || undefined, args: ["--disable-dev-shm-usage", "--disable-gpu"] });
    for (const g of GROESSEN) {
      const ctx = await browser.newContext({ viewport: { width: g.breite, height: g.hoehe }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      page.on("pageerror", (e) => console.log("[pageerror]", String(e).slice(0, 300)));
      const s = `${g.breite}`;
      try {
        if (will("verl-tm") || will("kauf")) {
          await geh(page, save.saveId, "marketV2");
          await page.getByTestId("tm-reiter-markt").waitFor({ state: "visible", timeout: 300_000 });
          if (will("kauf") && g.breite === 1920) {
            await page.getByTestId("tm-reiter-markt").click();
            await page.getByTestId("tm-zeile").first().waitFor({ state: "visible", timeout: 120_000 });
            await page.getByTestId("tm-zeile").first().click();
            const knopf = page.getByTestId("tm-verhandeln-oeffnen");
            if (await knopf.isEnabled({ timeout: 30_000 }).catch(() => false)) {
              await knopf.click();
              await warteTischGeladen(page);
              await shot(page, `kauf-${s}`, '[data-testid="tm-tisch"] .dlg');
              await schliessen(page, '[data-testid="tm-tisch"]');
            } else console.log("[tm] kauf: Knopf gesperrt");
          }
          if (will("verl-tm")) {
            for (const [art, id] of paare) {
              await page.getByTestId("tm-reiter-vertraege").click();
              await page.waitForTimeout(1500);
              const zeile = page.locator(`[data-testid="tm-kaderzeile"][data-player-id="${id}"]`).first();
              await zeile.getByTestId("tm-verlaengern").click({ timeout: 60_000 });
              await warteTischGeladen(page);
              await shot(page, `verl-tm-${art}-${s}`, '[data-testid="tm-tisch"] .dlg');
              await schliessen(page, '[data-testid="tm-tisch"]');
            }
          }
        }
        if (will("verk-team") || will("peek")) {
          await geh(page, save.saveId, "teams");
          await page.getByTestId("team-modern").waitFor({ state: "visible", timeout: 300_000 });
          await page.waitForTimeout(3000);
          if (will("verk-team")) {
            for (const [art, id] of paare) {
              await page.getByTestId("team-reiter-roster").click({ timeout: 60_000 });
              await page.waitForTimeout(1000);
              await page.locator(`[data-testid="team-karte-verkaufen"][aria-label="${name(id)} verkaufen"]`).first().click({ timeout: 60_000 });
              await page.getByTestId("tm-verkaufs-tisch").waitFor({ state: "visible", timeout: 120_000 });
              await page.waitForFunction(`!document.querySelector('[data-testid="tm-verkaufs-tisch"]')?.textContent?.includes("Vorschau lädt")`, undefined, { timeout: 120_000 }).catch(() => undefined);
              await page.waitForTimeout(2500);
              await shot(page, `verk-team-${art}-${s}`, '[data-testid="tm-verkaufs-tisch"] .dlg');
              await schliessen(page, '[data-testid="tm-verkaufs-tisch"]');
            }
          }
          if (will("peek")) {
            for (const [art, id] of paare) {
              await page.getByTestId("team-reiter-contracts").click({ timeout: 60_000 });
              await page.locator(`[data-testid="team-vertrag-zeile"][data-player-id="${id}"]`).first().click({ timeout: 60_000 });
              await page.getByTestId("spielerkurzprofil").waitFor({ state: "visible", timeout: 60_000 });
              await page.waitForTimeout(1500);
              await page.getByTestId("spielerkurzprofil").getByRole("button", { name: "Verkaufen", exact: true }).click({ timeout: 30_000 });
              // Der Wrapper (`.tmk-tisch-host`) hat Höhe 0, sichtbar ist das Fenster darin.
              const peek = page.locator('[data-testid="roster-sell-peek"] .dlg');
              if (await peek.waitFor({ state: "visible", timeout: 30_000 }).then(() => true, () => false)) {
                await page.waitForFunction(`!document.querySelector('[data-testid="roster-sell-peek-busy"]')`, undefined, { timeout: 120_000 }).catch(() => undefined);
                await page.waitForTimeout(2500);
                await shot(page, `peek-${art}-${s}`, '[data-testid="roster-sell-peek"] .dlg');
                await schliessen(page, '[data-testid="roster-sell-peek"]');
              } else {
                console.log(`[tm] peek-${art}-${s}: Verkaufs-Einschätzung erscheint nicht`);
                await page.screenshot({ path: path.join(OUT, `debug-peek-${art}-${s}.png`) });
              }
              // Kurzprofil über sein eigenes × schließen, nie Escape.
              await page.getByTestId("spielerkurzprofil").getByRole("button", { name: /Schließen|×/ }).first().click({ timeout: 10_000 }).catch(() => undefined);
              await page.waitForTimeout(500);
            }
          }
        }
      } catch (e) {
        console.log(`[tm] Fehler bei ${s}: ${String(e).slice(0, 400)}`);
        await page.screenshot({ path: path.join(OUT, `debug-${s}.png`) }).catch(() => undefined);
      }
      await ctx.close();
    }
  } finally {
    await browser?.close().catch(() => undefined);
  }
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
