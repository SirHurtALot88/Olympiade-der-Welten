import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Vierergruppen im HUD (29.11., docs/design/arena-pods-hud-29-11.md): Teams genau einmal, Paarungsliste der Mini-DM im Blatt.
const lies = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const hud = lies("app/foundation/battle-arena/ArenaHudErlebnis.tsx");
const css = lies("app/foundation/battle-arena/arena-hud-erlebnis.css");
const motor = lies("public/mockups/battle-mode.engine.js");

describe("Vierergruppen: Teams einmal im HUD", () => {
  it("der Motor zeichnet die Teamtafeln von Bahn-Pod und Battlefield-Pod im HUD-Modus nicht mehr", () => {
    for (const fn of ["function zeichneBahnPodTafel(){", "function zeichneBfPodTafel(){"]) {
      const i = motor.indexOf(fn);
      expect(i).toBeGreaterThan(0);
      expect(motor.slice(i, i + 200)).toContain("if(hudErlebnisTraegtPod())return;");
    }
    expect(motor).toContain("function hudErlebnisTraegtPod()");
  });
  it("die Kacheln des Motors (#bahnPodLeiste) sind im HUD-Modus ausgeblendet", () => {
    expect(css).toMatch(/\[data-hud-pod="bahn"\] #p2 #bahnPodLeiste\{display:none!important\}/);
  });
  it("das HUD traegt Ziel, Streckenbalken, Orte, Lebende und Respawn je Team", () => {
    expect(motor).toContain("ziel:rennFertig.filter(");
    expect(motor).toContain("e.orte=KP.orte.map(");
    expect(hud).toContain('className="pz"');
    expect(hud).toContain('className="orte"');
  });
  it("Mini-DM: Paarungsliste (Runde 1 bis 6) steht im Blatt Leistung", () => {
    expect(motor).toContain('"#mdffaPaarungen .mdffa-paarung"');
    // Seit 07.12. steht das Leistungsblatt in ArenaOverlayBlaetter.tsx (docs/design/arena-overlays-live-07-12.md).
    expect(lies("app/foundation/battle-arena/ArenaOverlayBlaetter.tsx")).toContain('data-testid="arena-hud-paarungen"');
    expect(hud).toContain("podPaarungen={stand.pod?.paarungen ?? null}");
  });
  it("die Mittelanzeige des Stands kuerzt lange Phasenzeilen statt ueber Rang und Status zu laufen", () => {
    expect(css).toMatch(/\.oly-hud-erlebnis \.mi small\{max-width:100%;overflow:hidden;text-overflow:ellipsis/);
  });
});
