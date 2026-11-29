// ===================================================================================
// AUFNAHMEN: Form-Bilanz (Taktik), Scouting, Einstellungen (29.11., docs/design/seiten-formbilanz-scouting-einstellungen-29-11.md).
// Echte App (Dev-Server, Auto-Export aus) auf einer KOPIE des Spielstands; je Ansicht 1920x1080, 2560x1440 und 1710x1112:
//
//   SHOT_REUSE=1 SCREENSHOT_PORT=3232 flock /tmp/oly-aufnahme.lock npx tsx scripts/screenshot-seiten-formbilanz-scouting-einstellungen-29-11.ts --nur formbilanz,scouting-uebersicht
//
// Optionen: --team <Teamcode> (Standard D-P), --out <ordner>, --nur <name>[,<name>], --groessen 1920x1080,...
// Ansichten: formbilanz, scouting-uebersicht, scouting-report, einst-spielstaende, einst-neu, einst-mitspieler, einst-regeln, einst-profil
// ===================================================================================
import fs from "node:fs/promises";
import path from "node:path";

import { chromium, type Page } from "@playwright/test";

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

const PORT = process.env.SCREENSHOT_PORT ?? "3232";
const BASE_URL = `http://localhost:${PORT}`;
const TEAM = arg("team", "D-P");
const OUT = path.resolve(arg("out", path.join(process.cwd(), "docs", "design", "seiten-formbilanz-scouting-einstellungen-29-11")));
const NUR = arg("nur", "").split(",").filter(Boolean);
const GROESSEN = arg("groessen", "1920x1080,2560x1440,1710x1112").split(",").map((g) => {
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

async function oeffne(page: Page, saveId: string, view: string, warte: string) {
  const url = new URL("/foundation", BASE_URL);
  url.searchParams.set("view", view);
  url.searchParams.set("saveId", saveId);
  url.searchParams.set("team", TEAM);
  await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 900_000 });
  await page.waitForLoadState("networkidle", { timeout: 300_000 }).catch(() => undefined);
  await page.getByTestId(warte).first().waitFor({ state: "visible", timeout: 600_000 });
  await page.waitForTimeout(5000);
  await schliesseBriefing(page);
}

async function messe(page: Page, name: string) {
  const m = (await page.evaluate(`(() => {
    const sicht = (e) => e.getBoundingClientRect().width > 0;
    const wurzel = document.querySelector(".fbz, .scm, .ein");
    const r = wurzel ? wurzel.getBoundingClientRect() : null;
    const ueberlauf = Array.from(document.querySelectorAll(".fbz *, .scm *, .ein *")).filter((e) => sicht(e) && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === "visible" && e.children.length === 0).length;
    return { h: document.documentElement.scrollHeight, ch: window.innerHeight, w: document.documentElement.scrollWidth, cw: window.innerWidth, ueberlauf, unten: r ? Math.round(r.bottom) : null };
  })()`)) as { h: number; ch: number; w: number; cw: number; ueberlauf: number; unten: number | null };
  console.log(`[aufnahme] ${name} seitenscroll=${m.h > m.ch + 1 || m.w > m.cw + 1 ? "JA" : "nein"} (${m.w}x${m.h} in ${m.cw}x${m.ch}) wurzel-unten=${m.unten} ueberlauf-blatt=${m.ueberlauf}`);
}

async function aufnehmen() {
  await fs.mkdir(OUT, { recursive: true });
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const save = createPersistenceService().getActiveSave();
  if (!save) throw new Error("Kein aktiver Spielstand.");
  const will = (name: string) => NUR.length === 0 || NUR.includes(name);
  const browser = await chromium.launch({ executablePath: process.env.OLY_CHROME || "/usr/bin/google-chrome", args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  try {
    for (const g of GROESSEN) {
      const ctx = await browser.newContext({ viewport: { width: g.breite, height: g.hoehe }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const fehler: string[] = [];
      page.on("pageerror", (e) => {
        fehler.push(String(e).slice(0, 300));
        console.log("[pageerror]", String(e).slice(0, 300));
      });
      const shot = async (name: string) => {
        await page.mouse.move(g.breite / 2, g.hoehe - 4);
        await page.waitForTimeout(600);
        await page.screenshot({ path: path.join(OUT, `app-${name}-${g.breite}.png`) });
        await messe(page, `${name} ${g.breite}`);
      };
      if (will("formbilanz")) {
        await oeffne(page, save.saveId, "lineup", "foundation-lineup");
        await page.getByRole("tab", { name: "Form-Bilanz" }).or(page.getByRole("button", { name: "Form-Bilanz" })).first().click();
        await page.getByTestId("form-bilanz").waitFor({ state: "visible", timeout: 120_000 });
        await page.waitForTimeout(1500);
        await shot("formbilanz");
      }
      if (will("scouting-uebersicht") || will("scouting-report")) {
        await oeffne(page, save.saveId, "scoutingCenterV2", "foundation-scouting-hub-v2");
        if (will("scouting-uebersicht")) await shot("scouting-uebersicht");
        if (will("scouting-report")) {
          await page.getByTestId("scouting-ansicht-reports").click();
          await page.waitForTimeout(2500);
          await shot("scouting-report");
        }
      }
      for (const [name, id] of [
        ["einst-spielstaende", "spielstaende"],
        ["einst-neu", "neu"],
        ["einst-mitspieler", "mitspieler"],
        ["einst-regeln", "regeln"],
        ["einst-profil", "profil"],
      ] as const) {
        if (!will(name)) continue;
        if (!(await page.getByTestId("foundation-team-settings").first().isVisible().catch(() => false))) await oeffne(page, save.saveId, "teamSettings", "foundation-team-settings");
        await page.getByTestId(`einstellungen-reiter-${id}`).click();
        await page.waitForTimeout(1800);
        await shot(name);
      }
      console.log(`[aufnahme] JS-Fehler ${g.breite}: ${fehler.length}`);
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}

aufnehmen().catch((e) => {
  console.error(e);
  process.exit(1);
});
