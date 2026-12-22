import { describe, expect, it } from "vitest";

import { klartext, klubSatz, satz, spieltagen } from "@/lib/zeitung/sprache";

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
