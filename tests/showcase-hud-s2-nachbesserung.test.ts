/**
 * SHOWCASE DOPPELBUEHNE, HUD-KOPFBAND (Nachbesserung S2, 18.12.): im Showcase mit der Doppelbuehne steht im Arena-HUD „Spielerlebnis“ das Etikett der Regel (nicht „1v1 Solo-Duelle“), die Erklaerung nur als Hover,
 * je Runde eine Kachel aus dem Motor-Lesestand (`stand.showcase`) und der echte Stand (Runden und Gunst) statt der Ergebnisskala E1. Ohne `showcase` im Lesestand (Regel „alt“) bleibt das Band wie zuvor.
 * Die Bildlage (Mindestabstand der Figuren, Schilder) prueft scripts/pruefe-showcase-doppel-s2.mjs im Browser.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { hudWertungsMass } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";

describe("HUD-Kopfband der Doppelbuehne", () => {
  it("Etikett im Spielvokabular, kurzer Satz im Band, lange Erklaerung nur als Hover, je Modus passend", () => {
    for (const modus of ["team", "solo"] as const) {
      const m = hudWertungsMass("showcase", modus, 6, false, null, "doppel");
      expect(m.marke).toBe("Doppelbühne · Publikum-Gunst");
      expect(m.art).toBe("summe");
      expect(m.folge).toBe("");
      expect(m.satz.length).toBeLessThan(80);
      expect(m.satz).not.toMatch(/Bester gegen|Solo-Duelle|1v1/);
      expect(m.erklaerung).toBeTruthy();
      expect(m.erklaerung).toContain("Publikum");
      expect(m.erklaerung).toContain("Ensemble");
    }
    expect(hudWertungsMass("showcase", "solo", 6, false, null, "doppel").erklaerung).toContain("gewonnenen Runden");
    expect(hudWertungsMass("showcase", "team", 6, false, null, "doppel").erklaerung).toContain("Gunst-Summe");
  });

  it("ohne Doppelbuehne (Regel alt) bleibt das Band der Talentshow wie zuvor", () => {
    const alt = hudWertungsMass("showcase", "solo", 6, false);
    expect(alt.marke).toBe("Solo-Duelle");
    expect(alt.zeichen).toBe("1v1");
    expect(alt.art).toBe("duell");
    expect(alt.erklaerung).toBeUndefined();
  });

  it("andere Disziplinen sind unberuehrt (Formatvariante doppel gibt es nur im Showcase)", () => {
    expect(hudWertungsMass("tennis", "solo", 4, false, null, "doppel").marke).toBe(hudWertungsMass("tennis", "solo", 4, false).marke);
  });

  it("das HUD zeigt Kacheln und Stand nur mit dem Lesestand des Motors und ersetzt dort die Ergebnisskala (Quelltext-Vertrag)", () => {
    const quelle = readFileSync(join(process.cwd(), "app/foundation/battle-arena/ArenaHudErlebnis.tsx"), "utf8");
    expect(quelle).toContain("else if (stand.showcase)");
    expect(quelle).toContain('stand.showcase ? "doppel" : null');
    expect(quelle).toContain("arena-hud-showcase-runden");
    expect(quelle).toContain("arena-hud-showcase-stand");
    // das Etikett traegt den Hover
    expect(quelle).toContain("data-hover={mass.erklaerung}");
    const motor = readFileSync(join(process.cwd(), "arena-engine/71-01-ui-hud-system.js"), "utf8");
    expect(motor).toContain("basis.showcase=sh");
    const iso = readFileSync(join(process.cwd(), "arena-engine/46-07-showcase-iso-buehne.js"), "utf8");
    // der Lesestand haengt an den Funktionen, die auch Kopf und Buchung lesen (gezeigt = gebucht)
    expect(iso).toMatch(/function showcaseHudBlock\(\)[\s\S]*showcaseGunstStand\(\)[\s\S]*showcaseDoppelStand\("solo"\)/);
  });
});
