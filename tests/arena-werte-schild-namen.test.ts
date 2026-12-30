/** Das Werte-Schild (arena-engine/45-18) nennt Attribute wie die Spielerakte. */
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { PROGRESSION_ATTRIBUTE_LABEL } from "@/lib/training/klassen-texte";

describe("Werte-Schild: Attributnamen", () => {
  it("sind dieselben wie in der Spielerakte", () => {
    const text = readFileSync(path.resolve(__dirname, "..", "arena-engine", "45-18-buehne-werte-sichtbar.js"), "utf8");
    const block = /const WSI_NAMEN=Object\.freeze\(\{([\s\S]*?)\}\);/.exec(text)?.[1] ?? "";
    const paare = [...block.matchAll(/(\w+):"([^"]+)"/g)].map((m) => [m[1], m[2]]);
    expect(paare.length).toBeGreaterThan(0);
    for (const [attribut, name] of paare) {
      expect(name).toBe(PROGRESSION_ATTRIBUTE_LABEL[attribut as keyof typeof PROGRESSION_ATTRIBUTE_LABEL]);
    }
  });
});
