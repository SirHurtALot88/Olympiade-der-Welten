import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { GRUND_IN_ICH_FORM, grundInIchForm, inGeschlecht } from "@/lib/contracts/spieler-tisch-texte";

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
