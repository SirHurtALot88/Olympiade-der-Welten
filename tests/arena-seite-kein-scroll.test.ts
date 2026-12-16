import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

// Wächter "kein Seitenscroll in der Arena-Seite" (05.12.): CSS-Vertrag ohne Browser. Die Messung im Browser (scrollHeight == innerHeight)
// macht scripts/arena-seite-vollbild-aufnahmen.mjs, Befund und Bilder: docs/design/arena-seite-vollbild-05-12/.
const css = readFileSync(join(process.cwd(), "app/foundation/battle-arena/arena-hud-erlebnis.css"), "utf8");
const buehne = readFileSync(join(process.cwd(), "app/foundation/battle-arena/ArenaVollflaecheBuehne.tsx"), "utf8");
const motorCss = readFileSync(join(process.cwd(), "public/mockups/battle-mode.css"), "utf8");

describe("Arena-Vollfläche: kein Seitenscroll", () => {
  it("die Bühne liegt fest über dem ganzen Fenster, nicht im Fluss", () => {
    expect(motorCss).toMatch(/\.oly-arena-buehne\[data-voll="1"\]\{position:fixed;top:0;right:0;bottom:0;left:var\(--arena-links,0px\)/);
  });
  it("Dokument und Seite dahinter sind auf die Fensterhöhe gekappt (scrollHeight == innerHeight)", () => {
    // Bildrate 16.12.: statt body:has(.oly-arena-buehne[data-voll="1"]) fragt das CSS ein Attribut am Wurzelelement (ArenaVollflaecheBuehne setzt es);
    // :has() zwang bei jeder Aenderung in der Buehne zur Stil-Neuberechnung der ganzen Seite.
    expect(css).toMatch(/html\[data-oly-arena-voll="1"\]\[data-oly-arena-voll="1"\],\s*:root\[data-oly-arena-voll="1"\] body\{height:100dvh;max-height:100dvh;overflow:hidden\}/);
    expect(css).toMatch(/:root\[data-oly-arena-voll="1"\] body>\*:not\(\.oly-arena-buehne\)\{max-height:100dvh;overflow:hidden\}/);
    expect(buehne).toContain('setAttribute("data-oly-arena-voll", "1")');
  });
  it("die Hülle sperrt zusätzlich das Scrollen von html, solange die Vollfläche aktiv ist", () => {
    expect(buehne).toContain('html.style.overflow = "hidden"');
  });
});
