import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { FOUNDATION_NAV_GROUPS, NUR_ENTWICKLER_ANSICHTEN } from "@/lib/foundation/foundation-nav-config";
import { hoereAufReiterWunsch, leseReiterWunsch, wuenscheReiter } from "@/lib/foundation/reiter-wunsch";
import { baueSucheZiele, suchForm } from "@/lib/foundation/suche-ziele";
import { baueAuslandSuchTreffer, filtereSuchTreffer } from "@/lib/foundation/tabs/use-foundation-cross-tab-command-palette";
import type { FoundationCommandItem } from "@/lib/foundation/tabs/foundation-page-types";

const spiel = { season: { id: "season-2" }, seasonState: {} } as unknown as GameState;
const ziele = baueSucheZiele(spiel);

const alsTreffer = (): FoundationCommandItem[] =>
  ziele.map((z) => ({ id: z.id, label: z.label, detail: z.ort, section: z.art, keywords: z.stichworte, run: () => {} }));

const quellen = (ordner: string): string =>
  fs
    .readdirSync(ordner, { withFileTypes: true })
    .map((e) => {
      const p = path.join(ordner, e.name);
      if (e.isDirectory()) return quellen(p);
      return /\.tsx?$/.test(e.name) ? fs.readFileSync(p, "utf8") : "";
    })
    .join("\n");

describe("Suche: Seiten und Reiter", () => {
  it("kennt jede Seite des Menüs, mit demselben Namen", () => {
    for (const gruppe of FOUNDATION_NAV_GROUPS) {
      for (const punkt of gruppe.items.filter((i) => !NUR_ENTWICKLER_ANSICHTEN.has(i.id))) {
        expect(ziele).toContainEqual(expect.objectContaining({ id: `seite-${punkt.id}`, label: punkt.label, ort: gruppe.label }));
      }
    }
  });

  it("hat eindeutige Kennungen", () => {
    const ids = ziele.map((z) => z.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("meldet nur Reiter-Schlüssel und Werte, die eine Seite wirklich benutzt", () => {
    const code = quellen(path.join(process.cwd(), "app/foundation"));
    for (const ziel of ziele) {
      if (ziel.oeffnen.art !== "seite" && ziel.oeffnen.art !== "scouting") continue;
      for (const [schluessel, wert] of ziel.oeffnen.wuensche ?? []) {
        // Die Bestenliste setzt ihren Schlüssel zusammen.
        const imCode = schluessel === "bestenliste:reiter" ? "`${schluessel}:reiter`" : schluessel;
        expect(code, `${ziel.id}: ${schluessel}`).toContain(imCode);
        expect(code, `${ziel.id}: Wert ${wert}`).toContain(`"${wert}"`);
      }
    }
  });

  it.each([
    ["kredite", "Kredite"],
    ["depth chart", "Depth Chart"],
    ["tabelle", "Tabelle"],
    ["zeitung", "Arenabote"],
    ["inbox", "Postfach"],
    ["ausruestung", "Ausrüstung"],
    ["weltkarte", "Weltkarte"],
    ["finanzen", "Finanzen"],
    ["markenbotschafter", "Markenbotschafter"],
  ])("findet bei „%s“ zuerst %s", (eingabe, label) => {
    expect(filtereSuchTreffer(alsTreffer(), eingabe)[0]?.label).toBe(label);
  });

  it("findet Umlaute in beiden Schreibweisen", () => {
    expect(suchForm("Gebäude")).toBe("gebaeude");
    expect(filtereSuchTreffer(alsTreffer(), "gebaude")).toEqual([]);
    expect(filtereSuchTreffer(alsTreffer(), "gebaeude")[0]?.label).toBe("Gebäude");
  });
});

describe("Reiter auf Wunsch", () => {
  it("wartet auf die Seite, auch auf Unterschlüssel, und ist danach verbraucht", () => {
    wuenscheReiter("marketing:ansicht", "verlauf");
    expect(leseReiterWunsch("marketing:ansicht:season-2:1")).toBe("verlauf");
    const bekommen: unknown[] = [];
    const ab = hoereAufReiterWunsch("marketing:ansicht:season-2:1", (w) => bekommen.push(w));
    expect(bekommen).toEqual(["verlauf"]);
    expect(leseReiterWunsch("marketing:ansicht")).toBeUndefined();
    wuenscheReiter("marketing:ansicht", "fans");
    expect(bekommen).toEqual(["verlauf", "fans"]);
    ab();
  });
});

describe("Suche: Klubs im Ausland", () => {
  it("findet sie mit dem Land als Schild und öffnet ihre Teamseite", () => {
    const welt = { season: { id: "season-1" }, seasonState: {}, schattenWelt: { teams: [{ id: "AUR-1-01" }] } } as unknown as GameState;
    const geoeffnet: string[] = [];
    const treffer = baueAuslandSuchTreffer(welt, (id) => geoeffnet.push(id));
    expect(treffer).toEqual([expect.objectContaining({ label: "Gilded Hounds", schild: "Aurelien", section: "Team" })]);
    expect(filtereSuchTreffer(treffer, "gilded")).toHaveLength(1);
    treffer[0]!.run();
    expect(geoeffnet).toEqual(["AUR-1-01"]);
  });

  it("zeigt ohne Auslandswelt nichts", () => {
    expect(baueAuslandSuchTreffer(spiel, () => {})).toEqual([]);
  });
});
