import { describe, expect, it } from "vitest";
import { forderungAnzeige, teamAnzeige, vertragAnzeige } from "@/app/foundation/transfermarkt-modern/tm-team";

const gelistet = {
  teamId: "D-P",
  teamName: "Death Peaches",
  teamKuerzel: "DEP",
  land: null,
  wunschpreis: null,
  activePlayerId: "a1",
  seit: null,
  quelle: "ki" as const,
  grund: null,
  richtpreis: 12.4,
  marktwert: 20,
  schnaeppchen: 0.62,
  restSaisons: 0.5,
  vertragBisSaison: 3,
  hover: "Hover.",
};

describe("Team und Ablöseforderung im Markt", () => {
  it("Vereinslose: Team = vereinslos, Forderung = Marktwert (heutiger Kaufpreis)", () => {
    const item = { marketValue: 20, transferliste: null };
    expect(teamAnzeige(item)).toMatchObject({ art: "vereinslos", text: "vereinslos" });
    const f = forderungAnzeige(item);
    expect(f.betrag).toBe(20);
    expect(f.sortWert).toBe(20);
    expect(f.hover).toContain("Marktwert");
  });

  it("Gelistete: Teamname, Forderung = Richtpreis, Marktwert im Hover", () => {
    const item = { marketValue: 20, transferliste: gelistet };
    expect(teamAnzeige(item)).toMatchObject({ art: "team", text: "Death Peaches", teamId: "D-P" });
    const f = forderungAnzeige(item);
    expect(f.betrag).toBe(12.4);
    expect(f.hover).toContain("Marktwert");
    expect(f.hover).toContain("12,4");
  });

  it("Ablösefrei (Vertrag läuft aus): kein Betrag, sortiert als 0", () => {
    const f = forderungAnzeige({ marketValue: 20, transferliste: { ...gelistet, richtpreis: 0, schnaeppchen: null } });
    expect(f.betrag).toBeNull();
    expect(f.text).toBe("ablösefrei");
    expect(f.sortWert).toBe(0);
  });

  it("Handgeld: Forderung bleibt die Ablöse, Gesamtsumme und Hover führen das Handgeld", () => {
    const hg = { betrag: 6, hover: "Handgeld: 40 % des Jahresgehalts." };
    const frei = forderungAnzeige({ marketValue: 20, transferliste: null, handgeldRichtwert: hg });
    expect(frei.betrag).toBe(20);
    expect(frei.handgeld).toBe(6);
    expect(frei.gesamt).toBe(26);
    expect(frei.hover).toContain("Handgeld");
    const gel = forderungAnzeige({ marketValue: 20, transferliste: gelistet, handgeldRichtwert: hg });
    expect(gel.gesamt).toBe(18.4);
    expect(forderungAnzeige({ marketValue: 20, transferliste: null }).handgeld).toBe(0);
  });

  it("Restlaufzeit: Gelistete zeigen „bis einschl. SN“, im letzten Jahr als „läuft aus“, Vereinslose ein eigenes Zeichen", () => {
    const lang = vertragAnzeige({ transferliste: { ...gelistet, restSaisons: 2.4, vertragBisSaison: 4 } });
    expect(lang).toMatchObject({ art: "laufend", kurz: "bis einschl. S4", lang: "bis einschl. S4", bisSaison: 4, letztesJahr: false });
    expect(lang.hover).toContain("bis einschl. S4");
    const aus = vertragAnzeige({ transferliste: gelistet });
    expect(aus).toMatchObject({ bisSaison: 3, letztesJahr: true });
    expect(aus.hover).toContain("letztes Vertragsjahr");
    const frei = vertragAnzeige({ transferliste: null });
    expect(frei).toMatchObject({ art: "vereinslos", kurz: "○ kein Vertrag", bisSaison: null });
  });
});
