import { describe, expect, it } from "vitest";

import { naechsteMeldung, type NaechsteKandidat } from "@/lib/foundation/inbox-naechste";
import { teileNachSpielerNamen } from "@/lib/foundation/spieler-namen-im-text";

const m = (id: string, ungelesen: boolean, pflicht = false): NaechsteKandidat => ({ id, ungelesen, pflicht });

describe("Postfach: „Nächste“", () => {
  it("springt nur zu Ungelesenem, offene Pflichtaufgaben zuerst", () => {
    const liste = [m("gelesen", false), m("neu", true), m("pflicht", false, true)];
    expect(naechsteMeldung(liste, "gelesen", new Set())).toBe("pflicht");
    expect(naechsteMeldung(liste, "pflicht", new Set(["gelesen", "pflicht"]))).toBe("neu");
  });

  it("fängt nicht von vorn an: ist alles gezeigt oder gelesen, kommt nichts mehr („Fertig“)", () => {
    const liste = [m("a", false), m("b", false, true), m("c", false)];
    expect(naechsteMeldung(liste, "c", new Set(["a", "b", "c"]))).toBeNull();
    expect(naechsteMeldung([m("a", false), m("b", false)], "b", new Set(["b"]))).toBeNull();
  });
});

describe("Postfach: Spielernamen im Text", () => {
  const spieler = [
    { id: "p1", name: "Lys Puppenkopf" },
    { id: "p2", name: "Lys" },
  ];

  it("findet jedes Vorkommen, der längere Name gewinnt, ein Genitiv-s zählt mit", () => {
    const teile = teileNachSpielerNamen("Lys Puppenkopf: Lys Puppenkopfs Knie. Lyssa fehlt.", spieler);
    expect(teile.filter((t) => t.spielerId).map((t) => [t.text, t.spielerId])).toEqual([
      ["Lys Puppenkopf", "p1"],
      ["Lys Puppenkopf", "p1"],
    ]);
    expect(teile.map((t) => t.text).join("")).toBe("Lys Puppenkopf: Lys Puppenkopfs Knie. Lyssa fehlt.");
  });

  it("lässt Text ohne Namen in einem Stück", () => {
    expect(teileNachSpielerNamen("Nichts.", spieler)).toEqual([{ text: "Nichts.", spielerId: null }]);
  });
});
