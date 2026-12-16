import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { hudWertungsMass } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import { WERTUNGS_MODUS_TABELLE, wertungsModusAnzeige } from "@/lib/resolve/wertungs-modus";

/**
 * WERTUNGSART SICHTBAR (16.12., Chris): vor dem Einsetzen muss klar sein, ob die Summe des Teams oder 1 gegen 1 zählt und was ein
 * schwacher Spieler kostet. Eine Quelle (`wertungsModusAnzeige().folge`) für Einsatzliste und Arena-HUD. Reine Anzeige.
 */
describe("Wertungsart und Folge in Einsatzliste und HUD", () => {
  it("jede Disziplin mit Modus hat in beiden Modi eine Folge-Zeile, Team und Solo sagen Gegenteiliges", () => {
    for (const [id, e] of Object.entries(WERTUNGS_MODUS_TABELLE)) {
      for (const modus of e.zulaessig) {
        const a = wertungsModusAnzeige(id, modus, 6);
        expect(a?.folge, `${id}/${modus}`).toBeTruthy();
        expect(a!.folge).toContain(modus === "team" ? "gleichen einen schwachen aus" : "nicht aus");
      }
    }
  });
  it("das HUD trägt dieselbe Folge-Zeile, Gruppen haben keine", () => {
    const h = hudWertungsMass("fechten", "solo", 6, false);
    expect(h.folge).toBe(wertungsModusAnzeige("fechten", "solo", 6)!.folge);
    expect(hudWertungsMass("time-trial", "team", 6, false).folge).toContain("Jeder Platz zählt mit");
    expect(hudWertungsMass("battlefield", null, 4, true).folge).toBe("");
  });
  it("die Einsatzliste zeigt die Wertungsart als Marke mit Hover, nicht als feste Erklärzeile (Chris-Regel 16.12.)", () => {
    const liste = readFileSync(join(process.cwd(), "app/foundation/legacy-lineup-lab/EinsatzlisteModern.tsx"), "utf8");
    expect(liste).toContain("<WertungsartMarke");
    const q = readFileSync(join(process.cwd(), "app/foundation/legacy-lineup-lab/WertungsartMarke.tsx"), "utf8");
    expect(q).toContain('data-testid="elm-wertungsart"');
    expect(q).toContain("modus.folge");
    expect(q).toContain("data-bc-tip=");
    expect(q).not.toContain("<em>");
  });
});
