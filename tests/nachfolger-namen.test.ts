import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { nachfolgerName, stammOhneTitel } from "@/lib/alter/nachfolger-namen";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";

const frei = () => false;
const name = (stammName: string, race: string, variante: 0 | 1 = 0, generation = 2, gender = "m") =>
  nachfolgerName({ stammName, race, gender, generation, variante, vergeben: frei });

describe("Namen der Nachfolger je Volk", () => {
  it("die Beispiele aus der Regel", () => {
    expect(name("Batman", "Human")).toBe("Batman Jr.");
    expect(name("Jeanne d'Arc", "Human", 1, 2, "f")).toBe("Jeanne d'Arc die Jüngere");
    expect(name("Tyrael", "Divine")).toBe("Tyrael II");
    expect(name("Segregator", "Construct")).toBe("Segregator Mk II");
    expect(name("Chrome", "Construct", 1)).toBe("Chrome 2.0");
    expect(name("Keldrim", "Elf")).toBe("Erbe von Keldrim");
    expect(name("Leomon", "Animal")).toBe("Jung-Leomon");
    expect(name("Zorp", "Alien", 1)).toBe("Zorp Zweitform");
    expect(name("Vask", "Mutant")).toBe("Vask Beta");
    expect(name("Toddy", "Gnom")).toBe("Klein-Toddy");
  });

  it("dritte und vierte Generation: am Stammnamen, ohne doppelten Zusatz", () => {
    expect(name("Segregator", "Construct", 0, 3)).toBe("Segregator Mk III");
    expect(name("Chrome", "Construct", 1, 3)).toBe("Chrome 3.0");
    expect(name("Torgar", "Tauren", 0, 3)).toBe("Torgar Dritthorn");
    expect(name("Vask", "Mutant", 0, 3)).toBe("Vask Gamma");
    expect(name("Vask", "Mutant", 0, 4)).toBe("Vask IV");
    expect(name("Tyrande", "Elf", 1, 3, "f")).toBe("Tyrande die Dritte");
    expect(name("Keldrim", "Elf", 0, 3)).toBe("Keldrim III");
    expect(name("Morak", "Demon", 1, 3)).toBe("Morak III");
    expect(name("Redcap", "Goblin", 1, 3)).toBe("Redcap Nr. 3");
  });

  it("Titel, Beinamen, Nummern, Paare", () => {
    expect(stammOhneTitel("General Ironscar")).toBe("Ironscar");
    expect(stammOhneTitel("Malek the Devourer")).toBe("Malek");
    expect(stammOhneTitel("The Mask")).toBe("The Mask");
    expect(stammOhneTitel("King Arthur")).toBe("King Arthur");
    expect(name("Sir Lancelot", "Human")).toBe("Lancelot Jr.");
    expect(name("Skye EX30", "Construct")).toBe("Skye EX31");
    expect(name("Galor V", "Alien")).toBe("Galor VI");
    expect(name("Grasshopper M-VI", "Construct")).toBe("Grasshopper M-VII");
    expect(name("Jump & Slash", "Animal")).toBe("Jump & Slash II");
    expect(name("Dante Wickmore", "Human")).toBe("Dante Wickmore Jr.");
  });

  it("vergebene Namen: naechste Variante, dann roemisch", () => {
    const vergeben = new Set(["Batman Jr.", "Batman der Jüngere", "Batman II"]);
    expect(nachfolgerName({ stammName: "Batman", race: "Human", gender: "m", generation: 2, variante: 0, vergeben: (n) => vergeben.has(n) })).toBe("Batman III");
  });

  it("ueber alle Spieler: nie leer, nie doppelt, nie zwei Zusaetze", () => {
    const spieler = createSingleplayerGameState().players;
    const namen = new Set(spieler.map((p) => p.name));
    for (const p of spieler) {
      for (const generation of [2, 3, 4]) {
        for (const variante of [0, 1] as const) {
          const n = nachfolgerName({ stammName: p.name, race: p.race, gender: p.gender, generation, variante, vergeben: (x) => namen.has(x) });
          expect(n.trim().length).toBeGreaterThan(0);
          expect(namen.has(n)).toBe(false);
          expect(n).not.toMatch(/(Jr\..*Jr\.|\bII+ II+\b|Jung-Jung|Mk .*Mk )/);
        }
      }
    }
  });
});

describe("Gesprochene Namen", () => {
  // Der Abspieler der Arena sucht ohne eigene Aufnahme die des Stammnamens.
  const modul = readFileSync("arena-engine/70-02-kommentar-abspieler.js", "utf8");
  const quelle = /const komStamm=[\s\S]*?;\n/.exec(modul)![0];
  const komStamm = new Function("komKlein", `${quelle}; return komStamm;`)((s: string) => s.trim().toLowerCase()) as (s: string) => string;

  it("führt jeden Zusatz jedes Volkes auf den Stammnamen zurück", () => {
    const voelker = ["Human", "Divine", "Demon", "Construct", "Elf", "Plant", "Animal", "Orc", "Tauren", "Dwarf", "Gnom", "Goblin", "Aqua", "Lizard", "Dragon", "Alien", "Mutant", "Voidborn"];
    for (const volk of voelker)
      for (const variante of [0, 1] as const)
        for (const generation of [2, 3, 4])
          for (const gender of ["m", "f"]) {
            const fertig = name("Morkel", volk, variante, generation, gender);
            expect([fertig, komStamm(fertig)]).toEqual([fertig, "morkel"]);
          }
  });
});
