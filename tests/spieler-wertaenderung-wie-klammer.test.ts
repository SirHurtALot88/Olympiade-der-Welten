/**
 * WERTÄNDERUNG = KLAMMER (Chris, 16.12.): In der Spielerliste steht die Änderung beim Marktwert in Klammern, z. B. „7,0 (-4)“.
 * Die Spalte „Wertänderung“ muss dieselbe Zahl aus derselben Quelle zeigen (VK minus Marktwert, nur eigene Spieler) und
 * dieselben Farben (rot/grün). Fremde Spieler haben keinen VK, also „–“; dabei wird nichts unter dem Scouting-Nebel offengelegt,
 * weil der Marktwert für alle exakt sichtbar ist und der VK nur für den eigenen Kader gilt.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { formatMwVkDifferenz, resolveMwVkAnzeige } from "@/lib/foundation/teams-portrait-sell-value";

const lies = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");
const SEITE = lies("app/foundation/spieler-modern/SpielerModern.tsx");
const MODELL = lies("app/foundation/spieler-modern/spieler-modell.ts");

describe("Wertänderung und Klammer am Marktwert nutzen dieselbe Quelle", () => {
  it("eigener Spieler: Differenz = VK minus Marktwert, die Klammer zeigt genau diese Zahl", () => {
    // Beispiel aus dem Screenshot: VK 7,0, Marktwert 11,0 → Klammer „(-4)“ in Rot.
    const anzeige = resolveMwVkAnzeige({ marketValue: 11, vkBrutto: 7, vkSichtbar: true });
    expect(anzeige.differenz).toBe(-4);
    const klammer = formatMwVkDifferenz(anzeige.differenz);
    expect(klammer.delta).toContain("4");
    expect(klammer.deltaClass).toBe("text-negative");
  });

  it("fremder Spieler: keine Differenz, also auch keine Wertänderung (nichts wird verdeckt, der MW ist ohnehin exakt)", () => {
    const anzeige = resolveMwVkAnzeige({ marketValue: 18.9, vkBrutto: 14.5, vkSichtbar: false });
    expect(anzeige.differenz).toBeNull();
    expect(anzeige.istVk).toBe(false);
  });

  it("das Modell setzt die Wertänderung aus derselben Rechenstelle, nicht mehr Marktwert minus Kaufpreis", () => {
    expect(MODELL).toContain("wertAenderung: mwAnzeige.differenz");
    expect(MODELL).not.toMatch(/wertAenderung:\s*kauf != null && mw != null \? mw - kauf/);
  });

  it("die Spalte Wertänderung nutzt dieselbe Klammer-Formatierung und dieselben Farben wie die MW-Spalte", () => {
    const start = SEITE.indexOf("    wert: {");
    const ende = SEITE.indexOf("    geh:", start);
    const block = SEITE.slice(start, ende);
    expect(block).toContain("formatMwVkDifferenz(z.wertAenderung)");
    expect(block).toContain('z.wertAenderung > 0 ? "plus" : "minus"');
    expect(block).not.toMatch(/mw\s*-\s*kauf/);
    expect(block).not.toContain("Auf- und Absteiger");
  });

  it("die Vertrag-Karte zeigt den Verkaufswert mit derselben Veränderung wie die Klammer (grün/rot)", () => {
    const komponente = lies("app/foundation/spielerprofil/VerkaufswertMitVeraenderung.tsx");
    expect(komponente).toContain("resolveMwVkAnzeige({ marketValue: marktwert, vkBrutto: verkaufswert, vkSichtbar: true })");
    expect(komponente).toContain("formatMwVkDifferenz(differenz)");
    expect(komponente).toContain("var(--bc-gut)");
    expect(komponente).toContain("var(--bc-warn)");
    for (const datei of ["app/foundation/spielerprofil/SpielerKurzprofilTabs.tsx", "app/foundation/spielerprofil/TabVertrag.tsx"]) {
      const quelle = lies(datei);
      expect(quelle).toContain("<VerkaufswertMitVeraenderung");
      expect(quelle).not.toMatch(/expectedSellValue, 1\)\}<\/strong>/);
    }
  });
});
