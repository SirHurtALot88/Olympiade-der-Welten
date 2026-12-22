/** „geht“ steht erst nach der Zusage am Spieler; vorher „Vermittler sucht“ bzw. „Angebot“ (22.12.). */
import { describe, expect, it } from "vitest";

import { gehtSicher, verkaufsWort } from "@/lib/market/vormerk-anzeige";

describe("Vermittler: das Wort an der Marke", () => {
  it("sucht und Angebot zaehlen nicht als Abgang, Zusage und normale Vormerkung schon", () => {
    expect([verkaufsWort({ lage: "sucht" }), gehtSicher({ lage: "sucht" })]).toEqual(["Vermittler sucht", false]);
    expect([verkaufsWort({ lage: "angebot" }), gehtSicher({ lage: "angebot" })]).toEqual(["Angebot", false]);
    expect([verkaufsWort({ lage: "zugesagt" }), gehtSicher({ lage: "zugesagt" })]).toEqual(["geht", true]);
    expect([verkaufsWort({ lage: null }), gehtSicher({ lage: null })]).toEqual(["geht", true]);
  });
});
