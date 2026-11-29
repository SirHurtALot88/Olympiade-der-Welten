// ===================================================================================
// AUFNAHMEN: Spielplan-Seite (29.11., docs/design/spielplan-seite-bau-29-11.md). Echte App (Dev-Server, Auto-Export aus) auf einer KOPIE des
// Live-Abbilds; je Ansicht 1920x1080 und 2560x1440 (dazu die MacBook-Probe 1710x1112):
//
//   flock /tmp/oly-aufnahme.lock env OLY_APP_SQLITE_PATH=<kopie.sqlite> npx tsx scripts/screenshot-spielplan-bau.ts --team D-P --praefix app
//
// Optionen: --out <ordner> (Standard docs/design/spielplan-seite-bau-29-11), --nur <name>[,<name>] (Ansichten), --groessen 1920x1080,...,
//           --praefix <app|echt> (Dateiname), --fremd <Teamcode>
// Ansichten: saison, saison-st1, saison-duelle, saison-gruppen, saison-fremd, kalender, kalender-blick, disziplinen, disziplinen-achse, hover
// Die Bildpaare Mockup | App setzt `--paare` aus den Mockup-Aufnahmen docs/design/spieler-teams-modern-24-11/2x-* zusammen.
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

const PORT = process.env.SCREENSHOT_PORT ?? "3231";
const BASE_URL = `http://localhost:${PORT}`;
const TEAM = arg("team", "D-P");
const FREMD = arg("fremd", "Z-H");
const PRAEFIX = arg("praefix", "app");
const OUT = path.resolve(arg("out", path.join(process.cwd(), "docs", "design", "spielplan-seite-bau-29-11")));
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

async function oeffne(page: Page, saveId: string) {
  const url = new URL("/foundation", BASE_URL);
  url.searchParams.set("view", "diszis");
  url.searchParams.set("saveId", saveId);
  url.searchParams.set("team", TEAM);
  await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 900_000 });
  await page.waitForLoadState("networkidle", { timeout: 300_000 }).catch(() => undefined);
  await page.getByTestId("foundation-diszis").waitFor({ state: "visible", timeout: 600_000 });
  await page.waitForTimeout(6000);
  await schliesseBriefing(page);
}

async function messe(page: Page, name: string) {
  // Als Zeichenkette ausgewertet: tsx setzt in Funktions-Literalen den Helfer `__name`, den der Browser nicht kennt.
  const m = (await page.evaluate(`(() => {
    const wurzel = document.querySelector(".spl");
    const raus = Array.from(document.querySelectorAll(".spl-pan, .spl-stk, .spl-du, .spl-dk")).filter((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow === "visible").length;
    const abgeschnitten = Array.from(document.querySelectorAll(".spl .spl-du b, .spl .spl-pd .n, .spl .spl-nk h3, .spl .spl-wz .nn, .spl .spl-kal .tn .nn, .spl .dname")).filter((e) => e.scrollWidth > e.clientWidth + 2).length;
    const innen = Array.from(document.querySelectorAll(".spl-pan, .spl-pb, .spl-dliste, .spl-kal, .spl-tbl, .spl-wzl")).filter((e) => e.scrollHeight > e.clientHeight + 2 && getComputedStyle(e).overflowY !== "visible").length;
    return { h: document.documentElement.scrollHeight, ch: window.innerHeight, w: document.documentElement.scrollWidth, cw: window.innerWidth, wurzelScroll: wurzel ? wurzel.scrollHeight > wurzel.clientHeight + 2 : false, ueberlauf: raus, abgeschnitten, innen };
  })()`)) as { h: number; ch: number; w: number; cw: number; wurzelScroll: boolean; ueberlauf: number; abgeschnitten: number; innen: number };
  console.log(`[aufnahme] ${name} seitenscroll=${m.h > m.ch + 1 || m.w > m.cw + 1 ? "JA" : "nein"} (${m.w}x${m.h} in ${m.cw}x${m.ch}) wurzelScroll=${m.wurzelScroll} ueberlauf=${m.ueberlauf} abgeschnittenerText=${m.abgeschnitten} innenUeberlauf=${m.innen}`);
}

async function reiter(page: Page, name: RegExp) {
  await page.getByRole("tab", { name }).first().click();
  await page.waitForTimeout(900);
}

async function aufnehmen() {
  await fs.mkdir(OUT, { recursive: true });
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const save = createPersistenceService().getActiveSave();
  if (!save) throw new Error("Kein aktiver Spielstand.");
  const server = process.env.SHOT_REUSE ? null : startServer();
  let browser: Browser | null = null;
  const will = (name: string) => NUR.length === 0 || NUR.includes(name);
  try {
    await waitForServer(900_000);
    browser = await chromium.launch({ executablePath: process.env.OLY_CHROME || "/usr/bin/google-chrome", args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
    for (const g of GROESSEN) {
      const suffix = `${g.breite}`;
      const ctx = await browser.newContext({ viewport: { width: g.breite, height: g.hoehe }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const fehler: string[] = [];
      page.on("pageerror", (e) => {
        fehler.push(String(e).slice(0, 300));
        console.log("[pageerror]", String(e).slice(0, 300));
      });
      await oeffne(page, save.saveId);
      const shot = async (name: string) => {
        await page.mouse.move(g.breite / 2, g.hoehe - 4);
        await page.waitForTimeout(400);
        await page.screenshot({ path: path.join(OUT, `${PRAEFIX}-${name}-${suffix}.png`) });
        await messe(page, `${name} ${suffix}`);
      };
      if (will("saison")) await shot("saison");
      if (will("saison-st1")) {
        await page.getByTestId("spielplan-tag-1").click();
        await page.waitForTimeout(700);
        await shot("saison-st1");
      }
      if (will("saison-duelle")) {
        await page.getByTestId("spielplan-tag-2").click();
        await page.waitForTimeout(700);
        await shot("saison-duelle");
      }
      if (will("hover")) {
        await page.getByTestId("spielplan-tag-2").click();
        await page.waitForTimeout(500);
        const ziel = page.locator('[data-testid="spielplan-duell"] .mi strong').nth(2);
        if (await ziel.count()) {
          await ziel.hover();
          await page.waitForTimeout(500);
          await page.screenshot({ path: path.join(OUT, `${PRAEFIX}-hover-rohwert-${suffix}.png`) });
        }
      }
      if (will("saison-gruppen")) {
        await page.getByTestId("spielplan-tag-3").click();
        await page.waitForTimeout(700);
        await shot("saison-gruppen");
      }
      if (will("saison-fremd")) {
        await page.getByTestId("spielplan-tag-4").click();
        const wappen = page.locator('[data-testid="spielplan-filter"] .tw button');
        const titel = await wappen.evaluateAll((els, code) => els.map((e) => (e as HTMLElement).title), FREMD);
        const n = Math.max(1, Math.min(titel.length - 1, 2));
        await wappen.nth(n).click();
        await page.waitForTimeout(800);
        await shot("saison-fremd");
      }
      if (will("kalender")) {
        await reiter(page, /Kalender/);
        await shot("kalender");
      }
      if (will("kalender-blick")) {
        await reiter(page, /Kalender/);
        const dw = page.locator('[data-testid="spielplan-filter"] .dw button');
        await dw.nth(0).click();
        await page.waitForTimeout(700);
        await shot("kalender-blick");
        await dw.nth(0).click();
      }
      if (will("disziplinen") || will("disziplinen-achse")) {
        await reiter(page, /Disziplinen/);
        if (will("disziplinen")) await shot("disziplinen");
        if (will("disziplinen-achse")) {
          await page.getByTestId("spielplan-disz-sort-rang").click();
          await page.getByTestId("spielplan-achse-pow").click();
          await page.waitForTimeout(700);
          await shot("disziplinen-achse");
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
  const mock = path.join(process.cwd(), "docs", "design", "spieler-teams-modern-24-11");
  const browser = await chromium.launch({ executablePath: process.env.OLY_CHROME || "/usr/bin/google-chrome", args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
  const sets: Array<{ name: string; mock: string; app: string; groessen?: number[] }> = [
    { name: "saison", mock: "20-spielplan-spieltag-naechster", app: "app-saison" },
    { name: "duelle", mock: "21-spielplan-spieltag-gewertet-duelle", app: "app-saison-duelle", groessen: [1920] },
    { name: "gruppen", mock: "22-spielplan-spieltag-gewertet-gruppen", app: "app-saison-gruppen", groessen: [1920] },
    { name: "kalender", mock: "23-spielplan-kalender", app: "app-kalender" },
    { name: "kalender-blick", mock: "24-spielplan-kalender-blick-disziplin", app: "app-kalender-blick", groessen: [1920] },
    { name: "disziplinen", mock: "25-spielplan-disziplinen", app: "app-disziplinen" },
  ];
  for (const g of GROESSEN) {
    for (const s of sets) {
      if (s.groessen && !s.groessen.includes(g.breite)) continue;
      const m = path.join(mock, `${s.mock}-${g.breite}.png`);
      const a = path.join(OUT, `${s.app}-${g.breite}.png`);
      const okM = await fs.stat(m).then(() => true, () => false);
      const okA = await fs.stat(a).then(() => true, () => false);
      if (!okM || !okA) continue;
      const mb = (await fs.readFile(m)).toString("base64");
      const ab = (await fs.readFile(a)).toString("base64");
      const page = await browser.newPage({ viewport: { width: g.breite * 2 + 24, height: g.hoehe + 44 } });
      await page.setContent(
        `<body style="margin:0;background:#111;color:#f4e6c4;font:700 22px sans-serif"><div style="display:grid;grid-template-columns:1fr 1fr;gap:24px"><div><div style="padding:8px 12px">Mockup (24.11.)</div><img style="width:100%;display:block" src="data:image/png;base64,${mb}"></div><div><div style="padding:8px 12px">App (29.11.)</div><img style="width:100%;display:block" src="data:image/png;base64,${ab}"></div></div></body>`,
      );
      await page.screenshot({ path: path.join(OUT, `paar-${s.name}-${g.breite}.jpg`), type: "jpeg", quality: 80, fullPage: true });
      await page.close();
    }
  }
  await browser.close();
}

(process.argv.includes("--paare") ? paare() : aufnehmen()).catch((error) => {
  console.error(error);
  process.exit(1);
});
