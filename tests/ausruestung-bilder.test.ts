import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ICON_BILDER, MATERIAL_BILDER, TRUHEN_BILDER, iconBildPfad, materialBildPfad, truheBildPfad } from "@/lib/ausruestung/ausruestung-anzeige";
import { FAMILIEN, MATERIALIEN, SELTENHEITEN, TRUHEN_ARTEN } from "@/lib/ausruestung/ausruestung-katalog";

const PUBLIC = path.join(process.cwd(), "public");
const quellen = (ordner: string) => JSON.parse(readFileSync(path.join(PUBLIC, "sprites", ordner, "quellen.json"), "utf8")) as Record<string, unknown>;

describe("Ausrüstungs-, Material- und Truhenbilder (07.12.)", () => {
  it("jede Familie hat in jeder Stufe ein Bild, das lokal liegt und einen Herkunftseintrag hat", () => {
    const q = quellen("ausruestung");
    expect(ICON_BILDER.size).toBe(FAMILIEN.length * SELTENHEITEN.length);
    for (const f of FAMILIEN) {
      for (const st of SELTENHEITEN) {
        const pfad = iconBildPfad(f.id, st);
        expect(pfad, `${f.id}-${st}`).toBeTruthy();
        expect(existsSync(path.join(PUBLIC, pfad!)), pfad!).toBe(true);
        expect(q[`${f.id}-${st}.png`], `${f.id}-${st}`).toBeTruthy();
      }
    }
    expect(iconBildPfad("gibt-es-nicht", "standard")).toBeNull();
    expect(iconBildPfad("helm", "../geheim")).toBeNull();
  });

  it("jedes Material hat ein Bild", () => {
    const q = quellen("ausruestung");
    expect([...MATERIAL_BILDER].sort()).toEqual([...MATERIALIEN].sort());
    for (const m of MATERIALIEN) {
      expect(existsSync(path.join(PUBLIC, materialBildPfad(m)!)), m).toBe(true);
      expect(q[`material-${m}.png`], m).toBeTruthy();
    }
    expect(materialBildPfad("gibt-es-nicht")).toBeNull();
  });

  it("jede Truhe hat ein geschlossenes und ein offenes Bild", () => {
    const q = quellen("beute");
    expect([...TRUHEN_BILDER].sort()).toEqual([...TRUHEN_ARTEN].sort());
    for (const art of TRUHEN_ARTEN) {
      for (const offen of [false, true]) {
        const pfad = truheBildPfad(art, offen)!;
        expect(existsSync(path.join(PUBLIC, pfad)), pfad).toBe(true);
        expect(q[path.basename(pfad)], pfad).toBeTruthy();
      }
    }
    expect(truheBildPfad("gibt-es-nicht")).toBeNull();
  });
});
