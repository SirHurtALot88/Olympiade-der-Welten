import fs from "node:fs";

import { describe, expect, it } from "vitest";

import { MAPPEN_FELDER, WERTE_FELDER } from "@/lib/werkstatt/direkt";
import type { Freigabe } from "@/lib/werkstatt/freigabe-ablage";
import { figurAlsSpieler } from "@/lib/werkstatt/freigabe-spiel";
import { istKampfart, KAMPFART_FELDER } from "@/lib/werkstatt/kampfart-feld";
import { OPTIK_FELDER } from "@/lib/werkstatt/optik";
import { WERKSTATT_ATTRIBUTE } from "@/lib/werkstatt/typen";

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

  it("die festgelegte Kampfart geht vor der abgeleiteten", () => {
    const werte = {
      race: "Human", alignment: "N", gender: "m", height: 5, subclasses: ["Knight", "Guardian"], traitsPositive: ["Loyal"], traitsNegative: [],
      attributes: Object.fromEntries(WERKSTATT_ATTRIBUTE.map((a) => [a, 40])), kurztext: "", kurzzeile: "", persoenlichkeit: {},
    };
    const f = { playerId: "werkstatt-probe", name: "Probefigur Ohnetabelle", werte, bildUrl: null } as unknown as Freigabe;
    const kampfart = { rolle: "fernkampf", waffe: "kanone", ruestung: "leicht" } as const;
    expect(figurAlsSpieler(f, undefined, kampfart).kampfart).toEqual(kampfart);
    expect(figurAlsSpieler(f).kampfart?.rolle).toBe("nahkampf");
  });
});
