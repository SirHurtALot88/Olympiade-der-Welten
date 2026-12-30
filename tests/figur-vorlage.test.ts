import fs from "node:fs";

import { describe, expect, it } from "vitest";

import { MAPPEN_FELDER, WERTE_FELDER } from "@/lib/werkstatt/direkt";
import { istKampfart, KAMPFART_FELDER } from "@/lib/werkstatt/kampfart-feld";
import { OPTIK_FELDER } from "@/lib/werkstatt/optik";

const vorlage = fs.readFileSync("docs/regeln/figur-vorlage.md", "utf8");
const zeilen = [...vorlage.matchAll(/^\| `([\w.]+)` \| (ja|leer|nein) \|/gm)].map((m) => m[1]!);

describe("Vorlage für neue Figuren", () => {
  it("nennt jedes Feld, das der Ablege-Weg annimmt", () => {
    const felder = [
      "name",
      ...WERTE_FELDER,
      ...MAPPEN_FELDER.filter((f) => f !== "optik" && f !== "kampfart"),
      ...KAMPFART_FELDER.map((f) => `kampfart.${f}`),
      ...OPTIK_FELDER.map((f) => `optik.${f}`),
    ];
    expect(felder.filter((f) => !zeilen.includes(f))).toEqual([]);
  });

  it("nimmt nur Kampfarten mit Wörtern aus kampfrollen.json", () => {
    expect(istKampfart({ rolle: "fernkampf", waffe: "kanone", ruestung: "leicht" })).toBe(true);
    expect(istKampfart({ rolle: "magie", waffe: "stab", ruestung: "keine", element: "feuer" })).toBe(true);
    expect(istKampfart({ rolle: "panzer", waffe: "kanone", ruestung: "leicht" })).toBe(false);
    expect(istKampfart({ rolle: "nahkampf", waffe: "schwert" })).toBe(false);
  });
});
