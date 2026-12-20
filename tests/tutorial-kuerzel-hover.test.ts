import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ATTRIBUT_KUERZEL } from "@/lib/ui/attribut-kuerzel";
import { GAME_ENCYCLOPEDIA_ENTRIES, getGameEncyclopediaEntry, getGameTermShort } from "@/lib/ui/game-encyclopedia";

/** Tutorial T1 (20.12.): jedes Kürzel, das die App zeichnet, hat im Lexikon einen Hover-Text; Wörter der Systeme ebenso. */
const lies = (pfad: string) => readFileSync(pfad, "utf8");

describe("Attribut-Kürzel im Lexikon", () => {
  it("jedes der zwölf Kürzel (plus HGT) trifft einen Lexikon-Eintrag mit Kurztext", () => {
    for (const kuerzel of Object.values(ATTRIBUT_KUERZEL)) {
      expect(getGameEncyclopediaEntry(kuerzel), kuerzel).not.toBeNull();
      expect(getGameTermShort(kuerzel)?.length ?? 0, kuerzel).toBeGreaterThan(10);
    }
  });

  it("außer POW und SPE (Achsen, gewollt gleich) hat jedes Kürzel seinen eigenen Eintrag", () => {
    const ids = new Set<string>();
    for (const kuerzel of Object.values(ATTRIBUT_KUERZEL)) {
      const id = getGameEncyclopediaEntry(kuerzel)!.id;
      if (kuerzel === "POW" || kuerzel === "SPE") {
        expect(id).toBe("pow-spe-men-soc");
        continue;
      }
      expect(ids.has(id), `${kuerzel} teilt sich einen Eintrag`).toBe(false);
      ids.add(id);
    }
  });
});

describe("Systembegriffe im Lexikon", () => {
  it.each(["Apron", "Handgeld", "Kredit", "Weltfaktor", "Alter", "Beziehungen", "Nebel", "Wesenszug", "Transferfenster", "Vertragsende", "Entwicklungsplätze", "Slots", "3P-2P-U-N"])(
    "%s hat einen Eintrag",
    (begriff) => {
      expect(getGameEncyclopediaEntry(begriff), begriff).not.toBeNull();
    },
  );

  it("keine doppelten Eintrags-IDs und jeder Eintrag hat Kurztext, Bedeutung und Nutzen", () => {
    const ids = GAME_ENCYCLOPEDIA_ENTRIES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of GAME_ENCYCLOPEDIA_ENTRIES) {
      expect(e.short.length, e.id).toBeGreaterThan(5);
      expect(e.meaning.length, e.id).toBeGreaterThan(5);
      expect(e.usage.length, e.id).toBeGreaterThan(5);
    }
  });
});

describe("Kürzel-Köpfe nutzen den Lexikon-Hover", () => {
  it("Spieler-Tabelle und Transfermarkt-Attributfilter gehen durch KuerzelHover", () => {
    expect(lies("app/foundation/spieler-modern/SpielerModern.tsx")).toContain("<KuerzelHover kuerzel={a.kuerzel} />");
    expect(lies("app/foundation/transfermarkt-modern/WeitereFilterPanel.tsx")).toContain("<KuerzelHover kuerzel={meta.abbr} />");
  });
});
