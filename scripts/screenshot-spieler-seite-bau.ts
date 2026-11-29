// ===================================================================================
// AUFNAHMEN: Spieler-Seite (29.11., docs/design/spieler-seite-bau-29-11.md). Echte App (Dev-Server, Auto-Export aus) auf einer KOPIE
// des Live-Abbilds, je Ansicht 1920x1080 und 2560x1440 (dazu die MacBook-Probe 1710x1112):
//
//   flock /tmp/oly-aufnahme.lock env OLY_APP_SQLITE_PATH=/tmp/abb/spieler.sqlite npx tsx scripts/screenshot-spieler-seite-bau.ts
//
// Optionen: --out <ordner>, --nur <name>[,<name>], --groessen 1920x1080,...   SHOT_REUSE=1 benutzt einen laufenden Server.
// Ansichten: ueber, leist, eig, geld, train, attr, streu, vergleich, nebel (Sortierung + Filter), kader (nur eigener Kader), mw-hover
// `--paare` setzt Mockup | App aus docs/design/spieler-teams-modern-24-11/ zusammen.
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
const OUT = path.resolve(arg("out", path.join(process.cwd(), "docs", "design", "spieler-seite-bau-29-11")));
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
  url.searchParams.set("view", "players");
  url.searchParams.set("saveId", saveId);
  await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 900_000 });
  await page.waitForLoadState("networkidle", { timeout: 300_000 }).catch(() => undefined);
  await page.getByTestId("spieler-modern").waitFor({ state: "visible", timeout: 600_000 });
  await page.waitForTimeout(7000);
  await schliesseBriefing(page);
}

async function messe(page: Page, name: string) {
  const m = await page.evaluate(() => {
    const wurzel = document.querySelector<HTMLElement>('[data-testid="spieler-modern"]');
    const r = wurzel?.getBoundingClientRect();
    const zeilen = Array.from(document.querySelectorAll<HTMLElement>(".spm-tr"));
    return {
      h: document.documentElement.scrollHeight,
      ch: window.innerHeight,
      w: document.documentElement.scrollWidth,
      cw: window.innerWidth,
      unten: r ? Math.round(r.bottom) : -1,
      zeilen: zeilen.length,
      abgeschnitten: zeilen.filter((e) => e.scrollWidth > e.clientWidth + 2).length,
    };
  });
  console.log(`[aufnahme] ${name} seitenscroll=${m.h > m.ch + 1 || m.w > m.cw + 1 ? "JA" : "nein"} (${m.w}x${m.h} in ${m.cw}x${m.ch}) seite-unten=${m.unten} zeilen=${m.zeilen} zeilen-ueberbreit=${m.abgeschnitten}`);
}

const SAETZE: Array<[string, string]> = [
  ["ueber", "Überblick"],
  ["leist", "Leistung"],
  ["eig", "Eignung"],
  ["geld", "Vertrag & Geld"],
  ["train", "Training & Entwicklung"],
  ["attr", "Attribute"],
];

async function aufnehmen() {
  await fs.mkdir(OUT, { recursive: true });
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const save = createPersistenceService().getActiveSave();
  if (!save) throw new Error("Kein aktiver Spielstand.");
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
      await oeffne(page, save.saveId);
      const shot = async (name: string) => {
        await page.mouse.move(g.breite / 2, g.hoehe - 4);
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(OUT, `app-${name}-${suffix}.png`) });
        await messe(page, `${name} ${suffix}`);
      };
      for (const [id, text] of SAETZE) {
        if (!will(id)) continue;
        await page.getByRole("button", { name: text, exact: true }).first().click();
        await page.waitForTimeout(900);
        await shot(id);
      }
      if (will("nebel")) {
        await page.getByRole("button", { name: "Überblick", exact: true }).first().click();
        await page.getByRole("button", { name: /^ab 60$/ }).first().click();
        await page.getByRole("button", { name: "TDM", exact: true }).first().click();
        await page.waitForTimeout(900);
        await shot("nebel");
        await page.getByRole("button", { name: "zurücksetzen" }).click();
      }
      if (will("mw-hover")) {
        await page.getByRole("button", { name: "Überblick", exact: true }).first().click();
        await page.locator(".spm-hv").first().hover();
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(OUT, `app-mw-hover-${suffix}.png`) });
      }
      if (will("kader")) {
        await page.getByTestId("spieler-umfang-kader").click();
        await page.waitForTimeout(900);
        await shot("kader");
      }
      if (will("vergleich")) {
        await page.getByTestId("spieler-umfang-alle").click();
        await page.waitForTimeout(600);
        const haken = page.locator(".spm-wahl");
        for (let i = 0; i < 3; i += 1) await haken.nth(i).click();
        await page.getByTestId("spieler-vergleichen").click();
        await page.getByTestId("spieler-vergleich").waitFor({ state: "visible", timeout: 30_000 });
        await page.waitForTimeout(600);
        await shot("vergleich");
        await page.getByRole("button", { name: /Schließen/ }).click();
      }
      if (will("streu")) {
        await page.getByTestId("spieler-streu-knopf").click();
        await page.getByTestId("spieler-streu").waitFor({ state: "visible", timeout: 30_000 });
        await page.waitForTimeout(800);
        await shot("streu");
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
  const browser = await chromium.launch({ executablePath: process.env.OLY_CHROME || undefined, args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  const sets: Array<{ name: string; mock: string; app: string }> = [
    { name: "ueber", mock: "01-spieler-liste", app: "app-ueber" },
    { name: "leist", mock: "02-spieler-leistung", app: "app-leist" },
    { name: "eig", mock: "03-spieler-eignung-hockey", app: "app-eig" },
    { name: "geld", mock: "04-spieler-vertrag-geld", app: "app-geld" },
    { name: "train", mock: "05-spieler-training-entwicklung", app: "app-train" },
    { name: "attr", mock: "06-spieler-attribute-nebel-aus", app: "app-attr" },
    { name: "vergleich", mock: "07-spieler-vergleich", app: "app-vergleich" },
    { name: "streu", mock: "08-spieler-streudiagramm", app: "app-streu" },
    { name: "nebel", mock: "09-spieler-nebel-sortierung-filter", app: "app-nebel" },
  ];
  for (const g of GROESSEN) {
    for (const s of sets) {
      const m = path.join(mock, `${s.mock}-${g.breite}.png`);
      const a = path.join(OUT, `${s.app}-${g.breite}.png`);
      const okM = await fs.stat(m).then(() => true, () => false);
      const okA = await fs.stat(a).then(() => true, () => false);
      if (!okM || !okA) continue;
      const mb = (await fs.readFile(m)).toString("base64");
      const ab = (await fs.readFile(a)).toString("base64");
      const page = await browser.newPage({ viewport: { width: g.breite, height: Math.round(g.hoehe * 2 + 80) } });
      await page.setContent(
        `<body style="margin:0;background:#111;color:#f4e6c4;font:700 22px sans-serif"><div style="padding:6px 12px">Mockup</div><img style="width:100%;display:block" src="data:image/png;base64,${mb}"><div style="padding:6px 12px">App</div><img style="width:100%;display:block" src="data:image/png;base64,${ab}"></body>`,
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
