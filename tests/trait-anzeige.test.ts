import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FACILITY_CATALOG, SPECIALIST_WING_VARIANTS } from "@/lib/facilities/facility-catalog";
import { CANONICAL_NEGATIVE_TRAITS, CANONICAL_POSITIVE_TRAITS } from "@/lib/training/class-progression-config";
import { TRAIT_ANZEIGE, traitAnzeige } from "@/lib/traits/trait-anzeige";

describe("traitAnzeige", () => {
  it("hat für jede kanonische Kennung einen Eintrag", () => {
    for (const kennung of [...CANONICAL_POSITIVE_TRAITS, ...CANONICAL_NEGATIVE_TRAITS]) {
      expect(TRAIT_ANZEIGE[kennung], kennung).toBeTruthy();
    }
    expect(Object.keys(TRAIT_ANZEIGE)).toHaveLength(36);
  });

  it("alle deutschen Namen sind verschieden", () => {
    const namen = Object.values(TRAIT_ANZEIGE);
    expect(new Set(namen).size).toBe(36);
  });

  it("lässt Unbekanntes unverändert und leere Eingabe leer", () => {
    expect(traitAnzeige("Unbekannt")).toBe("Unbekannt");
    expect(traitAnzeige("")).toBe("");
    expect(traitAnzeige(null)).toBe("");
    expect(traitAnzeige(undefined)).toBe("");
  });

  it("ignoriert Schreibweise", () => {
    expect(traitAnzeige("FanFavorite")).toBe("Fanliebling");
    expect(traitAnzeige("fanfavorite")).toBe("Fanliebling");
    expect(traitAnzeige("Fan Favorite")).toBe("Fanliebling");
    expect(traitAnzeige("Fearless")).toBe("Furchtlos");
  });

  it("das Glossar docs/regeln/glossar-namen.md nennt jede Kennung mit ihrem deutschen Namen", () => {
    const glossar = readFileSync(path.resolve(__dirname, "..", "docs/regeln/glossar-namen.md"), "utf8");
    for (const [kennung, name] of Object.entries(TRAIT_ANZEIGE)) {
      expect(glossar, kennung).toContain(`| ${kennung} | ${name} |`);
    }
    for (const gebaeude of FACILITY_CATALOG) {
      expect(glossar, gebaeude.facilityId).toMatch(new RegExp(`\\| \`${gebaeude.facilityId}\` \\|[^\n]*\\| ${gebaeude.label}[ ,|(]`));
    }
    for (const [kennung, variante] of Object.entries(SPECIALIST_WING_VARIANTS)) {
      expect(glossar, kennung).toMatch(new RegExp(`\\| \`${kennung}\` \\|[^\n]*\\| ${variante.label} \\|`));
    }
  });
});

describe("Arena-Engine zeigt Wesenszüge deutsch", () => {
  it("die Liste in der Engine ist dieselbe wie TRAIT_ANZEIGE", () => {
    const quelle = readFileSync(path.join(process.cwd(), "arena-engine/20-03-kern-slots-traits-mutator-formkarten.js"), "utf8");
    const block = /const TRAIT_DEUTSCH=\{([\s\S]*?)\};/.exec(quelle)?.[1] ?? "";
    const paare = Object.fromEntries([...block.matchAll(/(\w+):"([^"]+)"/g)].map((m) => [m[1], m[2]]));
    expect(paare).toEqual(TRAIT_ANZEIGE);
  });
});
