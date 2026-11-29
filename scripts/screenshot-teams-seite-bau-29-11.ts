// ===================================================================================
// AUFNAHMEN: Team-Seite, Reiter Verträge / Transfers / Profil und Liga-Übersicht (29.11., docs/design/teams-seite-bau-29-11.md).
// Echte App (Dev-Server, Auto-Export aus) auf einer KOPIE des Live-Abbilds; je Ansicht 1920x1080, 2560x1440 und 1710x1112:
//
//   flock /tmp/oly-aufnahme.lock env OLY_APP_SQLITE_PATH=<kopie>.sqlite npx tsx scripts/screenshot-teams-seite-bau-29-11.ts --team D-P
//
// Optionen: --tag <text> (haengt -text an den Dateinamen, z. B. nebel), --out <ordner> (Standard docs/design/teams-seite-bau-29-11), --nur <name>[,<name>], --groessen 1920x1080,...,
//           --fremd <teamId> (Standard: bestes KI-Team der Liga nach Kasse)
// Ansichten: vertraege, transfers, profil, liga, profil-solo, fremd-vertraege, fremd-transfers, fremd-profil, kader (Kopfzeile)
// Die Bildpaare Mockup | App setzt `--paare` aus docs/design/spieler-teams-modern-24-11/ (Mockup) und den App-Aufnahmen zusammen.
// SHOT_REUSE=1: ein bereits laufender Dev-Server (Port SCREENSHOT_PORT) wird benutzt.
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
const FREMD_ARG = arg("fremd", "auto");
const OUT = path.resolve(arg("out", path.join(process.cwd(), "docs", "design", "teams-seite-bau-29-11")));
const TAG = arg("tag", "");
const NUR = arg("nur", "").split(",").filter(Boolean);
const GROESSEN = arg("groessen", "1920x1080,2560x1440,1710x1112").split(",").map((g) => {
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

async function oeffneTeam(page: Page, saveId: string, team: string, view = "teams") {
  const url = new URL("/foundation", BASE_URL);
  url.searchParams.set("view", view);
  url.searchParams.set("saveId", saveId);
  url.searchParams.set("team", team);
  await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 900_000 });
  await page.waitForLoadState("networkidle", { timeout: 300_000 }).catch(() => undefined);
  await page.getByTestId(view === "teamProfile" ? "team-profil-seite" : "team-modern").waitFor({ state: "visible", timeout: 600_000 });
  await page.waitForTimeout(7000);
  await schliesseBriefing(page);
}

/** Fremdes Team ansehen: Picker „Aktives Team“ (Alle 32 Teams anzeigen), dann das Team waehlen. */
async function waehleFremdesTeam(page: Page, teamId: string) {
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
  // Als Zeichenkette ausgewertet: tsx fuegt sonst `__name` in die Funktion ein, die im Browser nicht existiert.
  const m = (await page.evaluate(`(() => {
    const sicht = (e) => e.getBoundingClientRect().width > 0;
    const ueberlauf = Array.from(document.querySelectorAll(".tsm-kopf, .tsl-z, .tsv-ak, .tsp-vt, .tsp-hk, .tsp-fk")).filter((e) => sicht(e) && (e.scrollWidth > e.clientWidth + 2) && getComputedStyle(e).overflow === "visible").length;
    const tafelScroll = Array.from(document.querySelectorAll(".tsp .bc-pan__koerper, .tsv-seite .bc-pan__koerper, .tsv-haupt .tsm-liste")).filter((e) => e.scrollHeight > e.clientHeight + 2).length;
    return { h: document.documentElement.scrollHeight, ch: window.innerHeight, w: document.documentElement.scrollWidth, cw: window.innerWidth, ueberlauf, tafelScroll };
  })()`)) as { h: number; ch: number; w: number; cw: number; ueberlauf: number; tafelScroll: number };
  console.log(`[aufnahme] ${name} seitenscroll=${m.h > m.ch + 1 || m.w > m.cw + 1 ? "JA" : "nein"} (${m.w}x${m.h} in ${m.cw}x${m.ch}) ueberlauf=${m.ueberlauf} tafeln-mit-eigenem-scroll=${m.tafelScroll}`);
}

async function aufnehmen() {
  await fs.mkdir(OUT, { recursive: true });
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const save = createPersistenceService().getActiveSave();
  if (!save) throw new Error("Kein aktiver Spielstand.");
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
      const suffix = `${g.breite}${TAG ? `-${TAG}` : ""}`;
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
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(OUT, `app-${name}-${suffix}.png`) });
        await messe(page, `${name} ${suffix}`);
      };
      const reiter = async (id: string, warte: string) => {
        await page.getByTestId(`team-reiter-${id}`).click();
        await page.getByTestId(warte).waitFor({ state: "visible", timeout: 120_000 });
        await page.waitForTimeout(1500);
      };
      if (will("kader")) await shot("kader");
      if (will("vertraege")) {
        await reiter("contracts", "team-vertraege");
        await shot("vertraege");
      }
      if (will("transfers")) {
        await reiter("transfer", "team-transfers");
        await shot("transfers");
      }
      if (will("profil")) {
        await reiter("profile", "team-profil");
        await shot("profil");
      }
      if (will("liga")) {
        await reiter("liga", "team-liga");
        await shot("liga");
      }
      if (will("profil-solo")) {
        await oeffneTeam(page, save.saveId, FREMD || TEAM, "teamProfile");
        await shot("profil-solo");
      }
      if (FREMD && (will("fremd-vertraege") || will("fremd-transfers") || will("fremd-profil"))) {
        await oeffneTeam(page, save.saveId, TEAM);
        await waehleFremdesTeam(page, FREMD);
        if (will("fremd-vertraege")) {
          await reiter("contracts", "team-vertraege");
          await shot("fremd-vertraege");
        }
        if (will("fremd-transfers")) {
          await reiter("transfer", "team-transfers");
          await shot("fremd-transfers");
        }
        if (will("fremd-profil")) {
          await reiter("profile", "team-profil");
          await shot("fremd-profil");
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
  const browser = await chromium.launch({ executablePath: process.env.OLY_CHROME || undefined, args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  const sets: Array<{ name: string; mock: string; app: string }> = [
    { name: "vertraege", mock: "14-teams-vertraege-eigen", app: "app-vertraege" },
    { name: "transfers", mock: "16-teams-transfers", app: "app-transfers" },
    { name: "profil", mock: "17-teams-profil-eigen", app: "app-profil" },
    { name: "liga", mock: "10-teams-liga-beide", app: "app-liga" },
    { name: "fremd-vertraege", mock: "15-teams-vertraege-fremd", app: "app-fremd-vertraege" },
    { name: "fremd-profil", mock: "18-teams-profil-fremd", app: "app-fremd-profil" },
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
