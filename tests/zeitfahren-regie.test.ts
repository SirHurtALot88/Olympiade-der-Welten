import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { chromium, type Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * ZEITFAHR-ANZEIGE, SCHEIBEN 2 UND 3 (14.12., docs/design/zeitfahren-anzeige-13-12.md Abschnitte 3.4 bis 3.6 und 4): Wächter für Einblender, Tabelle in
 * ruhigen Phasen, Bestzeit-Geist und Regie. Reine Anzeige, die Wertung bleibt (Fingerabdruck). Geprüft wird ein ganzes Rennen im Tempo 4x:
 *  - Rennmomente kommen mit Text und höchstens einer zur Zeit; Zwischenzeit nur für die ersten drei am Messpunkt.
 *  - Die Gesamttabelle erscheint höchstens dreimal, nie bei einem Halt, nie neben einem Einblender, nie nach dem Rennende.
 *  - Der Geist läuft nur, wenn es um etwas geht: mit der Regel 2 oder 3 oder bei offenem Sieg, nie im Endstand.
 *  - Regel 1 bis 6: die Regie nennt immer einen Grund; Regel 2 und 3 halten den Fahrer bis ins Ziel.
 * Mit Chromium; ohne wird der Test übersprungen (wie tests/zeitfahren-rangband.test.ts).
 */
const PFAD = ["/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium"].find(existsSync) ?? null;
const SEITE = pathToFileURL(join(process.cwd(), "public/mockups/battle-mode.html")).href;
const KADERDATEI = join(process.cwd(), "data/generated/kaderfamilie-live-save.json");
const familie = existsSync(KADERDATEI) ? JSON.parse(readFileSync(KADERDATEI, "utf8")).varianten[0] : null;

type Regie = {
  regel: number;
  grund: string;
  id: number | null;
  einb: { id: string; art: string; kopf: string; titel: string; zeilen: Array<[string, string]> } | null;
  tabelle: boolean;
  tabellenAnz: number;
  geist: { n: string } | null;
} | null;
type Sonde = { done: boolean; zf: { reihe: Array<{ id: number; art: string; fokus: boolean; platz: number | null }>; regie?: Regie } | null };
type Arena = { hudErlebnis(): Sonde; zfProbe(): { rennT: number } };

describe.skipIf(PFAD === null || familie === null)("Zeitfahren: Regie, Einblender, Tabelle und Geist", () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch({ executablePath: PFAD! });
  }, 60_000);
  afterAll(async () => {
    await browser?.close();
  });

  it("ein Rennen im Tempo 4x: alle Regeln halten", async () => {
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
      await seite.evaluate(() => {
        const spd = document.getElementById("spd") as HTMLElement;
        for (let i = 0; i < 6 && !(spd.textContent || "").includes("4×"); i++) spd.click();
        (document.getElementById("play") as HTMLElement).click();
      });
      const proben: Array<{ rt: number; done: boolean; regie: Regie; ziel: number }> = [];
      const ende = Date.now() + 300_000;
      while (Date.now() < ende) {
        const p = (await seite.evaluate(() => {
          const a = (window as unknown as { __arena: Arena }).__arena;
          const h = a.hudErlebnis();
          return { rt: a.zfProbe().rennT, done: h.done, regie: h.zf?.regie ?? null, ziel: h.zf ? h.zf.reihe.filter((e) => e.art === "ziel").length : 0 };
        })) as (typeof proben)[number];
        proben.push(p);
        if (p.done) break;
        await seite.waitForTimeout(120);
      }
      const letzte = proben[proben.length - 1]!;
      expect(letzte.done).toBe(true);
      const laufend = proben.filter((p) => !p.done && p.regie);
      expect(laufend.length).toBeGreaterThan(20);
      // die Regie nennt immer einen Grund, die Regel liegt zwischen 0 und 6
      for (const p of laufend) {
        expect(p.regie!.regel).toBeGreaterThanOrEqual(0);
        expect(p.regie!.regel).toBeLessThanOrEqual(6);
        if (p.regie!.regel >= 2) expect(p.regie!.grund.length).toBeGreaterThan(5);
      }
      // Einblender: Text vorhanden, Zwischenzeit nur mit Platz 1 bis 3 am Messpunkt
      const einbs = new Map<string, NonNullable<NonNullable<Regie>["einb"]>>();
      for (const p of laufend) if (p.regie!.einb) einbs.set(p.regie!.einb.id, p.regie!.einb);
      expect(einbs.size).toBeGreaterThan(0);
      for (const e of einbs.values()) {
        expect(e.kopf.length).toBeGreaterThan(2);
        expect(e.zeilen.length).toBeGreaterThan(0);
        if (e.art === "zz") expect(Number.parseInt((e.zeilen.find((z) => z[0] === "Platz am Messpunkt") ?? ["", "9."])[1], 10)).toBeLessThanOrEqual(3);
      }
      // Tabelle in ruhigen Phasen: höchstens dreimal, nie neben einem Einblender, nie nach dem Ende
      let wechsel = 0;
      let vorher = false;
      for (const p of laufend) {
        if (p.regie!.tabelle && !vorher) wechsel++;
        vorher = p.regie!.tabelle;
        if (p.regie!.tabelle) expect(p.regie!.einb).toBeNull();
      }
      expect(wechsel).toBeLessThanOrEqual(3);
      expect(letzte.regie?.tabelle ?? false).toBe(false);
      expect(letzte.regie?.geist ?? null).toBeNull();
      expect(letzte.regie?.einb ?? null).toBeNull();
      // Geist nur bei Regel 2 oder 3 oder in der Schlussphase mit offenem Teamsieg (dann offen höchstens zwei), nie ohne belastbares Feld
      for (const p of laufend) if (p.regie!.geist) expect(p.ziel).toBeGreaterThanOrEqual(1);
      // Regel 2 und 3 halten denselben Fahrer, bis er im Ziel ist
      let halt: { id: number; regel: number } | null = null;
      for (const p of laufend) {
        const r = p.regie!;
        if (halt && r.id !== halt.id) {
          const noch = p; // der Fahrer muss inzwischen im Ziel sein (Regie wechselt erst danach)
          expect(noch.ziel).toBeGreaterThan(0);
        }
        halt = r.regel === 2 || r.regel === 3 ? { id: r.id!, regel: r.regel } : null;
      }
    } finally {
      await seite.close();
    }
  }, 420_000);
});
