// ===================================================================================
// AUFNAHMEN: Team-Seite (28.11., docs/design/team-seite-bau-28-11.md). Echte App (Dev-Server, Auto-Export aus) auf einer KOPIE des
// Live-Abbilds; je Ansicht 1920x1080 und 2560x1440 (dazu die MacBook-Probe 1710x1112):
//
//   gunzip -c ... > /tmp/abb/live.sqlite ; cp /tmp/abb/live.sqlite /tmp/abb/team.sqlite
//   flock /tmp/oly-aufnahme.lock env OLY_APP_SQLITE_PATH=/tmp/abb/team.sqlite npx tsx scripts/screenshot-team-seite-bau.ts --team D-P
//
// Optionen: --out <ordner> (Standard docs/design/team-seite-bau-28-11), --nur <name>[,<name>] (Ansichten), --groessen 1920x1080,...
// Ansichten: kader, kader-liste, depth, depth-fokus, verlaengern, verkaufen, fremd-kader, fremd-depth, kapitaen
// Die Bildpaare Mockup | App setzt `--paare` aus den Mockup-Aufnahmen docs/design/mockups-28-11/team-* zusammen.
// ===================================================================================
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { chromium, type Browser, type Page } from "@playwright/test";

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

const PORT = process.env.SCREENSHOT_PORT ?? "3221";
const BASE_URL = `http://localhost:${PORT}`;
const TEAM = arg("team", "D-P");
const FREMD_ARG = arg("fremd", "auto");
const OUT = path.resolve(arg("out", path.join(process.cwd(), "docs", "design", "team-seite-bau-28-11")));
const NUR = arg("nur", "").split(",").filter(Boolean);
const GROESSEN = arg("groessen", "1920x1080,2560x1440").split(",").map((g) => {
  const [b, h] = g.split("x").map(Number);
  return { breite: b!, hoehe: h! };
});

function startServer(): ChildProcess {
  const child = spawn("npx", ["tsx", "server.ts"], {
    env: { ...process.env, PORT, OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0", NODE_OPTIONS: process.env.NODE_OPTIONS ?? "--max-old-space-size=6144" },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  child.stdout?.on("data", (chunk) => process.stdout.write(`[srv] ${chunk}`));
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

async function oeffneTeam(page: Page, saveId: string, team: string) {
  const url = new URL("/foundation", BASE_URL);
  url.searchParams.set("view", "teams");
  url.searchParams.set("saveId", saveId);
  url.searchParams.set("team", team);
  await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 900_000 });
  await page.waitForLoadState("networkidle", { timeout: 300_000 }).catch(() => undefined);
  await page.getByTestId("team-modern").waitFor({ state: "visible", timeout: 600_000 });
  await page.waitForTimeout(7000);
  await schliesseBriefing(page);
}

/** Fremdes Team ansehen: Picker „Aktives Team“ (Alle 32 Teams anzeigen), dann das Team waehlen. */
async function waehleFremdesTeam(page: Page, teamId: string) {
  // Der Picker sitzt eingeklappt in der Schiene (nicht sichtbar): Wert setzen und das Change-Ereignis selbst ausloesen.
  const setze = (wert: string) =>
    page.evaluate((v) => {
      const sel = document.querySelector<HTMLSelectElement>('select[aria-label="Aktives Manager-Team"]');
      if (!sel) throw new Error("Picker fehlt");
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!;
      setter.call(sel, v);
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    }, wert);
  await setze("__all_teams__");
  await page.waitForTimeout(1500);
  await setze(teamId);
  await page.waitForTimeout(6000);
  await page.getByTestId("team-modern").waitFor({ state: "visible", timeout: 120_000 });
}

async function messe(page: Page, name: string) {
  const m = await page.evaluate(() => ({
    h: document.documentElement.scrollHeight,
    ch: window.innerHeight,
    w: document.documentElement.scrollWidth,
    cw: window.innerWidth,
    ueberlauf: Array.from(document.querySelectorAll<HTMLElement>(".tsm-hk, .tsm-dz, .tsm-pan")).filter((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow === "visible").length,
  }));
  console.log(`[aufnahme] ${name} seitenscroll=${m.h > m.ch + 1 || m.w > m.cw + 1 ? "JA" : "nein"} (${m.w}x${m.h} in ${m.cw}x${m.ch})`);
}

async function aufnehmen() {
  await fs.mkdir(OUT, { recursive: true });
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const save = createPersistenceService().getActiveSave();
  if (!save) throw new Error("Kein aktiver Spielstand.");
  // SHOT_REUSE=1: ein bereits laufender Dev-Server wird benutzt (spart den Neubau bei jedem Lauf, Speicher ist knapp).
  // Fremdes Team: „auto“ = das beste KI-Team der Liga des eigenen Teams (nach Kasse), sonst der angegebene Teamcode.
  const FREMD =
    FREMD_ARG === "auto"
      ? ([...save.gameState.teams].filter((t) => !t.humanControlled).sort((a, b) => (b.cash ?? 0) - (a.cash ?? 0))[0]?.teamId ?? "")
      : FREMD_ARG;
  const server = process.env.SHOT_REUSE ? null : startServer();
  let browser: Browser | null = null;
  const will = (name: string) => NUR.length === 0 || NUR.includes(name);
  try {
    await waitForServer(600_000);
    browser = await chromium.launch({ executablePath: process.env.OLY_CHROME || undefined, args: ["--disable-dev-shm-usage", "--disable-gpu"] });
    for (const g of GROESSEN) {
      const suffix = `${g.breite}`;
      const ctx = await browser.newContext({ viewport: { width: g.breite, height: g.hoehe }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const fehler: string[] = [];
      page.on("pageerror", (e) => {
        fehler.push(String(e).slice(0, 300));
        console.log("[pageerror]", String(e).slice(0, 300));
      });
      await oeffneTeam(page, save.saveId, TEAM);
      const shot = async (name: string) => {
        await page.mouse.move(g.breite / 2, g.hoehe - 4);
        await page.waitForTimeout(400);
        await page.screenshot({ path: path.join(OUT, `app-${name}-${suffix}.png`) });
        await messe(page, `${name} ${suffix}`);
      };
      if (will("kader")) await shot("kader");
      if (will("kapitaen")) {
        await page.getByTestId("team-kapitaen-knopf").click();
        await page.waitForTimeout(800);
        await shot("kapitaen");
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: "Abbrechen" }).click({ timeout: 3000 }).catch(() => undefined);
      }
      if (will("verlaengern")) {
        const knopf = page.locator('[data-testid="team-karte-verlaengern"]:not(.aus)').first();
        if (await knopf.count()) {
          await knopf.click();
          await page.waitForTimeout(3500);
          await shot("verlaengern");
          await page.keyboard.press("Escape");
          await page.waitForTimeout(600);
        } else {
          console.log("[aufnahme] verlaengern: kein aktiver Knopf (Phase oder Laufzeit)");
        }
      }
      if (will("verkaufen")) {
        const knopf = page.locator('[data-testid="team-karte-verkaufen"]:not(:disabled)').first();
        if (await knopf.count()) {
          await knopf.click();
          await page.waitForTimeout(3500);
          await shot("verkaufen");
          await page.keyboard.press("Escape");
          await page.waitForTimeout(600);
        } else {
          console.log("[aufnahme] verkaufen: kein aktiver Knopf (Phase)");
        }
      }
      if (will("kader-liste")) {
        await page.getByTestId("team-ansicht-liste").click();
        await page.waitForTimeout(800);
        await shot("kader-liste");
        await page.getByTestId("team-ansicht-karten").click();
      }
      if (will("depth") || will("depth-fokus")) {
        await page.getByTestId("team-reiter-depth").click();
        await page.getByTestId("team-depth").waitFor({ state: "visible", timeout: 60_000 });
        await page.waitForTimeout(1200);
        if (will("depth")) await shot("depth");
        if (will("depth-fokus")) {
          await page.locator('[data-testid="depth-zelle"]').first().click();
          await page.waitForTimeout(500);
          await shot("depth-fokus");
        }
      }
      if (FREMD && (will("fremd-kader") || will("fremd-depth"))) {
        await oeffneTeam(page, save.saveId, TEAM);
        await waehleFremdesTeam(page, FREMD);
        if (will("fremd-kader")) await shot("fremd-kader");
        if (will("fremd-depth")) {
          await page.getByTestId("team-reiter-depth").click();
          await page.getByTestId("team-depth").waitFor({ state: "visible", timeout: 60_000 });
          await page.waitForTimeout(1200);
          await shot("fremd-depth");
        }
      }
      console.log(`[aufnahme] JS-Fehler ${g.breite}: ${fehler.length}`);
      await ctx.close();
    }
  } finally {
    await browser?.close();
    if (server) {
      try {
        process.kill(-server.pid!, "SIGTERM");
      } catch {
        server.kill("SIGTERM");
      }
    }
  }
}

async function paare() {
  const mock = path.join(process.cwd(), "docs", "design", "mockups-28-11");
  const browser = await chromium.launch({ executablePath: process.env.OLY_CHROME || undefined, args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  const sets: Array<{ name: string; mock: string; app: string }> = [
    { name: "kader", mock: "team-01-kader-holo-karten", app: "app-kader" },
    { name: "depth", mock: "team-03-depth-chart", app: "app-depth" },
    { name: "depth-fokus", mock: "team-04-depth-chart-fokus-spieler", app: "app-depth-fokus" },
    { name: "verlaengern", mock: "team-06-fenster-verlaengern", app: "app-verlaengern" },
    { name: "verkaufen", mock: "team-05-fenster-verkaufen", app: "app-verkaufen" },
  ];
  for (const g of GROESSEN) {
    for (const s of sets) {
      const m = path.join(mock, `${s.mock}-${g.breite}.jpg`);
      const a = path.join(OUT, `${s.app}-${g.breite}.png`);
      const okM = await fs.stat(m).then(() => true, () => false);
      const okA = await fs.stat(a).then(() => true, () => false);
      if (!okM || !okA) continue;
      const mb = (await fs.readFile(m)).toString("base64");
      const ab = (await fs.readFile(a)).toString("base64");
      const page = await browser.newPage({ viewport: { width: g.breite, height: Math.round(g.hoehe * 2 + 40) } });
      await page.setContent(
        `<body style="margin:0;background:#111;color:#f4e6c4;font:700 22px sans-serif"><div style="padding:6px 12px">Mockup</div><img style="width:100%;display:block" src="data:image/jpeg;base64,${mb}"><div style="padding:6px 12px">App</div><img style="width:100%;display:block" src="data:image/png;base64,${ab}"></body>`,
      );
      await page.screenshot({ path: path.join(OUT, `paar-${s.name}-${g.breite}.png`), fullPage: true });
      await page.close();
    }
  }
  await browser.close();
}

(process.argv.includes("--paare") ? paare() : aufnehmen()).catch((error) => {
  console.error(error);
  process.exit(1);
});
