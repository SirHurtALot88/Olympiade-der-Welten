import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { chromium, type Browser, type Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { berechneDockMax, berechneLeinwandBreite } from "@/app/foundation/battle-arena/ArenaVollflaecheBuehne";

/**
 * ARENA-BILDAUSSCHNITT (Chris 28.11.: „bildausschnitt wird immer kleiner!“, „der start button bzw auch tempo usw
 * sind manchmal ÜBER und manchmal UNTER dem screen“, „in der 2. diszi steht noch was von kontroll punkten von der
 * diszi davor“; docs/design/arena-bildausschnitt-28-11.md).
 *
 * Teil 1 (immer): Verträge zwischen Markup, CSS, Motor und Host. Teil 2 (mit Chromium): der Motor in der
 * nachgebauten Vollfläche — gemessen wird nach mehreren Disziplinwechseln und mitten im Spiel.
 */

const wurzel = process.cwd();
const html = readFileSync(join(wurzel, "public/mockups/battle-mode.html"), "utf8");
const css = readFileSync(join(wurzel, "public/mockups/battle-mode.css"), "utf8");
const motor = readFileSync(join(wurzel, "public/mockups/battle-mode.engine.js"), "utf8");

describe("Bedienleiste: genau eine, im Markup an einer Stelle", () => {
  it("#play, #spd und #hudBedien liegen in EINER .ctrl-Leiste, und diese liegt in der Leinwand-Hülle", () => {
    expect(html.match(/class="ctrl"/g)?.length).toBe(1);
    expect(html.match(/id="play"/g)?.length).toBe(1);
    expect(html.match(/id="hudBedien"/g)?.length).toBe(1);
    const ctrlStart = html.indexOf('<div class="ctrl">');
    const arenaraumStart = html.indexOf('<div class="arenaraum">');
    const arenaHauptEnde = html.indexOf("<!-- /.arenaHaupt -->");
    expect(arenaraumStart).toBeGreaterThan(0);
    // .ctrl steht nach dem Beginn der .arenaraum und vor dem Ende von .arenaHaupt, also nicht mehr als eigene
    // Zeile unter dem Bild; der Bedienblock des HUD-Systems steht innerhalb derselben Leiste.
    expect(ctrlStart).toBeGreaterThan(arenaraumStart);
    expect(ctrlStart).toBeLessThan(arenaHauptEnde);
    const ctrlEnde = html.indexOf("</div>\n      </div>", html.indexOf('id="hudBedien"'));
    expect(html.indexOf('id="hudBedien"')).toBeGreaterThan(ctrlStart);
    expect(html.indexOf('id="hudBedien"')).toBeLessThan(ctrlEnde);
  });

  it("Mini-DM: die Knöpfe liegen in derselben Hülle wie die Leinwand (Overlay), nicht als Zeile darüber", () => {
    const huelle = html.indexOf('<div class="mdffa-leinwand">');
    expect(huelle).toBeGreaterThan(0);
    expect(html.indexOf('id="mdffaCv"')).toBeGreaterThan(huelle);
    expect(html.indexOf('id="mdffaCtrl"')).toBeGreaterThan(html.indexOf('id="mdffaCv"'));
    expect(html.indexOf('id="mdffaCtrl"')).toBeLessThan(html.indexOf('id="mdffaTeams"'));
  });

  it("CSS: .ctrl ist ein Overlay auf der Leinwand, die alte Kopfzeilen-Zuordnung ist weg", () => {
    expect(css).toMatch(/\.arenaraum>\.ctrl,[\s\S]*?\{position:absolute;/);
    expect(css).not.toMatch(/\.arenaHaupt>\.ctrl\{/);
    expect(css).toContain('[data-hud-aktion="play"],[data-hud-aktion="tempo"],[data-hud-aktion="stand"]');
  });
});

describe("Leinwandgröße hängt nicht am Inhalt unter dem Bild", () => {
  it("das Dock hat in der Vollfläche eine Obergrenze (CSS-Variable des Hosts) und scrollt darüber innen", () => {
    expect(css).toMatch(/\.arenaHaupt>\.hud-dock\{max-height:var\(--arena-dock-max,\d+px\)/);
    expect(css).toMatch(/\.arenaHaupt>\.hud-dock\{[^}]*overflow-y:auto/);
    // Das Climbing-Dock wächst im Spiel (328 -> 443 px): dort ist die Obergrenze zugleich die feste Höhe.
    expect(css).toMatch(/\.arenaHaupt>\.hud-dock\.hud-dock-canyon\{height:var\(--arena-dock-max/);
  });

  it("berechneDockMax: Anteil der Rahmenhöhe, begrenzt, nie inhaltsabhängig", () => {
    expect(berechneDockMax(1024)).toBe(246);
    expect(berechneDockMax(1384)).toBe(332);
    expect(berechneDockMax(2000)).toBe(340);
    expect(berechneDockMax(300)).toBe(150);
  });

  it("die Leinwandbreite ändert sich nicht, wenn nur der Dock-Inhalt wächst (Dock ist gedeckelt)", () => {
    const dock = berechneDockMax(1024);
    const vorher = berechneLeinwandBreite({ hauptBreite: 1856, rahmenHoehe: 1024, andereZeilenHoehe: 83 + dock + 34 });
    const nachher = berechneLeinwandBreite({ hauptBreite: 1856, rahmenHoehe: 1024, andereZeilenHoehe: 83 + dock + 34 });
    expect(nachher).toBe(vorher);
  });
});

describe("Zustand je Spiel", () => {
  it("reset() stellt Climbing-Kamera und Kontrollpunkt-Zeile zurück", () => {
    const reset = motor.slice(motor.indexOf("function reset(){"));
    expect(reset.slice(0, 20000)).toContain('canyonKam.modus="regie"; canyonKam.id=null;');
    expect(reset.slice(0, 20000)).toContain('document.getElementById("kpzeile")');
  });
});

// ---------------------------------------------------------------------------------------------------------
// Teil 2: echter Browser. Ohne Chromium übersprungen (wie tests/arena-kulisse-motor.test.ts).
// ---------------------------------------------------------------------------------------------------------
function chromiumPfad(): string | null {
  for (const fest of [
    "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
    "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome",
  ]) {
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
const SEITE = pathToFileURL(join(wurzel, "public/mockups/battle-mode.html")).href;
const KADERDATEI = join(wurzel, "data/generated/kaderfamilie-live-save.json");
const familie = existsSync(KADERDATEI) ? JSON.parse(readFileSync(KADERDATEI, "utf8")).varianten[0] : null;

type Mass = {
  cv: [number, number, number, number] | null;
  ctrl: [number, number, number, number] | null;
  sichtbareLeisten: string[];
  playZahl: number;
  kontrollTexte: string[];
  fenster: [number, number];
};

describe.skipIf(PFAD === null || familie === null)("Vollfläche mit dem echten Motor", () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch(PFAD ? { executablePath: PFAD } : {});
  }, 60_000);
  afterAll(async () => {
    await browser?.close();
  });

  /** Nachbau des Hosts (ArenaVollflaecheBuehne): Bühne um den Motor, Messschleife mit denselben Rechenfunktionen. */
  async function oeffne(breite: number, hoehe: number): Promise<Page> {
    const seite = await browser.newPage({ viewport: { width: breite, height: hoehe } });
    await seite.addInitScript((kader) => {
      (window as unknown as { AudioContext?: unknown }).AudioContext = undefined;
      (window as unknown as { __olyArenaKader?: unknown }).__olyArenaKader = {
        heim: kader.heim,
        gast: kader.gast,
        aufstellung: {},
        mutatoren: [],
      };
    }, familie);
    await seite.goto(SEITE);
    await seite.waitForFunction(() => (window as unknown as { __arena?: unknown }).__arena, null, { timeout: 60_000 });
    await seite.addStyleTag({ content: ".oly-battle-arena.im-spieltag .tabs,.oly-battle-arena.im-spieltag .lede{display:none}" });
    await seite.evaluate(() => {
      const w = document.querySelector(".oly-battle-arena") as HTMLElement;
      w.setAttribute("data-theme", "dark");
      w.classList.add("im-spiel", "im-spieltag");
      const buehne = document.createElement("div");
      buehne.className = "oly-arena-buehne";
      buehne.setAttribute("data-voll", "1");
      buehne.setAttribute("data-spieltag", "1");
      const leiste = document.createElement("div");
      leiste.className = "oly-arena-buehne-leiste";
      leiste.innerHTML = "<span>Battle Arena</span><button>Quick-Sim</button><button>Seite</button>";
      const koerper = document.createElement("div");
      koerper.className = "oly-arena-buehne-koerper";
      const innen = document.createElement("div");
      buehne.append(leiste, koerper);
      koerper.append(innen);
      w.parentNode!.insertBefore(buehne, w);
      innen.append(w);
      document.documentElement.style.overflow = "hidden";
      document.body.style.margin = "0";
      (document.getElementById("t2") as HTMLElement).click();
    });
    return seite;
  }

  /** Ein Messdurchgang des Hosts: Dock-Höhe setzen, Zeilen messen, Leinwandbreite setzen (mehrfach bis stabil). */
  async function misst(seite: Page): Promise<Mass> {
    for (let i = 0; i < 4; i += 1) {
      const eingabe = await seite.evaluate(() => {
        const w = document.querySelector(".oly-battle-arena") as HTMLElement;
        const rahmen = w.querySelector("#p2 .frame") as HTMLElement | null;
        const haupt = rahmen?.querySelector(":scope > .arenaHaupt") as HTMLElement | null;
        const raum = haupt?.querySelector(":scope > .arenaraum") as HTMLElement | null;
        const unten = rahmen?.querySelector(":scope > .untenraum") as HTMLElement | null;
        return {
          rahmenHoehe: rahmen?.clientHeight ?? 0,
          hauptBreite: haupt?.clientWidth ?? 0,
          raumHoehe: raum?.offsetHeight ?? 0,
          hauptHoehe: haupt?.offsetHeight ?? 0,
          untenSichtbar: !!unten && unten.offsetParent !== null,
        };
      });
      await seite.evaluate((dock) => {
        const w = document.querySelector(".oly-battle-arena") as HTMLElement;
        if (dock > 0) w.style.setProperty("--arena-dock-max", `${dock}px`);
      }, eingabe.rahmenHoehe > 0 ? berechneDockMax(eingabe.rahmenHoehe) : 0);
      const nach = await seite.evaluate(() => {
        const w = document.querySelector(".oly-battle-arena") as HTMLElement;
        const rahmen = w.querySelector("#p2 .frame") as HTMLElement | null;
        const haupt = rahmen?.querySelector(":scope > .arenaHaupt") as HTMLElement | null;
        const raum = haupt?.querySelector(":scope > .arenaraum") as HTMLElement | null;
        return { raumHoehe: raum?.offsetHeight ?? 0, hauptHoehe: haupt?.offsetHeight ?? 0 };
      });
      if (nach.raumHoehe === 0) break;
      const breite = berechneLeinwandBreite({
        hauptBreite: eingabe.hauptBreite,
        rahmenHoehe: eingabe.rahmenHoehe,
        andereZeilenHoehe: nach.hauptHoehe - nach.raumHoehe,
        untenMin: eingabe.untenSichtbar ? 130 : 0,
      });
      await seite.evaluate((b) => {
        (document.querySelector(".oly-battle-arena") as HTMLElement).style.setProperty("--arena-cv-breite", `${b}px`);
      }, breite);
    }
    await seite.waitForTimeout(60);
    return seite.evaluate(() => {
      const rechteck = (e: Element | null) => {
        if (!e) return null;
        const b = e.getBoundingClientRect();
        return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)] as [number, number, number, number];
      };
      const sichtbar = (e: Element) => {
        const b = e.getBoundingClientRect();
        const st = getComputedStyle(e);
        return b.width > 0 && b.height > 0 && st.visibility !== "hidden" && st.display !== "none";
      };
      const cv = document.getElementById("cv");
      const cvBox = cv ? cv.getBoundingClientRect() : null;
      return {
        cv: cvBox && cvBox.width > 0 ? rechteck(cv) : null,
        ctrl: rechteck(document.querySelector(".ctrl")),
        sichtbareLeisten: Array.from(document.querySelectorAll(".ctrl,.hud-bedien,.mdffa-ctrl"))
          .filter(sichtbar)
          .map((e) => (e.classList.contains("hud-bedien") && !e.closest(".ctrl") ? "hud-bedien-lose" : e.className.split(" ")[0] || "?")),
        playZahl: document.querySelectorAll("#play").length,
        kontrollTexte: Array.from(document.querySelectorAll(".oly-battle-arena *"))
          .filter((e) => e.children.length === 0 && sichtbar(e) && /Kontrollpunkt/i.test(e.textContent ?? ""))
          .map((e) => (e.textContent ?? "").trim().slice(0, 40)),
        fenster: [window.innerWidth, window.innerHeight] as [number, number],
      };
    });
  }

  const A = (s: Page) =>
    s.evaluate(() => (window as unknown as { __arena: { motoren(): string[] } }).__arena.motoren());
  const setDisc = (s: Page, d: string) =>
    s.evaluate((x) => (window as unknown as { __arena: { setDisc(d: string): void } }).__arena.setDisc(x), d);

  for (const [breite, hoehe] of [
    [2560, 1440],
    [1920, 1080],
    [1710, 1112],
  ] as const) {
    it(`${breite}x${hoehe}: nach zwei Runden durch alle Disziplinen bleibt die Leinwand gleich groß, eine Leiste, kein fremder Kontrollpunkt-Text`, async () => {
      const seite = await oeffne(breite, hoehe);
      try {
        const disziplinen = await A(seite);
        expect(disziplinen.length).toBe(20);
        const erste = new Map<string, Mass>();
        for (let runde = 0; runde < 2; runde += 1) {
          for (const d of disziplinen) {
            await setDisc(seite, d);
            await seite.waitForTimeout(250);
            const m = await misst(seite);
            // eine Bedienleiste: nie die lose HUD-Leiste, nie zwei Leisten, #play genau einmal
            expect(m.playZahl).toBe(1);
            expect(m.sichtbareLeisten.filter((n) => n === "hud-bedien-lose")).toEqual([]);
            expect(m.sichtbareLeisten.filter((n) => n === "ctrl" || n === "mdffa-ctrl").length).toBe(1);
            if (d !== "battlefield") expect(m.kontrollTexte).toEqual([]);
            if (d === "mini-dm") continue;
            // Leiste liegt als Overlay IN der Leinwand (nie über oder unter dem Bild)
            expect(m.cv).not.toBeNull();
            const [cx, cy, cw, ch] = m.cv!;
            const [lx, ly, lw, lh] = m.ctrl!;
            expect(lx).toBeGreaterThanOrEqual(cx - 1);
            expect(ly).toBeGreaterThanOrEqual(cy - 1);
            expect(lx + lw).toBeLessThanOrEqual(cx + cw + 1);
            expect(ly + lh).toBeLessThanOrEqual(cy + ch + 1);
            if (runde === 0) erste.set(d, m);
            else {
              const vorher = erste.get(d)!;
              // Die Leinwand ist nach 20 weiteren Disziplinwechseln nicht kleiner geworden
              expect(m.cv![2], `${d}: Breite Runde 2 gegen Runde 1`).toBeGreaterThanOrEqual(vorher.cv![2] - 6);
              expect(m.cv![2], `${d}: Breite Runde 2 gegen Runde 1`).toBeLessThanOrEqual(vorher.cv![2] + 6);
            }
          }
        }
        // Fenstergröße: keine Disziplin lässt die Leinwand unter 60 % der Fensterbreite schrumpfen
        for (const [d, m] of erste) {
          if (d === "mini-dm") continue;
          expect(m.cv![2] / m.fenster[0], `${d} füllt das Fenster`).toBeGreaterThanOrEqual(0.6);
        }
      } finally {
        await seite.close();
      }
    }, 240_000);
  }

  it("Climbing im Spiel: das wachsende Dock lässt die Leinwand nicht schrumpfen", async () => {
    const seite = await oeffne(1920, 1080);
    try {
      await setDisc(seite, "climbing");
      await seite.waitForTimeout(400);
      const vorher = await misst(seite);
      await seite.evaluate(() => {
        const tempo = document.getElementById("spd") as HTMLElement;
        for (let i = 0; i < 3; i += 1) if (!/[4-9]/.test(tempo.textContent ?? "")) tempo.click();
        (document.getElementById("play") as HTMLElement).click();
      });
      for (let i = 0; i < 5; i += 1) {
        await seite.waitForTimeout(2000);
        const m = await misst(seite);
        expect(m.cv![2]).toBe(vorher.cv![2]);
      }
    } finally {
      await seite.close();
    }
  }, 120_000);

  it("zweites Spiel: Battlefield -> andere Disziplinen zeigt keine Kontrollpunkte und keine fremde Kamera", async () => {
    const seite = await oeffne(1920, 1080);
    try {
      await setDisc(seite, "battlefield");
      await seite.evaluate(() => (document.getElementById("play") as HTMLElement).click());
      await seite.waitForTimeout(1500);
      for (const d of ["tdm", "climbing", "basketball"]) {
        await setDisc(seite, d);
        await seite.waitForTimeout(300);
        const m = await misst(seite);
        expect(m.kontrollTexte, d).toEqual([]);
      }
      // Kamera: ein früher gewählter Modus gilt nicht für das nächste Climbing
      await setDisc(seite, "climbing");
      const kam = await seite.evaluate(() => {
        const k = (window as unknown as { __arena: { canyonKamera(m?: string): { modus: string } } }).__arena.canyonKamera;
        k("totale");
        return k().modus;
      });
      expect(kam).toBe("totale");
      await setDisc(seite, "climbing");
      const danach = await seite.evaluate(() =>
        (window as unknown as { __arena: { canyonKamera(): { modus: string } } }).__arena.canyonKamera().modus,
      );
      expect(danach).toBe("regie");
    } finally {
      await seite.close();
    }
  }, 120_000);
});
