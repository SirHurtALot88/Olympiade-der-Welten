import { describe, expect, it } from "vitest";

import { DIAGNOSEN } from "@/lib/verletzung/verletzungs-diagnosen";
import { koerperstelleFuer, umrissFuer } from "@/lib/verletzung/verletzungs-koerperstelle";

describe("Körperstelle der Verletzung", () => {
  it("findet für jeden körperlichen Namen eine Stelle, für seelische keine", () => {
    for (const [art, schweren] of Object.entries(DIAGNOSEN)) {
      for (const liste of Object.values(schweren)) {
        for (const eintrag of liste) {
          const stelle = koerperstelleFuer(art, eintrag.name);
          if (art === "trauma") expect(stelle, eintrag.name).toBeNull();
          else expect(stelle, eintrag.name).not.toBeNull();
        }
      }
    }
  });

  it.each([
    ["knieband", "Kreuzbandriss", "knie"],
    ["muskelriss", "Totalriss des Wadenmuskels", "wade"],
    ["muskelriss", "Achillessehnenriss", "achilles"],
    ["muskelriss", "Ziehen in der Kniesehne", "oberschenkel_hinten"],
    ["handsehne", "Handsehnenriss", "hand"],
    ["ruecken", "Gebrochenes Becken", "becken_hinten"],
    ["fuss", "Offener Schienbeinbruch", "schienbein"],
  ])("%s / %s", (art, name, stelle) => {
    expect(koerperstelleFuer(art, name)).toBe(stelle);
  });

  it("wählt den Umriss nach Rasse", () => {
    expect(umrissFuer("Construct")).toBe("konstrukt");
    expect(umrissFuer("Lizard")).toBe("tier");
    expect(umrissFuer("Elf")).toBe("mensch");
  });
});
