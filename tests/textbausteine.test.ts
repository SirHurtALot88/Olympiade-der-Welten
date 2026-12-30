import { describe, expect, it } from "vitest";

import { beschwerdeTexte, type BeschwerdeLetzte, type BeschwerdeTextLage } from "@/lib/ereignisse/beschwerde-texte";
import { BESCHWERDE_ABSAETZE, BESCHWERDE_REAKTIONEN, BESCHWERDE_SAETZE, BESCHWERDE_TITEL } from "@/lib/ereignisse/beschwerde-texte-daten";
import { AKTIONS_TEXTE } from "@/lib/marketing/aktions-texte-daten";
import { aktionsText } from "@/lib/marketing/aktions-texte";
import { fuelleText, leeresGedaechtnis, mitGelesen, waehleText } from "@/lib/text/textbausteine";
import { STIMMEN } from "@/lib/text/stimmen";

const ZUG: Record<string, string> = { hitzkopf: "Feisty", rechner: "Cool", soeldner: "Mercenary", treuer: "Loyal", stiller: "Timid", star: "Diva" };
const spieler = (name: string, zug: string) => ({ id: name, name, gender: "f", traitsPositive: [zug], traitsNegative: [] }) as unknown as BeschwerdeTextLage["player"];

describe("Textbausteine", () => {
  it("nimmt Ungelesenes zuerst und bleibt bei gleicher Lage gleich", () => {
    const pool = [{ id: "a" }, { id: "b" }, { id: "c" }];
    let g = leeresGedaechtnis();
    const gesehen: string[] = [];
    for (let i = 0; i < 3; i++) {
      const k = waehleText(pool, g, "x")!;
      expect(waehleText(pool, g, "x")!.id).toBe(k.id);
      gesehen.push(k.id);
      g = mitGelesen(g, [k.id]);
    }
    expect(new Set(gesehen).size).toBe(3);
    expect(waehleText(pool, g, "x")!.id).toBe(gesehen[0]);
  });

  it("verwirft einen Baustein, dem ein Wert fehlt", () => {
    expect(fuelleText("Hallo {name}", {})).toBeNull();
    expect(fuelleText("Hallo {name}", { name: "Kat" })).toBe("Hallo Kat");
  });

  it("jede Lage des Gespraechs ergibt Szene, Rede, Titel, Saetze und Reaktionen", () => {
    const letzten: (BeschwerdeLetzte | null)[] = [null, "gehalt", "versprechen", "gebrochen", "nein", "lassen"];
    for (const stimme of STIMMEN)
      for (const grund of ["einsaetze", "gehalt"] as const)
        for (const stark of [true, false])
          for (const einsaetze of [0, 3])
            for (const moral of [20, 50, 80])
              for (const letzte of letzten) {
                const t = beschwerdeTexte(
                  { saat: `${stimme}${grund}${moral}${letzte}`, player: spieler("Kat", ZUG[stimme]!), vergleich: spieler("Olaf", "Cool"), grund, stark, moral, letzte, rang: 2, vergleichRang: 7, einsaetze, vergleichEinsaetze: 9, gehalt: 2, vergleichGehalt: 3.5 },
                  leeresGedaechtnis(),
                );
                expect(t.absaetze).toHaveLength(2);
                expect(t.titel).toContain("Kat");
                expect(t.absaetze.join(" ")).not.toMatch(/[{}]|undefined|\b0-mal/);
                expect(t.absaetze[1]!.length).toBeLessThan(330);
                for (const a of ["gehalt", "einsaetze", "rolle", "gebaeude", "vertrag", "nein", "lassen"] as const) expect(t.satz(a)).toBeTruthy();
                for (const a of ["gehalt", "versprechen", "nein", "lassen"] as const) expect(t.reaktion(a)?.text).toBeTruthy();
              }
  });

  it("jede Marketing-Aktion hat mehrere Fassungen ohne offene Platzhalter", () => {
    for (const aktion of ["gesicht", "familientag", "sponsorenabend", "schulen", "trikot", "derbyfest"] as const) {
      let g = leeresGedaechtnis();
      const gesehen = new Set<string>();
      for (let i = 0; i < 6; i++) {
        const t = aktionsText(aktion, { team: "Silver Soldiers", name: "Kat", gegner: "Last Ride" }, g, "s")!;
        expect(t.text).not.toMatch(/[{}]/);
        gesehen.add(t.id);
        g = mitGelesen(g, [t.id]);
      }
      expect(gesehen.size).toBe(6);
    }
  });

  it("jede Kennung ist einmalig", () => {
    const ids = [...BESCHWERDE_ABSAETZE, ...BESCHWERDE_REAKTIONEN, ...BESCHWERDE_SAETZE, ...BESCHWERDE_TITEL, ...AKTIONS_TEXTE].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
