import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { antwortSatz, eroeffnungsSatz, GRUND_IN_ICH_FORM, grundInIchForm, inGeschlecht } from "@/lib/contracts/spieler-tisch-texte";

describe("Spieler-Tisch: was er sagt", () => {
  it("jeder übersetzte Grund steht noch so in Zwei Ja (sonst verstummt er still)", () => {
    const quelle = readFileSync("lib/wechsel/zwei-ja.ts", "utf8").replaceAll("${liga}", "");
    expect(Object.keys(GRUND_IN_ICH_FORM).filter((satz) => !quelle.includes(satz))).toEqual([]);
  });

  it("Gründe mit Namen oder Liga werden zur Ich-Form", () => {
    expect(grundInIchForm("Der Klub in der 2. Liga ist kleiner als sein Anspruch.")).toContain("Ich will höher hinaus");
    expect(grundInIchForm("Tenchu bekommt mehr als er, obwohl er stärker ist.")).toContain("verdient mehr");
    expect(grundInIchForm("Hier zieht Lyra an ihm vorbei, das will er ändern.")).toContain("an mir vorbei");
  });

  it("Spielerinnen und Wesen bekommen ihre Fürwörter", () => {
    expect(inGeschlecht("Er hängt an diesem Klub.", "f")).toBe("Sie hängt an diesem Klub.");
    expect(inGeschlecht("Der Klub ist kleiner als sein Anspruch.", "f")).toBe("Der Klub ist kleiner als ihr Anspruch.");
    expect(inGeschlecht("Hier zieht Lyra an ihm vorbei.", "f")).toBe("Hier zieht Lyra an ihr vorbei.");
    expect(inGeschlecht("Er ist unzufrieden.", "n")).toBe("Es ist unzufrieden.");
    expect(inGeschlecht("Er steht über den Dingen.", "m")).toBe("Er steht über den Dingen.");
  });
});

describe("Saetze am Tisch", () => {
  it("wiederholen in einem Gespraech keine Einleitung", () => {
    for (const charakter of ["treu", "soeldner", "titeljaeger", "weltenbummler", "profi"] as const) {
      const saetze = [eroeffnungsSatz(charakter, 3, "Woanders bekomme ich mehr.")];
      for (let runde = 1; runde <= 6; runde += 1) saetze.push(antwortSatz({ charakter, antwort: "zu_wenig", verlangt: 3, grund: "Woanders bekomme ich mehr.", runde }));
      const einleitungen = saetze.flatMap((s) => s.match(/(Eins muss ich dazu sagen|Und ehrlich gesagt|Dazu kommt|Damit du es weißt):/g) ?? []);
      expect(new Set(einleitungen).size).toBe(einleitungen.length);
      expect(einleitungen.length).toBeGreaterThanOrEqual(3);
    }
  });
});
