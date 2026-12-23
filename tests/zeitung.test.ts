import { describe, expect, it } from "vitest";

import { ausgabeArt } from "@/lib/zeitung/ausgabe";
import { fassungsWahl } from "@/lib/zeitung/baustein";
import { disziplin, klartext, klubSatz, satz, spieltagen } from "@/lib/zeitung/sprache";

/** Der Arenabote (22.12.): die Sprachregeln, an denen Chris „komisch“ klingende Saetze bemerkt. */
describe("Arenabote: Sprache", () => {
  it("setzt Artikel und Mehrzahl je Klubname richtig", () => {
    const beasts = klubSatz("b", "Blazing Beasts");
    expect(klartext(satz`Als Nächstes ${beasts.v("wartet", "warten")} ${beasts.nom}.`)).toBe("Als Nächstes warten die Blazing Beasts.");
    const done = klubSatz("w", "Well Done");
    expect(klartext(satz`${done.Nom} ${done.v("steht", "stehen")} ${done.bei} oben.`)).toBe("Well Done steht bei Well Done oben.");
  });

  it("schreibt den Dativ bei einem Spieltag in der Einzahl", () => {
    expect(spieltagen(1)).toBe("einem Spieltag");
    expect(spieltagen(3)).toBe("drei Spieltagen");
  });
});

describe("Arenabote: Abwechslung", () => {
  it("nimmt keine Kleinigkeit, die in den letzten Ausgaben stand, solange es Neues gibt", () => {
    const frueher = ["eins", "zwei"];
    expect(fassungsWahl("save", 1, 3, frueher)("z", ["eins", "zwei", "drei"])).toBe("drei");
    // Ist alles schon dagewesen, kommt das aelteste wieder.
    expect(fassungsWahl("save", 1, 3, frueher)("z", ["zwei", "eins"])).toBe("eins");
  });

  it("schreibt I Spy ohne Artikel und den Eiskunstlauf maennlich", () => {
    expect(disziplin("i-spy", "I Spy").im).toBe("in I Spy");
    expect(disziplin("eiskunstlauf", "Eiskunst")).toMatchObject({ das: "den Eiskunstlauf", im: "im Eiskunstlauf", name: "Eiskunstlauf" });
  });
});

describe("Arenabote: Sonderausgaben", () => {
  it("erscheint nach der Haelfte der Spieltage und nach dem letzten", () => {
    const saison = { halbzeit: 10, letzterSpieltag: 20 };
    expect([1, 9, 10, 11, 19, 20].map((nr) => ausgabeArt(saison, nr))).toEqual(["normal", "normal", "halbzeit", "normal", "normal", "saisonende"]);
  });
});
