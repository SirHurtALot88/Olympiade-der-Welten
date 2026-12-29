import { describe, expect, it } from "vitest";

import { ecke, luecken } from "@/lib/werkstatt/luecken";

const bestand = [
  { n: "Ada", r: "Elf", u: ["Mage"] },
  { n: "Bo", r: "Elf", u: ["Mage", "Vigilante"] },
  { n: "Cy", r: "Orc", u: ["Vigilante"] },
];

describe("Was fehlt uns? (Werkstatt)", () => {
  it("misst die Ecke an Rasse und Unterklassen, die leerste gibt die Stufe", () => {
    const e = ecke(bestand, { name: "Neu", r: "Elf", u: ["Mage", "Bot"] });
    expect(e.stufe).toBe("Neue Ecke");
    expect(e.text).toContain("nur Ada und Bo als Mage");
    expect(e.text).toContain("noch kein Bot");
  });

  it("sagt es, wenn noch keine Unterklasse gewählt ist", () => {
    expect(ecke(bestand, { name: "Neu", r: "Elf", u: [] }).stufe).toBe("Ohne Unterklasse");
  });

  it("nennt auf den Karten keine Klassen", () => {
    const text = JSON.stringify(luecken([]).karten.map((k) => [k.text, k.chips.map((c) => c.t)]));
    expect(text).not.toMatch(/\b(Tank|Rogue|Overseer|Warlord|Sprinter|Charger|Templar|Bard|Hero|Badass|Tactician)\b/);
  });
});
