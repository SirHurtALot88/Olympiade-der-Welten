import { describe, expect, it } from "vitest";

import { marktKaufEinstieg } from "@/app/foundation/transfermarkt-modern/tm-team";

const gebunden = { transferliste: { teamName: "Silver Soldiers", restSaisons: 1, vertragBisSaison: 1 } } as never;
const basis = { darfHandeln: true, fensterOffen: false, kannKaufen: false, vormerkenMoeglich: true, sperre: "Kein Fenster offen: Kauf zur Saisonmitte vormerkbar." };

describe("Markt: Kauf-Knöpfe je nach Vertrag", () => {
  it("bietet für Spieler unter Vertrag keine Vormerkung an, sondern das Angebot an den Klub", () => {
    const einstieg = marktKaufEinstieg({ ...basis, item: gebunden, klubVerhandlung: true });
    expect(einstieg.vormerkenMoeglich).toBe(false);
    expect(einstieg.kannKaufen).toBe(true);
    expect(einstieg.sperre).toContain("Silver Soldiers");
  });

  it("sperrt den Knopf, wenn Angebote zwischen Klubs ausgeschaltet sind", () => {
    const einstieg = marktKaufEinstieg({ ...basis, item: gebunden, klubVerhandlung: false });
    expect(einstieg).toEqual({ kannKaufen: false, vormerkenMoeglich: false, sperre: "Unter Vertrag bei Silver Soldiers: gekauft wird im Transferfenster." });
  });

  it("lässt freie Spieler und das offene Fenster unverändert", () => {
    const frei = marktKaufEinstieg({ ...basis, item: { transferliste: null } as never, klubVerhandlung: false });
    expect(frei).toEqual({ kannKaufen: false, vormerkenMoeglich: true, sperre: basis.sperre });
    const offen = marktKaufEinstieg({ ...basis, item: gebunden, klubVerhandlung: true, fensterOffen: true, kannKaufen: true, vormerkenMoeglich: false, sperre: null });
    expect(offen).toEqual({ kannKaufen: true, vormerkenMoeglich: false, sperre: null });
  });

  it("öffnet nichts für ein fremdes Team", () => {
    const einstieg = marktKaufEinstieg({ ...basis, item: gebunden, klubVerhandlung: true, darfHandeln: false, vormerkenMoeglich: false, sperre: "Dieses Team ist nur zum Ansehen freigegeben." });
    expect(einstieg).toEqual({ kannKaufen: false, vormerkenMoeglich: false, sperre: "Dieses Team ist nur zum Ansehen freigegeben." });
  });
});
