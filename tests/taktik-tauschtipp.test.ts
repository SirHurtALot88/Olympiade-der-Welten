import { describe, expect, it } from "vitest";

import { findeTauschtipp } from "@/lib/lineups/taktik-tauschtipp";
import { plaetzeFreiText } from "@/lib/lineups/taktik-zusaetze";

const slots = [
  { key: "a", seite: "d1" as const },
  { key: "b", seite: "d2" as const },
];
const werte: Record<string, number> = { "x:a": 20, "x:b": 60, "y:a": 57, "y:b": 52 };
const wert = (id: string, slot: string) => werte[`${id}:${slot}`] ?? null;
const alle = () => true;

describe("Tauschtipp", () => {
  it("nennt Gewinn und Verlust je Seite und belegt beide Plätze neu", () => {
    const tipp = findeTauschtipp({ slots, belegung: { a: "x", b: "y" }, wert, kannSpielen: alle });
    expect(tipp?.neu).toEqual({ a: "y", b: "x" });
    expect(tipp?.gewinn).toMatchObject({ seite: "d1", delta: 37 });
    expect(tipp?.verlust).toMatchObject({ seite: "d2", delta: 8 });
    expect(tipp?.netto).toBe(45);
  });

  it("schweigt, wenn der Tausch nicht deutlich mehr bringt", () => {
    expect(findeTauschtipp({ slots, belegung: { a: "y", b: "x" }, wert, kannSpielen: alle })).toBeNull();
    expect(findeTauschtipp({ slots, belegung: { a: "x", b: "y" }, wert, kannSpielen: alle, mindestens: 100 })).toBeNull();
  });

  it("schlägt nichts mit Gesperrten oder zu Müden vor", () => {
    const belegung = { a: "x", b: "y" };
    expect(findeTauschtipp({ slots, belegung, wert, kannSpielen: (id, k) => !(id === "y" && k === "a") })).toBeNull();
    expect(findeTauschtipp({ slots, belegung, wert, kannSpielen: alle, zuMuede: (id, k) => id === "x" && k === "b" })).toBeNull();
  });

  it("nennt freie Plätze am Knopf in Ein- und Mehrzahl", () => {
    expect(plaetzeFreiText(0)).toBeUndefined();
    expect(plaetzeFreiText(1)).toBe("1 Platz frei");
    expect(plaetzeFreiText(2)).toBe("2 Plätze frei");
  });
});
