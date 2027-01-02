import { describe, expect, it } from "vitest";

import { teileAuf } from "@/lib/zeitung/seiten";
import type { Meldung } from "@/lib/zeitung/typen";
import { verlinkeText } from "@/lib/zeitung/verlinken";

const m = (z: string, platz: Meldung["platz"], extra: Partial<Meldung> = {}): Meldung => ({ z, platz, rubrik: z, klubs: [], spieler: [], titel: [z], text: [], ...extra });

describe("Arenabote: Namen und Seiten (02.01.)", () => {
  it("macht Klubnamen in Überschriften anklickbar, nur als ganze Wörter", () => {
    const text = verlinkeText(["Last Ride schielt auf Thunder, Thunderjaw bleibt."], [
      { art: "klub", id: "L-R", name: "Last Ride" },
      { art: "spieler", id: "p1", name: "Thunder" },
    ]);
    expect(text).toEqual([
      { art: "klub", id: "L-R", name: "Last Ride" },
      " schielt auf ",
      { art: "spieler", id: "p1", name: "Thunder" },
      ", Thunderjaw bleibt.",
    ]);
  });

  it("setzt den Karriereabschied und das Spiel mit Wappen in die Mitte und verteilt den Rest auf die Seiten", () => {
    const duell = { a: { id: "a", name: "A", logo: null }, b: { id: "b", name: "B", logo: null }, stand: "4 : 0" };
    const s = teileAuf([m("Z01", "B"), m("T01", "A"), m("Z31", "D"), m("Z03", "C", { duell }), m("Z25", "C"), m("K12", "G")]);
    expect(s.aufmacher?.z).toBe("T01");
    expect(s.mitte.map((x) => x.z)).toEqual(["Z25", "Z03"]);
    expect(s.markt.map((x) => x.z)).toEqual(["T01", "Z31"]);
    expect(s.menschen.map((x) => x.z)).toEqual(["Z25", "K12"]);
    expect(s.sport.map((x) => x.z)).toEqual(["Z03"]);
  });
});
