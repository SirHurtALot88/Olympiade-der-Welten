import { describe, expect, it } from "vitest";

import {
  bestandsRollen,
  besetzeDisziplin,
  hatEigeneBesetzung,
  reihumPlan,
  rollenAnzeigeZeilen,
  rollenTabelle,
  weiseRollenZu,
  wellenPlan,
  wellenPlanFuer,
  type BesetzungSpieler,
} from "@/lib/lineups/besetzung-rollen";
import { officialDisciplineWeightOrder, playerGeneratorAttributeKeys } from "@/lib/player-generator/official-discipline-weights";

function spieler(id: string, werte: BesetzungSpieler["werte"]): BesetzungSpieler {
  return { id, werte };
}

describe("Besetzung 2 bis 6: Rollentabelle", () => {
  it("liefert fuer alle 20 Disziplinen und jede Teamgroesse 2 bis 6 genau einen Eintrag je Slot mit Aufgabe und Neigung", () => {
    for (const disziplin of officialDisciplineWeightOrder) {
      for (let k = 2; k <= 6; k += 1) {
        const tabelle = rollenTabelle(disziplin, k);
        expect(tabelle).toHaveLength(k);
        tabelle.forEach((rolle, index) => {
          expect(rolle.slot).toBe(index);
          expect(rolle.rolle.length).toBeGreaterThan(0);
          expect(rolle.aufgabeText.length).toBeGreaterThan(0);
          expect(rolle.neigungAttribute.length).toBeGreaterThan(0);
          for (const attribut of rolle.neigungAttribute) expect(playerGeneratorAttributeKeys).toContain(attribut);
        });
      }
    }
  });

  it("nimmt je Groesse eine Rolle dazu (Grundtabelle) und weist ungueltige Groessen ab", () => {
    expect(rollenTabelle("tdm", 2).map((r) => r.rolle)).toEqual(["anfuehrer", "stuetze"]);
    expect(rollenTabelle("tdm", 6).slice(0, 2).map((r) => r.rolle)).toEqual(["anfuehrer", "stuetze"]);
    expect(() => rollenTabelle("tdm", 1)).toThrow(RangeError);
    expect(() => rollenTabelle("tdm", 7)).toThrow(RangeError);
    expect(() => rollenTabelle("tdm", 3.5)).toThrow(RangeError);
  });

  it("Schach A, B, C folgen der Besetzungstabelle des Docs", () => {
    const rollen = (k: number, v?: string) => rollenTabelle("speed-schach", k, v).map((r) => r.rolle);
    expect(rollen(2)).toEqual(["zieher", "waechter"]);
    expect(rollen(3)).toEqual(["zieher", "waechter", "ablenker"]);
    expect(rollen(4)).toEqual(["zieher", "waechter", "ablenker", "zieher"]);
    expect(rollen(6)).toEqual(["zieher", "waechter", "ablenker", "zieher", "waechter", "ablenker"]);
    expect(rollen(2, "beratung")).toEqual(["kapitaen", "berater"]);
    expect(rollen(4, "beratung")).toEqual(["kapitaen", "berater", "berater", "ablenker"]);
    expect(rollen(5, "beratung")).toEqual(["kapitaen", "berater", "berater", "ablenker", "waechter"]);
    expect(rollen(6, "beratung")).toEqual(["kapitaen", "berater", "berater", "ablenker", "waechter", "berater"]);
    expect(rollen(5, "brettduelle")).toEqual(Array(5).fill("brettspieler"));
    expect(rollenTabelle("schach", 3)).toEqual(rollenTabelle("speed-schach", 3));
  });

  it("I-Spy folgt dem Pool-Doc (k=2 ohne Zweitplatz)", () => {
    const rollen = (k: number) => rollenTabelle("i-spy", k).map((r) => r.rolle);
    expect(rollen(2)).toEqual(["loeser", "wache"]);
    expect(rollen(3)).toEqual(["loeser", "zweitplatz", "wache"]);
    expect(rollen(6)).toEqual(["loeser", "zweitplatz", "wache", "spaeher", "traeger", "begleitschutz"]);
  });

  it("faellt fuer Disziplinen ohne belegte Tabelle auf die Grundtabelle zurueck", () => {
    expect(hatEigeneBesetzung("speed-schach")).toBe(true);
    expect(hatEigeneBesetzung("i-spy")).toBe(true);
    expect(hatEigeneBesetzung("hockey")).toBe(false);
    expect(hatEigeneBesetzung("speed-schach", "gibtsnicht")).toBe(false);
    expect(rollenTabelle("speed-schach", 4, "gibtsnicht")).toEqual(rollenTabelle("hockey", 4));
  });

  it("liest die vorhandenen Slot-Rollen in derselben Form, ohne sie zu veraendern", () => {
    const tabelle = bestandsRollen("battlefield", 3);
    expect(tabelle).toHaveLength(3);
    expect(tabelle?.[0].neigungAttribute.length).toBeGreaterThan(0);
    expect(bestandsRollen("gibtsnicht", 3)).toBeNull();
  });
});

describe("Besetzung 2 bis 6: Zuordnung nach Neigung", () => {
  const basis = Object.fromEntries(playerGeneratorAttributeKeys.map((k) => [k, 50]));

  it("setzt jeden Spieler genau einmal und besetzt jeden Slot", () => {
    for (let k = 2; k <= 6; k += 1) {
      const liste = Array.from({ length: k }, (_, i) => spieler(`s${i}`, { ...basis, power: 40 + i * 3 }));
      const zuweisung = besetzeDisziplin("hockey", liste);
      expect(zuweisung.map((z) => z.slot)).toEqual(Array.from({ length: k }, (_, i) => i));
      expect(new Set(zuweisung.map((z) => z.spielerId)).size).toBe(k);
    }
  });

  it("gibt dem Spieler mit der staerksten Neigung die Rolle", () => {
    const tabelle = rollenTabelle("speed-schach", 3);
    const liste = [
      spieler("kaempfer", { ...basis, torment: 90 }),
      spieler("kopf", { ...basis, intelligence: 90, awareness: 80 }),
      spieler("fingerfertig", { ...basis, dexterity: 90, will: 80 }),
    ];
    const zuweisung = weiseRollenZu(liste, tabelle);
    expect(zuweisung.map((z) => [z.rolle, z.spielerId])).toEqual([
      ["zieher", "kopf"],
      ["waechter", "fingerfertig"],
      ["ablenker", "kaempfer"],
    ]);
  });

  it("ist deterministisch und unabhaengig von Zufall; Gleichstand geht nach Reihenfolge", () => {
    const liste = [spieler("a", basis), spieler("b", basis), spieler("c", basis)];
    const tabelle = rollenTabelle("tdm", 3);
    const erste = weiseRollenZu(liste, tabelle);
    expect(weiseRollenZu(liste, tabelle)).toEqual(erste);
    expect(erste.map((z) => z.spielerId)).toEqual(["a", "b", "c"]);
  });

  it("kommt mit fehlenden Werten zurecht und verlangt gleich viele Spieler wie Rollen", () => {
    const tabelle = rollenTabelle("tdm", 2);
    expect(weiseRollenZu([spieler("x", {}), spieler("y", { will: null })], tabelle)).toHaveLength(2);
    expect(() => weiseRollenZu([spieler("x", {})], tabelle)).toThrow(RangeError);
  });
});

describe("Besetzung 2 bis 6: Wellen und Reihen", () => {
  it("teilt Slots in Wellen, die letzte darf kleiner sein", () => {
    expect(wellenPlan(2, 2)).toEqual([[0, 1]]);
    expect(wellenPlan(3, 2)).toEqual([[0, 1], [2]]);
    expect(wellenPlan(5, 2)).toEqual([[0, 1], [2, 3], [4]]);
    expect(wellenPlan(6, 2)).toEqual([[0, 1], [2, 3], [4, 5]]);
    expect(wellenPlan(4, 6)).toEqual([[0, 1, 2, 3]]);
    expect(() => wellenPlan(4, 0)).toThrow(RangeError);
    expect(() => wellenPlan(7, 2)).toThrow(RangeError);
  });

  it("kennt die belegten Wellengroessen (Takeshi, Schach C)", () => {
    expect(wellenPlanFuer("takeshis-castle", 6)).toEqual([[0, 1], [2, 3], [4, 5]]);
    expect(wellenPlanFuer("speed-schach", 5, "brettduelle")).toEqual([[0, 1], [2, 3], [4]]);
    expect(wellenPlanFuer("speed-schach", 5)).toBeNull();
    expect(wellenPlanFuer("hockey", 5)).toBeNull();
  });

  it("laeuft reihum (Staffel mit zwoelf Runden)", () => {
    const zaehle = (k: number) => {
      const plan = reihumPlan(k, 12);
      return Array.from({ length: k }, (_, slot) => plan.filter((s) => s === slot).length);
    };
    expect(zaehle(2)).toEqual([6, 6]);
    expect(zaehle(6)).toEqual([2, 2, 2, 2, 2, 2]);
    expect(zaehle(5)).toEqual([3, 3, 2, 2, 2]);
  });
});

describe("Besetzung 2 bis 6: Anzeige", () => {
  it("liefert eine Zeile je Slot mit Neigung", () => {
    const zeilen = rollenAnzeigeZeilen(rollenTabelle("speed-schach", 2));
    expect(zeilen).toHaveLength(2);
    expect(zeilen[0]).toBe("1 · Zieher: Wählt den Zug und zieht die Steine auf dem Podest. (Neigung: Intelligence, Awareness)");
  });
});
