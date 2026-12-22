import { describe, expect, it } from "vitest";

import type { TransfermarktFreeAgentItem } from "@/lib/market/transfermarkt-read-service";
import { baueSpielerSicht } from "@/lib/market/transfermarkt-sicht";
import { stufenKlasseFuerSichtWert } from "@/lib/foundation/stufen-farbe";

/** Markt unter den Scouting-Spannen (Chris, 22.12.): Zahlen statt Noten F bis S+, Farbe nach der Mitte. */
const eintrag = {
  playerId: "p-1",
  name: "Test",
  scoutingLevel: 1,
  powerRating: "A",
  healthRating: "A",
  scoutSpannen: {
    stufe: 1,
    wissen: { health: "bereich" },
    disziplinen: { tdm: { von: 30, bis: 60, exakt: false } },
    staerke: null,
    potenzial: null,
    achsen: { pow: { von: 50, bis: 70, exakt: false } },
    attribute: { health: { von: 62, bis: 82, exakt: false } },
  },
} as unknown as TransfermarktFreeAgentItem;

describe("Markt-Sicht unter den Scouting-Spannen", () => {
  const sicht = baueSpielerSicht(eintrag);

  it("zeigt Attribute und Achsen als Zahlen-Spannen, Unbekanntes bleibt verdeckt", () => {
    expect(sicht.attribute.health?.anzeige).toBe("62–82");
    expect(sicht.attribute.power?.anzeige ?? null).toBeNull();
    expect(sicht.achsen.pow.anzeige).toBe("50–70");
    for (const attribut of Object.values(sicht.attribute)) expect(attribut.anzeige ?? "").not.toMatch(/[A-FS]/);
  });

  it("färbt die Eignung nach der Mitte: 30–60 wie eine 45", () => {
    const schwellen = { tdm: [30, 45, 60, 80] } as never;
    const spanne = sicht.disziplinen.tdm!;
    expect(spanne.schaetzung).toBe(45);
    expect(stufenKlasseFuerSichtWert(spanne, "tdm", schwellen)).toBe(stufenKlasseFuerSichtWert({ von: 45 }, "tdm", schwellen));
    expect(stufenKlasseFuerSichtWert(spanne, "tdm", schwellen)).not.toBe(stufenKlasseFuerSichtWert({ von: 30 }, "tdm", schwellen));
  });
});
