import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { chromium, type Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ppFuerArenaBoxscoreEintrag } from "@/lib/resolve/arena-pp-referenz";

/**
 * ARENA-HUD „SPIELERLEBNIS“ (28.11.): die Lesesonde des Motors (`window.__arena.hudErlebnis()`) liefert am Ende des
 * GEZEIGTEN Spiels genau den Rohwert, den die Buchung (`spieleFeldspiel`/`spieleBuehneDuell`/`spieleBahn` mit derselben
 * Saat) in den Boxscore schreibt -- also zeigt das HUD am Ende ueber dieselbe Kurve genau die gebuchten PP. Mit Chromium;
 * ohne wird der Teil uebersprungen (wie tests/arena-bildausschnitt.test.ts).
 */

function chromiumPfad(): string | null {
  for (const fest of ["/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"]) {
    if (existsSync(fest)) return fest;
  }
  for (const ort of [process.env.PLAYWRIGHT_BROWSERS_PATH, join(homedir(), ".cache", "ms-playwright")]) {
    if (!ort) continue;
    try {
      if (readdirSync(ort).some((eintrag) => eintrag.startsWith("chromium"))) return "";
    } catch {
      // weiter
    }
  }
  return null;
}

const wurzel = process.cwd();
const PFAD = chromiumPfad();
const SEITE = pathToFileURL(join(wurzel, "public/mockups/battle-mode.html")).href;
const KADERDATEI = join(wurzel, "data/generated/kaderfamilie-live-save.json");
const familie = existsSync(KADERDATEI) ? JSON.parse(readFileSync(KADERDATEI, "utf8")).varianten[0] : null;
const SAAT = 4711;

type Sonde = { done: boolean; disc: string; spieler: Array<{ n: string; seite: number; wert: number; torwart?: boolean; fortschritt: number }> };

describe.skipIf(PFAD === null || familie === null)("Lesesonde des HUD am Spielende = Boxscore der Buchung", () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch(PFAD ? { executablePath: PFAD } : {});
  }, 60_000);
  afterAll(async () => {
    await browser?.close();
  });

  for (const [disc, einstieg, n] of [
    ["hockey", "spieleFeldspiel", 5],
    ["tennis", "spieleBuehneDuell", 3],
    ["time-trial", "spieleBahn", 4],
  ] as const) {
    it(`${disc}: gezeigtes Spielende und gebuchter Lauf haben denselben Rohwert je Spieler (und damit dieselben PP)`, async () => {
      const seite = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
      try {
        await seite.addInitScript(
          ({ kader, d, saat }) => {
            (window as unknown as { AudioContext?: unknown }).AudioContext = undefined;
            (window as unknown as { __olyArenaKader?: unknown }).__olyArenaKader = {
              heim: kader.heim,
              gast: kader.gast,
              aufstellung: {},
              mutatoren: [],
              seedByDisciplineId: { [d]: saat },
              nurZuschauen: true,
            };
          },
          { kader: familie, d: disc, saat: SAAT },
        );
        await seite.goto(SEITE);
        await seite.waitForFunction(() => (window as unknown as { __arena?: unknown }).__arena, null, { timeout: 60_000 });
        await seite.evaluate((d) => {
          (document.getElementById("t2") as HTMLElement).click();
          (window as unknown as { __arena: { setDisc(x: string): void } }).__arena.setDisc(d);
        }, disc);
        await seite.waitForTimeout(300);
        const vorStart = (await seite.evaluate(() => (window as unknown as { __arena: { hudErlebnis(): Sonde } }).__arena.hudErlebnis())) as Sonde;
        expect(vorStart.disc).toBe(disc);
        expect(vorStart.done).toBe(false);
        await seite.evaluate(() => (document.getElementById("play") as HTMLElement).click());
        await seite.evaluate(() => (window as unknown as { __arena: { schnellDurch(): Promise<unknown> } }).__arena.schnellDurch());
        await seite.waitForFunction(() => (window as unknown as { __arena: { hudErlebnis(): Sonde } }).__arena.hudErlebnis().done, null, { timeout: 180_000 });
        const ende = (await seite.evaluate(() => (window as unknown as { __arena: { hudErlebnis(): Sonde } }).__arena.hudErlebnis())) as Sonde;
        const gebucht = (await seite.evaluate(
          ({ e, d, saat }) => (window as unknown as Record<string, Record<string, (d: string, s: number) => unknown>>).__arena[e]!(d, saat),
          { e: einstieg, d: disc, saat: SAAT },
        )) as { boxscore: Array<{ name: string; wert: number; torwart?: boolean; duelle?: number }> };
        expect(ende.spieler.length).toBeGreaterThan(0);
        expect(ende.spieler.every((s) => s.fortschritt === 1)).toBe(true);
        expect(ende.spieler.map((s) => s.n).sort()).toEqual(gebucht.boxscore.map((b) => b.name).sort());
        for (const s of ende.spieler) {
          const b = gebucht.boxscore.find((x) => x.name === s.n)!;
          expect(s.wert, `${disc} ${s.n}`).toBeCloseTo(b.wert, 9);
          const pp = (wert: number) => ppFuerArenaBoxscoreEintrag({ disciplineId: disc, wert, torwart: !!b.torwart, duelle: b.duelle, playerCount: n, ppSkala: "an" });
          expect(pp(s.wert)).toBe(pp(b.wert));
        }
      } finally {
        await seite.close();
      }
    }, 240_000);
  }
});
