import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { chromium, type Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ladeMotorSkripte, simuliereDuelle } from "@/lib/battle/arena-node-motor.mjs";

/**
 * ZEITFAHREN-RUNDFAHRT, GEZEIGT = GEBUCHT (22.12., docs/design/zeitfahren-echte-karte-22-12.md).
 * Die Buchung (Node-Motor, ohne Bild) rechnete auf einer festen Strecke von 126 m, die Arena auf der gemalten Karte (238 bis 276 m) und zeigte
 * andere Punkte, teils einen anderen Sieger. Mit `zeitfahrenKarte: "echt"` rechnen beide auf derselben Karte. Mit Chromium; ohne wird uebersprungen.
 */
const PFAD = ["/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium"].find(existsSync) ?? null;
const SEITE = pathToFileURL(join(process.cwd(), "public/mockups/battle-mode.html")).href;
const KADERDATEI = join(process.cwd(), "data/generated/kaderfamilie-live-save.json");
const familie = existsSync(KADERDATEI) ? JSON.parse(readFileSync(KADERDATEI, "utf8")).varianten[0] : null;

const format = (modus: "team" | "solo", gebiete: [string, string, string], typen: [string, string, string] = ["dirt", "bergig", "klassisch"]) => ({
  einMass: "neu",
  zeitfahrenStrecke: "dicht",
  bahnKontakt: "neu",
  schiri: "neu",
  zeitfahrenEtappenProfil: "neu",
  zeitfahrenEtappenLaenge: "neu",
  zeitfahrenKontaktNaehe: "neu",
  zeitfahrenKarte: "echt",
  streckenAbschnitte: "abschnitte",
  zeitfahrenRundfahrt: [
    { art: "feld", typ: typen[0], gebiet: gebiete[0], modus },
    { art: "feld", typ: typen[1], gebiet: gebiete[1], modus },
    { art: "zeitfahren", typ: typen[2], gebiet: gebiete[2], modus },
  ],
});

type Arena = { setDisc(x: string): void; schnellDurch(): Promise<{ done: boolean }>; zeitfahrenRundfahrtWeiter(): boolean; hudErlebnis(): { done: boolean; seiten: [number, number] | null } };

describe.skipIf(PFAD === null || familie === null)("Zeitfahren-Rundfahrt: die Arena zeigt die gebuchten Punkte", () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch({ executablePath: PFAD! });
  }, 60_000);
  afterAll(async () => {
    await browser?.close();
  });

  it.each([
    { modus: "team" as const, saat: 4711, gebiete: ["frostpass", "hoellenschlund", "wuestenpfad"] as [string, string, string], zuschauen: false },
    { modus: "solo" as const, saat: 7, gebiete: ["moorwald", "wuestenpfad", "frostpass"] as [string, string, string], zuschauen: false },
    // Wirklich zuschauen (Bild laeuft mit): nur so fiel auf, dass die Anzeige in einer spaeteren Etappe abstuerzen und stehenbleiben konnte.
    { modus: "team" as const, saat: 4711, gebiete: ["moorwald", "hoellenschlund", "frostpass"] as [string, string, string], zuschauen: true },
  ])("$modus, Saat $saat, zuschauen $zuschauen", async ({ modus, saat, gebiete, zuschauen }) => {
    const fmt = format(modus, gebiete, zuschauen ? ["kopfstein", "bergig", "flach"] : undefined);
    const kulisse = { "time-trial": "etappe-vulkan" };
    const [gebucht] = (await simuliereDuelle(ladeMotorSkripte(join(process.cwd(), "public", "mockups")), {
      chassis: "bahn",
      disziplin: "time-trial",
      mutatoren: [],
      fixtures: [{ heim: familie.heim, gast: familie.gast, aufstellung: {}, seed: saat, kulisseByDisciplineId: kulisse, formatByDisciplineId: fmt }],
    } as never)) as unknown as Array<{ seiten: [number, number] }>;

    const seite = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const fehler: string[] = [];
    seite.on("pageerror", (e) => fehler.push(e.message));
    try {
      await seite.addInitScript(
        ({ kader, saat, fmt, kulisse }) => {
          (window as unknown as { AudioContext?: unknown }).AudioContext = undefined;
          (window as unknown as { __olyArenaKader?: unknown }).__olyArenaKader = {
            heim: kader.heim,
            gast: kader.gast,
            aufstellung: {},
            mutatoren: [],
            meta: { heimTeamId: "H-H", gastTeamId: "G-G", spieltag: 4 },
            seedByDisciplineId: { "time-trial": saat },
            kulisseByDisciplineId: kulisse,
            formatByDisciplineId: fmt,
            nurZuschauen: true,
          };
        },
        { kader: familie, saat, fmt, kulisse },
      );
      await seite.goto(SEITE);
      await seite.waitForFunction(() => (window as unknown as { __arena?: unknown }).__arena, null, { timeout: 60_000 });
      await seite.evaluate(() => {
        (document.getElementById("t2") as HTMLElement).click();
        (window as unknown as { __arena: Arena }).__arena.setDisc("time-trial");
      });
      await seite.waitForTimeout(200);
      await seite.evaluate((live) => {
        const spd = document.getElementById("spd") as HTMLElement;
        for (let i = 0; live && i < 8 && !(spd.textContent || "").includes("4×"); i++) spd.click();
        (document.getElementById("play") as HTMLElement).click();
      }, zuschauen);
      if (zuschauen) {
        const ende = Date.now() + 480_000;
        while (Date.now() < ende && fehler.length === 0) {
          await seite.waitForTimeout(1000);
          if (await seite.evaluate(() => (window as unknown as { __arena: Arena }).__arena.hudErlebnis().done)) break;
        }
      } else {
        for (let etappe = 0; etappe < 6; etappe += 1) {
          const stand = await seite.evaluate(() => (window as unknown as { __arena: Arena }).__arena.schnellDurch());
          if (stand.done) break;
          await seite.evaluate(() => (window as unknown as { __arena: Arena }).__arena.zeitfahrenRundfahrtWeiter());
        }
      }
      expect(fehler).toEqual([]);
      const gezeigt = await seite.evaluate(() => (window as unknown as { __arena: Arena }).__arena.hudErlebnis());
      expect(gezeigt.done).toBe(true);
      expect(gezeigt.seiten).toEqual(gebucht!.seiten);
    } finally {
      await seite.close();
    }
  }, 600_000);
});
