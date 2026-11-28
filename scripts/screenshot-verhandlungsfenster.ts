// ===================================================================================
// VERHANDLUNGSFENSTER UEBERALL + LAUFZEIT-FORDERUNG (28.11.): Aufnahmen der echten App.
// Wegwerf-KOPIE eines Spielstands (SHOT_SQLITE, z. B. Kopie des Live-Abbilds), die laufende Saison bekommt den Stempel
// `laufzeitForderung: neu` (wie ein neues Spiel), Dev-Server mit Auto-Export AUS. Aufnahmen je 1920x1080 und 2560x1440:
//   mockup-verl        Mockup public/mockups/transfermarkt-modern-18-11.html, Demo „Verlängerung“
//   verl-spielerprofil Verlaengern von der Spielerseite (Einstieg ausserhalb des Transfermarkts)
//   verl-absage        derselbe Spieler, Laufzeit unter seiner Mindestlaufzeit verhandelt („will mindestens X Saisons oder geht“)
//   verl-teams         Verlaengern aus der Teams-/Kaderansicht
//   verl-transfermarkt Verlaengern im Transfermarkt, Reiter „Verträge“ (derselbe Tisch)
//   kauf               Kauf eines freien Spielers (Leistungsspalte im Scouting-Nebel)
//
// AUFRUF: SHOT_SQLITE=/tmp/abb/0e.sqlite SHOT_SAVE=<saveId> flock /tmp/oly-aufnahme.lock npx tsx scripts/screenshot-verhandlungsfenster.ts
// ===================================================================================
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { chromium, type Browser, type Page } from "@playwright/test";

import { bewerteLaufzeit } from "@/lib/contracts/laufzeit-forderung";
import { laufzeitFensterFuer } from "@/lib/contracts/laufzeit-forderung-spielstand";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const PORT = process.env.SCREENSHOT_PORT ?? "3219";
const BASE_URL = `http://localhost:${PORT}`;
const OUTPUT_DIR = path.join(process.cwd(), "docs", "design", "verhandlungsfenster-28-11");
const SQLITE_PATH = process.env.SHOT_SQLITE ?? "";
const SAVE_ID = process.env.SHOT_SAVE ?? "";

function bereiteVor(): { teamId: string; playerId: string; name: string; mindest: number | null } {
  process.env.OLY_APP_SQLITE_PATH = SQLITE_PATH;
  const persistence = createPersistenceService();
  const save = persistence.getSaveById(SAVE_ID);
  if (!save) throw new Error(`Save ${SAVE_ID} fehlt`);
  let gs = save.gameState;
  const regeln = gs.seasonState.wirtschaftsRegeln;
  if (regeln && regeln.seasonId === gs.seasonState.seasonId && regeln.laufzeitForderung !== "neu") {
    gs = { ...gs, seasonState: { ...gs.seasonState, wirtschaftsRegeln: { ...regeln, laufzeitForderung: "neu" } } };
    persistence.saveSingleplayerState(SAVE_ID, gs);
  }
  const settings = gs.seasonState.teamControlSettings ?? [];
  const mensch = (Array.isArray(settings) ? settings : Object.values(settings)).find(
    (s: { controlMode?: string; teamId?: string }) => s.controlMode === "manual",
  ) as { teamId: string } | undefined;
  const teamId = mensch?.teamId ?? gs.teams[0]!.teamId;
  // Ein auslaufender Spieler (in der Saison verlaengerbar), dessen Fenster 1 Saison ablehnt — sonst irgendeiner.
  const kandidaten = gs.rosters.filter((r) => r.teamId === teamId && (r.contractLength ?? 0) === 1);
  let wahl: { playerId: string; mindest: number | null } | null = null;
  for (const r of kandidaten) {
    const p = gs.players.find((x) => x.id === r.playerId);
    const f = laufzeitFensterFuer(gs, p, { profil: getTeamStrategyProfile(gs, teamId), rosterEntry: r });
    if (f && bewerteLaufzeit(f, 1).abgelehnt) {
      wahl = { playerId: r.playerId, mindest: f.mindest };
      break;
    }
    wahl ??= { playerId: r.playerId, mindest: f?.mindest ?? null };
  }
  if (!wahl) throw new Error("kein auslaufender Spieler im Team");
  const name = gs.players.find((p) => p.id === wahl!.playerId)?.name ?? wahl.playerId;
  return { teamId, playerId: wahl.playerId, name, mindest: wahl.mindest };
}

function starteDevServer(): ChildProcess {
  const kind = spawn("npm", ["run", "dev"], {
    env: { ...process.env, OLY_APP_SQLITE_PATH: SQLITE_PATH, PORT, OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0" },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  kind.stderr?.on("data", (chunk) => process.stderr.write(`[dev] ${chunk}`));
  return kind;
}

async function warteAufServer(timeoutMs: number) {
  const ende = Date.now() + timeoutMs;
  while (Date.now() < ende) {
    try {
      const r = await fetch(`${BASE_URL}/foundation`, { cache: "no-store" });
      if (r.status < 500) return;
    } catch {
      /* noch nicht oben */
    }
    await delay(3000);
  }
  throw new Error("Dev-Server nicht erreichbar");
}

async function briefingSchliessen(page: Page) {
  const hintergrund = page.getByTestId("season-briefing-backdrop");
  await hintergrund.waitFor({ state: "visible", timeout: 10_000 }).catch(() => undefined);
  if (!(await hintergrund.isVisible().catch(() => false))) return;
  for (const name of [/^Erledigt$/, /^Später$/]) {
    const k = page.getByRole("button", { name });
    if (await k.isVisible().catch(() => false)) {
      await k.click();
      break;
    }
  }
  await hintergrund.waitFor({ state: "hidden", timeout: 30_000 }).catch(() => undefined);
}

async function masse(page: Page, name: string) {
  const m = await page.evaluate(() => {
    const dsp = [...document.querySelectorAll('[data-testid="tm-tisch"] .dg > div > .dsp')] as HTMLElement[];
    return {
      sh: document.documentElement.scrollHeight,
      ih: window.innerHeight,
      sw: document.documentElement.scrollWidth,
      iw: window.innerWidth,
      // Spalten, deren Inhalt hoeher ist als die Spalte (wuerde ohne eigenen Scroll abgeschnitten).
      spaltenUeberlauf: dsp.map((d) => d.scrollHeight - d.clientHeight),
      rohtext: document.body.innerText.includes("noch ohne Übersetzung"),
    };
  });
  console.log(`[shot-vf] ${name}: ${JSON.stringify(m)}`);
}

async function tisch(page: Page, name: string) {
  await page.getByTestId("tm-tisch").waitFor({ state: "visible", timeout: 90_000 }).catch(async (e) => {
    await page.screenshot({ path: path.join(OUTPUT_DIR, `debug-${name}.png`) });
    throw e;
  });
  await page.getByTestId("tisch-leistung-tabelle").waitFor({ state: "visible", timeout: 90_000 }).catch(() => undefined);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(OUTPUT_DIR, `${name}.png`) });
  await masse(page, name);
}

async function schliessen(page: Page) {
  await page.keyboard.press("Escape");
  await page.getByTestId("tm-tisch").waitFor({ state: "hidden", timeout: 30_000 }).catch(() => undefined);
}

async function main() {
  if (!SQLITE_PATH || !SAVE_ID) throw new Error("SHOT_SQLITE (Kopie!) und SHOT_SAVE setzen");
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const ziel = bereiteVor();
  console.log("[shot-vf]", JSON.stringify(ziel));
  const server = starteDevServer();
  let browser: Browser | null = null;
  try {
    await warteAufServer(900_000);
    browser = await chromium.launch({ args: ["--disable-dev-shm-usage", "--disable-gpu"], ...(process.env.SHOT_CHROME ? { executablePath: process.env.SHOT_CHROME } : {}) });
    for (const [b, h] of [[1920, 1080], [2560, 1440]] as Array<[number, number]>) {
      const ctx = await browser.newContext({ viewport: { width: b, height: h }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      page.on("pageerror", (e) => console.log("[pageerror]", String(e).slice(0, 200)));
      if (process.env.SHOT_DEBUG) page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && console.log("[console]", m.type(), m.text().slice(0, 300)));
      const geh = async (view: string, extra: Record<string, string> = {}) => {
        const url = new URL("/foundation", BASE_URL);
        url.searchParams.set("view", view);
        url.searchParams.set("saveId", SAVE_ID);
        url.searchParams.set("team", ziel.teamId);
        for (const [k, v] of Object.entries(extra)) url.searchParams.set(k, v);
        await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 240_000 });
        await briefingSchliessen(page);
      };

      // Mockup
      await page.goto(`${BASE_URL}/mockups/transfermarkt-modern-18-11.html`, { waitUntil: "load", timeout: 120_000 });
      await page.locator('[data-dm="verl"]').first().click().catch(() => undefined);
      await page.waitForTimeout(1200);
      await page.screenshot({ path: path.join(OUTPUT_DIR, `mockup-verl-${b}.png`) });

      // Spielerseite → Verlaengern
      await geh("playerProfile", { playerId: ziel.playerId, tab: "contract" });
      await page.getByTestId("spielerprofil-verlaengern").click({ timeout: 240_000 }).catch(async (e) => {
        await page.screenshot({ path: path.join(OUTPUT_DIR, `debug-profil-${b}.png`) });
        throw e;
      });
      await tisch(page, `verl-spielerprofil-${b}`);
      // Absage: unter der Mindestlaufzeit verhandeln
      await page.getByTestId("tisch-laufzeit-1").click();
      await page.waitForTimeout(3000);
      await page.getByTestId("tm-verhandeln").click();
      await page.waitForTimeout(1200);
      await page.screenshot({ path: path.join(OUTPUT_DIR, `verl-absage-${b}.png`) });
      await masse(page, `verl-absage-${b}`);
      await schliessen(page);

      // Teams-/Kaderansicht → Verlaengern
      await geh("teams");
      await page.getByRole("button", { name: "Liste & Verträge" }).first().click({ timeout: 120_000 }).catch(() => undefined);
      await page.waitForTimeout(1500);
      const knopf = page.getByRole("button", { name: `${ziel.name} verlängern` }).first();
      if (await knopf.isVisible({ timeout: 60_000 }).catch(() => false)) {
        console.log(`[shot-vf] teams: Knopf aktiv=${await knopf.isEnabled()}`);
        await knopf.click();
        await page.waitForTimeout(4000);
        // Ein Klick in der Kaderliste oeffnet zuerst das Kurzprofil (Drawer) — dessen „Verlängern“ ist ein weiterer Einstieg.
        const drawer = page.getByRole("button", { name: "Verlängern", exact: true }).last();
        if (await drawer.isVisible({ timeout: 10_000 }).catch(() => false)) {
          await page.waitForTimeout(800);
          await drawer.click();
        }
        await tisch(page, `verl-teams-${b}`).catch((e) => console.log(`[shot-vf] teams: ${String(e).slice(0, 120)}`));
        await schliessen(page);
      } else {
        console.log(`[shot-vf] teams: Knopf nicht sichtbar`);
      }

      // Transfermarkt, Reiter Verträge
      await geh("marketV2");
      await page.getByTestId("tm-reiter-vertraege").click({ timeout: 240_000 });
      await page.getByTestId("tm-verlaengern").first().click({ timeout: 120_000 });
      await tisch(page, `verl-transfermarkt-${b}`);
      await schliessen(page);

      // Kauf eines freien Spielers
      await page.getByTestId("tm-reiter-markt").click();
      await page.getByTestId("tm-zeile").first().click({ timeout: 900_000 });
      if ((await page.locator('[role="dialog"][aria-modal="true"]').count()) > 0) await page.keyboard.press("Escape");
      // Im laufenden Spieltag ist der Kauf zu (Transferfenster): dann gibt es keine Kauf-Aufnahme.
      const kaufKnopf = page.getByTestId("tm-verhandeln-oeffnen");
      if (await kaufKnopf.isEnabled({ timeout: 30_000 }).catch(() => false)) {
        await kaufKnopf.click();
        await tisch(page, `kauf-${b}`);
      } else {
        console.log(`[shot-vf] kauf-${b}: Transferfenster zu, keine Aufnahme`);
      }
      await ctx.close();
    }
  } finally {
    await browser?.close().catch(() => undefined);
    try {
      process.kill(-server.pid!, "SIGTERM");
    } catch {
      /* schon beendet */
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
