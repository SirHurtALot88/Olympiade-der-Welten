import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { chromium, type Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * MINI-DM: „Spiel zu Ende“ kommt erst nach der Rundenshow (29.12.). Die verdeckte Zwei-Seiten-Partie lief beim Anpfiff mit,
 * endete mitten in Runde 1 und legte den Endstand ueber die laufende Show. Die Seite laeuft auf einer gestellten Uhr.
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

const PFAD = chromiumPfad();
const SEITE = pathToFileURL(join(process.cwd(), "public/mockups/battle-mode.html")).href;

type Fenster = {
  __arena: { setDisc(d: string): void; spielEndeStand(): { done: boolean }; hudErlebnis(): { done: boolean } };
  __enden: Array<{ endstandSteht: boolean }>;
};

describe.skipIf(PFAD === null)("Mini-DM: Endstand erst nach allen Runden", () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch(PFAD ? { executablePath: PFAD } : {});
  }, 60_000);
  afterAll(async () => {
    await browser?.close();
  });

  it("meldet das Ende genau einmal und erst, wenn der Endstand der Show steht", async () => {
    const seite = await browser.newPage({ viewport: { width: 900, height: 600 } });
    try {
      await seite.clock.install();
      await seite.addInitScript(() => {
        (window as unknown as { AudioContext?: unknown }).AudioContext = undefined;
      });
      await seite.goto(SEITE);
      await seite.waitForFunction(() => (window as unknown as Fenster).__arena, null, { timeout: 60_000, polling: 100 });
      await seite.evaluate(() => {
        const w = window as unknown as Fenster;
        w.__enden = [];
        window.addEventListener("oly-arena:ende", () => {
          w.__enden.push({ endstandSteht: document.getElementById("mdffaEndstandKopf")?.hidden === false });
        });
        (document.getElementById("t2") as HTMLElement).click();
        w.__arena.setDisc("mini-dm");
        (document.getElementById("play") as HTMLElement).click();
      });
      const lies = () =>
        seite.evaluate(() => {
          const w = window as unknown as Fenster;
          return { enden: w.__enden, done: w.__arena.hudErlebnis().done, partieUhr: document.getElementById("clock")?.textContent };
        });
      // Die Show laeuft, die verdeckte Partie steht (ihre Uhr bleibt auf null) -- vorher lief sie mit und beendete das Spiel.
      await seite.clock.runFor(8_000);
      expect(await lies()).toEqual({ enden: [], done: false, partieUhr: "0:00" });
      // Erst das Ende der Show (hier ueber „Alles zeigen“, derselbe Endstand) meldet das Spielende, genau einmal.
      await seite.evaluate(() => (document.getElementById("mdffaAlles") as HTMLElement).click());
      await seite.clock.runFor(2_000);
      expect(await lies()).toMatchObject({ enden: [{ endstandSteht: true }], done: true });
    } finally {
      await seite.close();
    }
  }, 120_000);
});
