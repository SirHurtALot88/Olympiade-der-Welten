import fs from "node:fs";
import os from "node:os";
import path from "node:path";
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

  it("zählt freigeschaltete neue Figuren mit, zurückgenommene nicht", () => {
    const vorher = process.env.OLY_WERKSTATT_STAND;
    const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "oly-luecken-"));
    process.env.OLY_WERKSTATT_STAND = path.join(ordner, "werkstatt", "stand.json");
    try {
      const gnome = () => Number(luecken([]).karten[0]!.chips.find((c) => c.t === "Gnom")!.n);
      const [anzahl, ohne] = [luecken([]).spieler, gnome()];
      const figur = (name: string, extra: object = {}) => ({ werkstattId: name, playerId: `player-9-${name}`, name, am: "2026-12-29", bildUrl: null, werte: { race: "Gnom", subclasses: ["Mage"], gender: "m", alignment: "N", height: 2 }, ...extra });
      fs.mkdirSync(path.join(ordner, "werkstatt"), { recursive: true });
      fs.writeFileSync(path.join(ordner, "werkstatt", "freigeschaltet.json"), JSON.stringify({ version: 1, stand: 1, figuren: { a: figur("zwirbel-eins"), b: figur("zwirbel-zwei", { zurueckgezogenAm: "2026-12-29" }) } }));
      expect(luecken([]).spieler).toBe(anzahl + 1);
      expect(gnome()).toBe(ohne + 1);
    } finally {
      if (vorher === undefined) delete process.env.OLY_WERKSTATT_STAND;
      else process.env.OLY_WERKSTATT_STAND = vorher;
      fs.rmSync(ordner, { recursive: true, force: true });
    }
  });

  it("nennt auf den Karten keine Klassen", () => {
    const text = JSON.stringify(luecken([]).karten.map((k) => [k.text, k.chips.map((c) => c.t)]));
    expect(text).not.toMatch(/\b(Tank|Rogue|Overseer|Warlord|Sprinter|Charger|Templar|Bard|Hero|Badass|Tactician)\b/);
  });
});
