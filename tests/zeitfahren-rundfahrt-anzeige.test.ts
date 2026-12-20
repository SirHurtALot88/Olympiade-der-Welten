import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { chromium, type Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * ZEITFAHREN-RUNDFAHRT, ANZEIGE R2 (14.12., docs/design/zeitfahren-rundfahrt-14-12.md Abschnitt 2a und R2): Wächter für „Etappe x von 3“, Etappentafel und Gesamtzeit-Stand.
 * Reine Anzeige (Fingerabdruck der Wertung bleibt). Geprüft wird ein ganzes Live-Rennen (drei Etappen) im Tempo 8x in der Motor-Seite:
 *  - Vor der ersten Zeit ist die Rundfahrt „offen“ (keine hochgerechneten Plätze), danach nicht mehr.
 *  - Zwischen zwei Etappen steht eine Etappentafel, die das Rennen anhält (rennT läuft nicht), mit der gelaufenen Etappe, der Gesamtwertung und der nächsten Etappe.
 *  - „Weiter“ beendet die Tafel sofort; nach der dritten Etappe gibt es keine Tafel, sondern den Endstand mit Etappensiegern.
 *  - Die Zeiten im Rangband sind Gesamtzeiten: Gesamt = Summe der Etappen.
 * Mit Chromium; ohne wird der Test übersprungen (wie tests/zeitfahren-regie.test.ts).
 */
const PFAD = ["/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium"].find(existsSync) ?? null;
const SEITE = pathToFileURL(join(process.cwd(), "public/mockups/battle-mode.html")).href;
const KADERDATEI = join(process.cwd(), "data/generated/kaderfamilie-live-save.json");
const familie = existsSync(KADERDATEI) ? JSON.parse(readFileSync(KADERDATEI, "utf8")).varianten[0] : null;

type Etappe = { nr: number; art: string; typ: string; gebiet: string; stufe?: string; berge: number; huegel: number };
type Tafel = { rest: number; nr: number; von: number; letzte: boolean; etappe: Array<{ n: string; zeit: number }>; gesamt: Array<{ n: string; zeit: number; platz: number }>; naechste: Etappe | null };
type Rf = { etappe: number; von: number; offen: boolean; satz: Etappe[]; sieger: Array<{ n: string; zeit: number } | null>; tafel: Tafel | null };
type Eintrag = { n: string; seite: number; art: string; platz: number | null; zeit: number | null; etappen?: Array<number | null> };
type Stand = { done: boolean; zf: { reihe: Eintrag[]; rundfahrt?: Rf | null } | null };
type Arena = { hudErlebnis(): Stand; zfProbe(): { rennT: number }; zeitfahrenRundfahrt(s: unknown): unknown; zeitfahrenRundfahrtWeiter(): boolean };

const SATZ = [
  { art: "feld", typ: "kopfstein", gebiet: "moorwald" },
  { art: "zeitfahren", typ: "flach", gebiet: "frostpass" },
  { art: "feld", typ: "bergig", gebiet: "wuestenpfad" },
];

describe.skipIf(PFAD === null || familie === null)("Zeitfahren-Rundfahrt: Anzeige R2", () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch({ executablePath: PFAD! });
  }, 60_000);
  afterAll(async () => {
    await browser?.close();
  });

  it("drei Etappen live: offen, Tafel mit Halt, Gesamtzeit, Endstand", async () => {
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
      await seite.evaluate((satz) => {
        const a = (window as unknown as { __arena: Arena & { setDisc(x: string): void } }).__arena;
        a.zeitfahrenRundfahrt(satz);
        (document.getElementById("t2") as HTMLElement).click();
        a.setDisc("time-trial");
      }, SATZ);
      await seite.waitForTimeout(300);
      await seite.evaluate(() => {
        const spd = document.getElementById("spd") as HTMLElement;
        for (let i = 0; i < 8 && !(spd.textContent || "").includes("8×"); i++) spd.click();
        (document.getElementById("play") as HTMLElement).click();
      });
      const proben: Array<{ rt: number; done: boolean; rf: Rf | null; reihe: Eintrag[] }> = [];
      const ende = Date.now() + 420_000;
      while (Date.now() < ende) {
        const p = (await seite.evaluate(() => {
          const a = (window as unknown as { __arena: Arena }).__arena;
          const h = a.hudErlebnis();
          const rf = h.zf?.rundfahrt ?? null;
          // Die Tafel wegklicken, sobald sie eine Weile stand (der Test misst den Halt vorher), damit das Rennen in Testzeit fertig wird
          return { rt: a.zfProbe().rennT, done: h.done, rf, reihe: h.zf?.reihe ?? [] };
        })) as (typeof proben)[number];
        proben.push(p);
        if (p.rf?.tafel && p.rf.tafel.rest < 5.5 && proben.filter((q) => q.rf?.tafel?.nr === p.rf!.tafel!.nr).length > 4) await seite.evaluate(() => (window as unknown as { __arena: Arena }).__arena.zeitfahrenRundfahrtWeiter());
        if (p.done) break;
        await seite.waitForTimeout(100);
      }
      const letzte = proben[proben.length - 1]!;
      expect(letzte.done).toBe(true);
      const alle = proben.filter((p) => p.rf);
      expect(alle.length).toBeGreaterThan(20);
      // Etappe x von 3: die Nummer wächst von 1 bis 3, der Satz bleibt
      expect(alle[0]!.rf!.etappe).toBe(1);
      expect(letzte.rf!.etappe).toBe(3);
      expect(letzte.rf!.von).toBe(3);
      expect(letzte.rf!.satz.map((e) => e.typ)).toEqual(["kopfstein", "flach", "bergig"]);
      expect(letzte.rf!.satz[2]!.berge + letzte.rf!.satz[2]!.huegel).toBeGreaterThan(0);
      // „offen“: zu Beginn ohne Platz, später mit Plätzen
      expect(alle[0]!.rf!.offen).toBe(true);
      expect(alle[0]!.reihe.every((e) => e.platz == null)).toBe(true);
      expect(letzte.rf!.offen).toBe(false);
      // Tafeln: nach Etappe 1 und 2, nicht nach 3; sie halten das Rennen an
      const tafeln = new Map<number, typeof proben>();
      for (const p of proben) if (p.rf?.tafel) tafeln.set(p.rf.tafel.nr, [...(tafeln.get(p.rf.tafel.nr) ?? []), p]);
      expect([...tafeln.keys()].sort()).toEqual([1, 2]);
      for (const [nr, ps] of tafeln) {
        expect(ps.length).toBeGreaterThan(3);
        expect(new Set(ps.map((p) => p.rt)).size).toBe(1);
        const t = ps[0]!.rf!.tafel!;
        expect(t.von).toBe(3);
        expect(t.letzte).toBe(false);
        expect(t.etappe.length).toBe(12);
        expect(t.gesamt.length).toBe(12);
        expect(t.gesamt[0]!.platz).toBe(1);
        expect(t.gesamt[0]!.zeit).toBeLessThanOrEqual(t.gesamt[11]!.zeit);
        expect(t.naechste?.nr).toBe(nr + 1);
        expect(ps[0]!.rf!.etappe).toBe(nr + 1);
        expect(ps[0]!.rf!.satz[nr - 1]!.stufe).toBe("fertig");
      }
      // Endstand: Etappensieger je Etappe, Gesamtzeit = Summe der Etappenzeiten
      expect(letzte.rf!.tafel).toBeNull();
      expect(letzte.rf!.sieger).toHaveLength(3);
      expect(letzte.rf!.sieger.every((s) => s != null)).toBe(true);
      for (const e of letzte.reihe) {
        expect(e.etappen).toHaveLength(3);
        expect(e.etappen!.every((z) => z != null)).toBe(true);
        expect(e.zeit!).toBeCloseTo(e.etappen!.reduce((s: number, z) => s + (z ?? 0), 0), 1);
      }
    } finally {
      await seite.close();
    }
  }, 480_000);
});

describe("Gruppenleiste: Beziehungspaar (20.12.)", () => {
  const m = (n: string, pers?: string, bz?: Array<{ n: string; art: "freund" | "rivale"; wort: string }>) => ({ id: 1, n, seite: 0, fuehrt: false, aus: false, angriff: false, kraft: 90, pers, bz });
  it("zeigt höchstens ein Paar je Gruppe (stärkstes zuerst), jedes Paar nur einmal, ohne Beziehungen leer", async () => {
    const { zfGruppenPaar } = await import("../app/foundation/battle-arena/ArenaHudZeitfahren");
    const g = (ms: ReturnType<typeof m>[]) => ({ name: "Hauptfeld" as const, n: ms.length, ab: 0, abM: 0, mitglieder: ms });
    expect(zfGruppenPaar(g([m("A", "Duellant"), m("B", "Schleicher")]))).toBe("");
    expect(zfGruppenPaar(g([m("A", "Duellant", [{ n: "B", art: "freund", wort: "Bund" }]), m("B", "Schleicher", [{ n: "A", art: "freund", wort: "Bund" }])]))).toBe("A + B");
    expect(zfGruppenPaar(g([m("A", "x", [{ n: "B", art: "freund", wort: "Freund" }, { n: "C", art: "rivale", wort: "Erzfeind" }]), m("B"), m("C")]))).toBe("A × C");
  });
});
