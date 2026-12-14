import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { chromium, type Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * ZEITFAHR-ANZEIGE, SCHEIBE 1 (14.12., docs/design/zeitfahren-anzeige-13-12.md Abschnitt 5): Wächter für das Rangband.
 * Der Live-Platz wird in der ANZEIGE gerechnet (`zfAnzeigeStand`, arena-engine/64-06), nicht in bahnRangliste. Gezeigt = gebucht:
 *  - Mitten im Rennen: Plätze laufen lückenlos 1..k nach Zeit, Punkte fallen mit dem Platz, die Zahl je Team ist die Summe der Felder.
 *  - Am Ende (alle im Ziel): Reihenfolge und Punkte des Bands sind genau die von bahnRangliste (Stand oben = Summe je Farbe).
 * Mit Chromium; ohne wird der Test übersprungen (wie tests/arena-hud-erlebnis-motor.test.ts).
 */
const PFAD = ["/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium"].find(existsSync) ?? null;
const SEITE = pathToFileURL(join(process.cwd(), "public/mockups/battle-mode.html")).href;
const KADERDATEI = join(process.cwd(), "data/generated/kaderfamilie-live-save.json");
const familie = existsSync(KADERDATEI) ? JSON.parse(readFileSync(KADERDATEI, "utf8")).varianten[0] : null;

type Eintrag = { n: string; seite: number; art: string; platz: number | null; zeit: number | null; zumVorder: number | null; punkte: number; mp: Array<number | null> };
type Sonde = {
  done: boolean;
  seiten: [number, number] | null;
  zf: { reihe: Eintrag[]; seiten: [number, number]; alleFertig: boolean; mpBest: Array<{ zeit: number } | null> } | null;
  spieler: Array<{ n: string; seite: number; wert: number }>;
};
type Arena = { hudErlebnis(): Sonde; zfProbe(): { rennT: number; done: boolean }; zeitfahrenVizProbe(): { reihe: Array<{ n: string; seite: number; platz: number | null }> } };

describe.skipIf(PFAD === null || familie === null)("Zeitfahren: Rangband zeigt dieselbe Rechnung wie die Buchung", () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch({ executablePath: PFAD! });
  }, 60_000);
  afterAll(async () => {
    await browser?.close();
  });

  it("mitten im Rennen stimmig, am Ende gleich bahnRangliste", async () => {
    const seite = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    try {
      await seite.addInitScript(
        ({ kader }) => {
          (window as unknown as { AudioContext?: unknown }).AudioContext = undefined;
          (window as unknown as { __olyArenaKader?: unknown }).__olyArenaKader = { heim: kader.heim, gast: kader.gast, aufstellung: {}, mutatoren: [], seedByDisciplineId: { "time-trial": 4711 }, nurZuschauen: true };
        },
        { kader: familie },
      );
      await seite.goto(SEITE);
      await seite.waitForFunction(() => (window as unknown as { __arena?: unknown }).__arena, null, { timeout: 60_000 });
      await seite.evaluate(() => {
        (document.getElementById("t2") as HTMLElement).click();
        (window as unknown as { __arena: { setDisc(x: string): void } }).__arena.setDisc("time-trial");
      });
      await seite.waitForTimeout(300);
      const lies = () => seite.evaluate(() => (window as unknown as { __arena: Arena }).__arena.hudErlebnis()) as Promise<Sonde>;

      // vor dem Start: kein Stand, der wie ein Ergebnis aussieht
      const vor = await lies();
      expect(vor.zf).not.toBeNull();
      expect(vor.zf!.reihe.every((e) => e.punkte === 0)).toBe(true);

      // mitten im Rennen (Tempo 4x, bis die ersten im Ziel sind)
      await seite.evaluate(() => {
        const spd = document.getElementById("spd") as HTMLElement;
        for (let i = 0; i < 6 && !(spd.textContent || "").includes("4×"); i++) spd.click();
        (document.getElementById("play") as HTMLElement).click();
      });
      await seite.waitForFunction(
        () => {
          const a = (window as unknown as { __arena: Arena }).__arena;
          const z = a.hudErlebnis().zf;
          return !!z && z.reihe.filter((e) => e.art === "ziel").length >= 2 && z.reihe.some((e) => e.art === "faehrt");
        },
        null,
        { timeout: 240_000, polling: 100 },
      );
      const mitte = await lies();
      const z = mitte.zf!;
      expect(z.alleFertig).toBe(false);
      const mitZeit = z.reihe.filter((e) => e.zeit != null);
      expect(mitZeit.map((e) => e.platz)).toEqual(mitZeit.map((_, i) => i + 1));
      for (let i = 1; i < mitZeit.length; i++) {
        expect(mitZeit[i]!.zeit!).toBeGreaterThanOrEqual(mitZeit[i - 1]!.zeit!);
        expect(mitZeit[i]!.punkte).toBeLessThanOrEqual(mitZeit[i - 1]!.punkte + 1e-9);
        expect(mitZeit[i]!.zumVorder).toBeCloseTo(mitZeit[i]!.zeit! - mitZeit[i - 1]!.zeit!, 2);
      }
      // wer noch keine Zeit hat, hat keinen Platz; alle ohne Zeit teilen sich denselben Mittelwert
      const ohne = z.reihe.filter((e) => e.zeit == null);
      expect(ohne.every((e) => e.platz == null)).toBe(true);
      expect(new Set(ohne.map((e) => e.punkte)).size).toBeLessThanOrEqual(1);
      // der Stand oben ist die Summe der Felder je Farbe (im Ein-Mass-Modus)
      const summe = [0, 1].map((s) => Math.round(z.reihe.filter((e) => e.seite === s).reduce((a, e) => a + e.punkte, 0) * 10) / 10);
      expect(z.seiten).toEqual(summe);
      // Messpunkt-Bestzeit = kleinste Messzeit im Feld
      z.mpBest.forEach((b, k) => {
        const alle = z.reihe.map((e) => e.mp[k]).filter((v): v is number => v != null);
        if (alle.length) expect(b!.zeit).toBeCloseTo(Math.min(...alle), 2);
        else expect(b).toBeNull();
      });

      // Ende: Reihenfolge und Punkte = bahnRangliste (Spieler-wert), Platz = zeitfahrenVizProbe
      await seite.evaluate(() => (window as unknown as { __arena: { schnellDurch(): Promise<unknown> } }).__arena.schnellDurch());
      await seite.waitForFunction(() => (window as unknown as { __arena: Arena }).__arena.hudErlebnis().done, null, { timeout: 240_000 });
      const ende = await lies();
      const ze = ende.zf!;
      expect(ze.alleFertig).toBe(true);
      expect(ze.reihe.map((e) => e.platz)).toEqual(ze.reihe.map((_, i) => i + 1));
      const viz = (await seite.evaluate(() => (window as unknown as { __arena: Arena }).__arena.zeitfahrenVizProbe())) as { reihe: Array<{ n: string; seite: number; platz: number | null }> };
      for (const e of ze.reihe) {
        const sp = ende.spieler.find((s) => s.n === e.n && s.seite === e.seite)!;
        expect(e.punkte, `${e.n} Punkte`).toBeCloseTo(sp.wert, 2);
        expect(e.platz, `${e.n} Platz`).toBe(viz.reihe.find((v) => v.n === e.n && v.seite === e.seite)!.platz);
      }
      expect(ende.seiten).toEqual(ze.seiten.map((v) => v) as [number, number]);
    } finally {
      await seite.close();
    }
  }, 600_000);
});
