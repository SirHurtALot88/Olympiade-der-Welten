import { describe, expect, it } from "vitest";
import { ACHSEN_FARBE_HEX } from "@/lib/market/disziplin-reihenfolge";
import { LEIDEN_ICONS, type LeidenId } from "@/lib/leiden/leiden-icons";
import { LEIDEN, leidenAttributGrund, leidenHoverText } from "@/lib/leiden/leiden-anzeige";

describe("Leiden-Icons und Anzeige-Daten", () => {
  it("14 Leiden, je ein Icon, je ein Hover-Text, Bereiche 3/4/4/3", () => {
    expect(LEIDEN).toHaveLength(14);
    const ids = new Set(LEIDEN.map((l) => l.id));
    expect(ids.size).toBe(14);
    expect([...ids].sort()).toEqual((Object.keys(LEIDEN_ICONS) as LeidenId[]).sort());
    for (const l of LEIDEN) {
      expect(l.hover.length).toBeGreaterThan(40);
      expect(l.hover.length).toBeLessThan(200);
      expect(ACHSEN_FARBE_HEX[l.bereich]).toBeTruthy();
      expect(LEIDEN_ICONS[l.id].length).toBeGreaterThan(0);
    }
    const je = (b: string) => LEIDEN.filter((l) => l.bereich === b).length;
    expect([je("pow"), je("spe"), je("men"), je("soc")]).toEqual([3, 4, 4, 3]);
  });

  it("Hover nennt Name und Stufe; Attribut-Grund nur für betroffene Attribute", () => {
    expect(leidenHoverText("depression", 2)).toContain("Depression (mittel)");
    expect(leidenAttributGrund("depression", "Will", 2)).toBe("Will ist stark vermindert: Depression, mittel.");
    expect(leidenAttributGrund("depression", "Determination")).toBe("Determination ist teilweise vermindert: Depression.");
    expect(leidenAttributGrund("depression", "Speed")).toBeNull();
  });
});
