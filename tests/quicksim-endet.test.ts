import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { chromium, type Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * QUICK-SIM-WÄCHTER (19.12., Fehlerklasse 1 „Hänger“, docs/design/fehlerklassen-19-12.md Vorbeugung 1):
 * Der Schnelldurchlauf (`window.__arena.schnellDurch`) muss in begrenzter Zeit enden und bei einem mehrteiligen Spiel genau EIN Teilstück rechnen.
 * Zeitfahren-Rundfahrt: drei Aufrufe = drei Etappen; Etappe 1 und 2 geben `done:false` und die Nummer der nächsten Etappe zurück, erst der dritte Aufruf
 * liefert `done:true`. Keine Wanduhr-Wartezeit (Etappentafel, Laden) darf das Vorspulen aufbrauchen. Neue mehrteilige Disziplin: hier einen Eintrag ergänzen.
 * Mit Chromium; ohne wird der Test übersprungen (wie tests/zeitfahren-rangband.test.ts).
 */
const PFAD = ["/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium"].find(existsSync) ?? null;
const SEITE = pathToFileURL(join(process.cwd(), "public/mockups/battle-mode.html")).href;
const KADERDATEI = join(process.cwd(), "data/generated/kaderfamilie-live-save.json");
const familie = existsSync(KADERDATEI) ? JSON.parse(readFileSync(KADERDATEI, "utf8")).varianten[0] : null;

type Ergebnis = { disc: string; done: boolean; ticks: number; etappe?: number; abgebrochen?: boolean; grund?: string };
type Arena = {
  schnellDurch(): Promise<Ergebnis>;
  zeitfahrenRundfahrt(satz: unknown): unknown;
  zeitfahrenRundfahrtStand(): { etappe: number } | null;
  setDisc(d: string): void;
};

// ein Eintrag je Disziplin mit Teilstücken: Anzahl der Aufrufe bis zum Ende
const MEHRTEILIG = [
  {
    name: "time-trial (Rundfahrt, 3 Etappen)",
    disziplin: "time-trial",
    aufrufe: 3,
    satz: [
      { art: "zeitfahren", typ: "klassisch", gebiet: "hoellenschlund" },
      { art: "feld", typ: "kopfstein", gebiet: "frostpass" },
      { art: "feld", typ: "bergig", gebiet: "wuestenpfad" },
    ],
  },
] as const;

describe.skipIf(PFAD === null || familie === null)("Quick-Sim endet und rechnet genau ein Teilstück", () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch({ executablePath: PFAD! });
  }, 60_000);
  afterAll(async () => {
    await browser?.close();
  });

  for (const eintrag of MEHRTEILIG) {
    it(
      eintrag.name,
      async () => {
        const seite = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
        try {
          await seite.addInitScript(
            ({ kader, disz }) => {
              (window as unknown as { AudioContext?: unknown }).AudioContext = undefined;
              (window as unknown as { __olyArenaKader?: unknown }).__olyArenaKader = { heim: kader.heim, gast: kader.gast, aufstellung: {}, mutatoren: [], seedByDisciplineId: { [disz]: 4711 }, nurZuschauen: true };
            },
            { kader: familie, disz: eintrag.disziplin },
          );
          await seite.goto(SEITE);
          await seite.waitForFunction(() => (window as unknown as { __arena?: unknown }).__arena, null, { timeout: 60_000 });
          await seite.evaluate(
            ({ satz, disz }) => {
              const a = (window as unknown as { __arena: Arena }).__arena;
              a.zeitfahrenRundfahrt(satz);
              (document.getElementById("t2") as HTMLElement).click();
              a.setDisc(disz);
            },
            { satz: eintrag.satz, disz: eintrag.disziplin },
          );
          await seite.waitForTimeout(300);

          for (let i = 1; i <= eintrag.aufrufe; i++) {
            const t0 = Date.now();
            const erg = (await seite.evaluate(() => (window as unknown as { __arena: Arena }).__arena.schnellDurch())) as Ergebnis;
            const dauer = Date.now() - t0;
            expect(erg.abgebrochen, `Aufruf ${i} abgebrochen (${erg.grund})`).toBeFalsy();
            expect(dauer, `Aufruf ${i} Dauer`).toBeLessThan(60_000);
            if (i < eintrag.aufrufe) {
              expect(erg.done, `Aufruf ${i} darf noch nicht fertig sein`).toBe(false);
              expect(erg.etappe, `Aufruf ${i} nennt die nächste Etappe`).toBe(i + 1);
              const stand = await seite.evaluate(() => (window as unknown as { __arena: Arena }).__arena.zeitfahrenRundfahrtStand());
              expect(stand?.etappe).toBe(i + 1);
            } else {
              expect(erg.done, "letzter Aufruf beendet das Spiel").toBe(true);
            }
          }
        } finally {
          await seite.close();
        }
      },
      300_000,
    );
  }
});
