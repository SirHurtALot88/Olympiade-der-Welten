// ===================================================================================
// AUFNAHMEN: Verhandlungsfenster mit Bild UND Figur (29.11., docs/design/verhandlung-bild-sprite-29-11.md).
// Echte App (Dev-Server, Auto-Export AUS) auf einer KOPIE eines Spielstands. Je Ansicht ein Spieler MIT und einer OHNE Figur:
//   kauf-*        Transfermarkt · Markt → Verhandlungstisch Kauf (erst nach geladener Vorschau)
//   verl-tm-*     Transfermarkt · Verträge → Verhandlungstisch Verlängerung
//   verl-team-*   Team-Seite · Verträge → Verhandlungstisch Verlängerung
//   verk-team-*   Team-Seite · Kader-Karte „Verkaufen“ → Verkaufsfenster
//   verk-tm-*     Transfermarkt · Verkauf („Mein Kader“), Spieler gewählt
//   peek-*        Team-Seite · Kurzprofil „Verkaufen“ → Verkaufs-Einschätzung (FoundationRosterSellPeekDrawer)
//
// AUFRUF (Dev-Server laeuft schon auf SCREENSHOT_PORT, sonst ohne SHOT_REUSE):
//   SHOT_REUSE=1 SCREENSHOT_PORT=3241 OLY_APP_SQLITE_PATH=<kopie>.sqlite flock /tmp/oly-aufnahme.lock \
//     npx tsx scripts/screenshot-verhandlung-bild-sprite-29-11.ts --mit <playerId> --ohne <playerId> [--kauf-mit <id> --kauf-ohne <id>]
// Optionen: --save <saveId> (Standard: aktiver Spielstand), --team D-P, --nur kauf,verk-team,…, --groessen 1920x1080,…, --out <ordner>
// Ohne --groessen: alle Ansichten 1920x1080 + 1710x1112, Kauf und Verkaufsfenster zusaetzlich 2560x1440.
// ===================================================================================
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { chromium, type Browser, type Page } from "@playwright/test";

import { getFigurSpriteForPlayer } from "@/lib/data/figurenSprites";

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

const PORT = process.env.SCREENSHOT_PORT ?? "3241";
const BASE_URL = `http://localhost:${PORT}`;
const TEAM = arg("team", "D-P");
const OUT = path.resolve(arg("out", path.join(process.cwd(), "docs", "design", "verhandlung-bild-sprite-29-11")));
const NUR = arg("nur", "").split(",").filter(Boolean);
const MIT = arg("mit", "");
const OHNE = arg("ohne", "");
const KAUF_MIT = arg("kauf-mit", "");
const KAUF_OHNE = arg("kauf-ohne", "");
const GROESSEN_ARG = arg("groessen", "");
const SAVE_ID = arg("save", "");

type Groesse = { breite: number; hoehe: number };
const parse = (s: string): Groesse[] =>
  s.split(",").filter(Boolean).map((g) => {
    const [b, h] = g.split("x").map(Number);
    return { breite: b!, hoehe: h! };
  });
const GROESSEN = parse(GROESSEN_ARG || "1920x1080,1710x1112,2560x1440");
const MIT_2560 = new Set(["kauf", "verk-team"]);

function startServer(): ChildProcess {
  const child = spawn("npx", ["tsx", "server.ts"], {
    env: { ...process.env, PORT, OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0", NODE_OPTIONS: process.env.NODE_OPTIONS ?? "--max-old-space-size=6144" },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  child.stderr?.on("data", (chunk) => process.stderr.write(`[srv] ${chunk}`));
  return child;
}

async function waitForServer(timeoutMs: number) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${BASE_URL}/api/health`, { cache: "no-store" });
      if (response.status < 500) return;
    } catch {
      // noch nicht oben
    }
    await delay(2000);
  }
  throw new Error("Server wurde nicht rechtzeitig erreichbar.");
}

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
  await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 900_000 });
  await page.waitForLoadState("networkidle", { timeout: 300_000 }).catch(() => undefined);
  await page.waitForTimeout(4000);
  await schliesseBriefing(page);
}

/** Masse: Seitenscroll, Fensterhoehe gegen Bildschirm, Spalten mit Ueberlauf, Bild/Figur sichtbar. */
async function messe(page: Page, name: string, dialog: string) {
  const m = await page.evaluate(`(() => {
    const d = document.querySelector(${JSON.stringify(dialog)});
    const r = d ? d.getBoundingClientRect() : null;
    const spalten = d ? Array.from(d.querySelectorAll(".dsp, .roster-sell-peek-body, .fw")).map((e) => e.scrollHeight - e.clientHeight).filter((x) => x > 2) : [];
    const paar = d ? d.querySelector(".sbf, [class*='bild-und-figur'], .vk-bildkopf") : null;
    const bilder = d ? Array.from(d.querySelectorAll("img, canvas")).filter((e) => e.getBoundingClientRect().width > 8).length : 0;
    const keineFigur = d ? (d.textContent || "").includes("Keine Figur") : false;
    return {
      seitenscroll: document.documentElement.scrollHeight > window.innerHeight + 1 || document.documentElement.scrollWidth > window.innerWidth + 1,
      fenster: r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) } : null,
      ih: window.innerHeight,
      zuHoch: r ? r.bottom > window.innerHeight + 1 || r.top < -1 : null,
      spaltenUeberlauf: spalten,
      paar: Boolean(paar), bilder, keineFigur,
    };
  })()`);
  console.log(`[vbs] ${name} ${JSON.stringify(m)}`);
}

async function shot(page: Page, name: string, dialog: string) {
  // Maus in die rechte untere Ecke: links aufgeklappte Icon-Schiene (Hover) wuerde das Fenster verdecken.
  const vp = page.viewportSize();
  await page.mouse.move((vp?.width ?? 1920) - 3, (vp?.height ?? 1080) - 3);
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, `app-${name}.png`) });
  await messe(page, name, dialog);
}

async function warteTischGeladen(page: Page) {
  await page.getByTestId("tm-tisch").waitFor({ state: "visible", timeout: 120_000 });
  await page.waitForFunction(`!document.querySelector('[data-testid="tm-tisch"]')?.textContent?.includes("Vorschau lädt")`, undefined, { timeout: 180_000 }).catch(() => console.log("[vbs] Vorschau lädt noch"));
  await page.getByTestId("tisch-leistung-tabelle").waitFor({ state: "visible", timeout: 60_000 }).catch(() => undefined);
  await page.waitForTimeout(2500);
}

async function schliessen(page: Page) {
  await page.keyboard.press("Escape");
  await page.waitForTimeout(800);
}

async function main() {
  if (!process.env.OLY_APP_SQLITE_PATH) throw new Error("OLY_APP_SQLITE_PATH auf eine KOPIE setzen");
  await fs.mkdir(OUT, { recursive: true });
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const persistence = createPersistenceService();
  const save = SAVE_ID ? persistence.getSaveById(SAVE_ID) : persistence.getActiveSave();
  if (!save) throw new Error("Kein aktiver Spielstand.");
  const gs = save.gameState;
  const name = (id: string) => gs.players.find((p) => p.id === id)?.name ?? id;
  const server = process.env.SHOT_REUSE ? null : startServer();
  let browser: Browser | null = null;
  const will = (n: string) => NUR.length === 0 || NUR.includes(n);
  const paare: Array<[string, string]> = [["mit", MIT], ["ohne", OHNE]];
  try {
    await waitForServer(900_000);
    browser = await chromium.launch({ executablePath: process.env.OLY_CHROME || undefined, args: ["--disable-dev-shm-usage", "--disable-gpu"] });
    for (const g of GROESSEN) {
      const gross = g.breite >= 2560;
      const darf = (n: string) => will(n) && (!gross || GROESSEN_ARG !== "" || MIT_2560.has(n));
      const ctx = await browser.newContext({ viewport: { width: g.breite, height: g.hoehe }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      page.on("pageerror", (e) => console.log("[pageerror]", String(e).slice(0, 300)));
      const s = `${g.breite}`;
      try {
        // ---- Transfermarkt ----
        if (darf("kauf") || darf("verl-tm") || darf("verk-tm")) {
          await geh(page, save.saveId, "marketV2");
          await page.getByTestId("tm-reiter-markt").waitFor({ state: "visible", timeout: 900_000 });
          if (darf("kauf")) {
            await page.getByTestId("tm-reiter-markt").click();
            await page.getByTestId("tm-zeile").first().waitFor({ state: "visible", timeout: 300_000 });
            // Ohne feste Ids: der erste sichtbare Marktspieler mit bzw. ohne PixelLab-Figur.
            const sichtbar = await page.locator('[data-testid="tm-zeile"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-player-id") ?? ""));
            const kaufMit = KAUF_MIT || sichtbar.find((id) => getFigurSpriteForPlayer(id)) || "";
            const kaufOhne = KAUF_OHNE || sichtbar.find((id) => !getFigurSpriteForPlayer(id)) || "";
            for (const [art, id] of [["mit", kaufMit], ["ohne", kaufOhne]] as Array<[string, string]>) {
              if (!id) continue;
              console.log(`[vbs] kauf-${art}: ${name(id)} (${id})`);
              await page.getByTestId("tm-reiter-markt").click();
              const zeile = page.locator(`[data-testid="tm-zeile"][data-player-id="${id}"]`).first();
              if (!(await zeile.isVisible({ timeout: 60_000 }).catch(() => false))) {
                // Suche nach dem Namen, falls die Zeile nicht im sichtbaren Ausschnitt steht.
                const suche = page.locator('input[placeholder^="Name, Klasse"]').first();
                if (await suche.isVisible().catch(() => false)) {
                  await suche.fill(name(id));
                  await page.waitForTimeout(1500);
                }
              }
              await zeile.click({ timeout: 60_000 });
              if ((await page.locator('[role="dialog"][aria-modal="true"]').count()) > 0) await page.keyboard.press("Escape");
              const knopf = page.getByTestId("tm-verhandeln-oeffnen");
              if (await knopf.isEnabled({ timeout: 30_000 }).catch(() => false)) {
                await knopf.click();
                await warteTischGeladen(page);
                await shot(page, `kauf-${art}-${s}`, '[data-testid="tm-tisch"]');
                await schliessen(page);
              } else {
                console.log(`[vbs] kauf-${art}-${s}: Kauf-Knopf gesperrt`);
              }
              const suche = page.locator('input[placeholder^="Name, Klasse"]').first();
              if (await suche.isVisible().catch(() => false)) await suche.fill("");
            }
          }
          if (darf("verl-tm")) {
            for (const [art, id] of paare) {
              await page.getByTestId("tm-reiter-vertraege").click();
              await page.waitForTimeout(1500);
              const zeile = page.locator(`[data-testid="tm-kaderzeile"][data-player-id="${id}"]`).first();
              await zeile.getByTestId("tm-verlaengern").click({ timeout: 60_000 });
              await warteTischGeladen(page);
              await shot(page, `verl-tm-${art}-${s}`, '[data-testid="tm-tisch"]');
              await schliessen(page);
            }
          }
          if (darf("verk-tm")) {
            for (const [art, id] of paare) {
              await page.getByTestId("tm-reiter-verkauf").click();
              await page.waitForTimeout(1500);
              await page.locator(`[data-testid="tm-kaderzeile"][data-player-id="${id}"]`).first().click({ timeout: 60_000 });
              await page.getByTestId("tm-verkauf-bildkopf").waitFor({ state: "visible", timeout: 60_000 });
              await page.waitForTimeout(3500);
              await shot(page, `verk-tm-${art}-${s}`, '[data-testid="tm-verkauf"]');
            }
          }
        }
        // ---- Team-Seite ----
        if (darf("verl-team") || darf("verk-team") || darf("peek")) {
          await geh(page, save.saveId, "teams");
          await page.getByTestId("team-modern").waitFor({ state: "visible", timeout: 900_000 });
          await page.waitForTimeout(3000);
          if (darf("verk-team")) {
            for (const [art, id] of paare) {
              await page.getByTestId("team-reiter-roster").click({ timeout: 60_000 });
              await page.waitForTimeout(1000);
              await page.locator(`[data-testid="team-karte-verkaufen"][aria-label="${name(id)} verkaufen"]`).first().click({ timeout: 60_000 });
              await page.getByTestId("tm-verkaufs-tisch").waitFor({ state: "visible", timeout: 120_000 });
              await page.waitForFunction(`!document.querySelector('[data-testid="tm-verkaufs-tisch"]')?.textContent?.includes("Vorschau lädt")`, undefined, { timeout: 180_000 }).catch(() => undefined);
              await page.waitForTimeout(2500);
              await shot(page, `verk-team-${art}-${s}`, '[data-testid="tm-verkaufs-tisch"] .dlg');
              await schliessen(page);
              if (await page.getByTestId("tm-verkaufs-tisch").isVisible().catch(() => false)) {
                await page.getByRole("button", { name: /Schließen|Abbrechen/ }).first().click().catch(() => undefined);
              }
            }
          }
          if (darf("verl-team")) {
            for (const [art, id] of paare) {
              await page.getByTestId("team-reiter-contracts").click({ timeout: 60_000 });
              await page.getByTestId("team-vertraege").waitFor({ state: "visible", timeout: 60_000 });
              await page.locator(`[data-testid="team-vertrag-zeile"][data-player-id="${id}"]`).first().getByTestId("team-vertrag-verlaengern").click({ timeout: 60_000 });
              await warteTischGeladen(page);
              await shot(page, `verl-team-${art}-${s}`, '[data-testid="tm-tisch"]');
              await schliessen(page);
            }
          }
          if (darf("peek")) {
            for (const [art, id] of paare) {
              await page.getByTestId("team-reiter-contracts").click({ timeout: 60_000 });
              await page.locator(`[data-testid="team-vertrag-zeile"][data-player-id="${id}"]`).first().click({ timeout: 60_000 });
              await page.getByTestId("spielerkurzprofil").waitFor({ state: "visible", timeout: 60_000 });
              await page.waitForTimeout(1500);
              await page.getByTestId("spielerkurzprofil").getByRole("button", { name: "Verkaufen", exact: true }).click({ timeout: 30_000 });
              const peek = page.getByTestId("roster-sell-peek");
              if (await peek.waitFor({ state: "visible", timeout: 30_000 }).then(() => true, () => false)) {
                await page.waitForFunction(`!document.querySelector('[data-testid="roster-sell-peek-busy"]')`, undefined, { timeout: 120_000 }).catch(() => undefined);
                await page.waitForTimeout(2500); // Einfahr-Animation des Drawers
                await shot(page, `peek-${art}-${s}`, ".roster-sell-peek-panel");
                await schliessen(page);
              } else {
                console.log(`[vbs] peek-${art}-${s}: Verkaufs-Einschätzung erscheint nicht`);
                await page.screenshot({ path: path.join(OUT, `debug-peek-${art}-${s}.png`) });
                await schliessen(page);
              }
              await schliessen(page);
            }
          }
        }
      } catch (e) {
        console.log(`[vbs] Fehler bei ${s}: ${String(e).slice(0, 400)}`);
        await page.screenshot({ path: path.join(OUT, `debug-${s}.png`) }).catch(() => undefined);
      }
      await ctx.close();
    }
  } finally {
    await browser?.close().catch(() => undefined);
    if (server?.pid) {
      try {
        process.kill(-server.pid, "SIGTERM");
      } catch {
        /* schon beendet */
      }
    }
  }
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
