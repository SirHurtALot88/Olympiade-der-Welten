import { describe, expect, it } from "vitest";

import { antwortHinweis, antwortTitel, strafeErklaerung, type KartenLage } from "@/app/foundation/gespraech/karten-modell";
import type { Player } from "@/lib/data/olyDataTypes";

const spieler = (gender: string) => ({ id: "p", name: "Test", gender }) as unknown as Player;
const lage: KartenLage = { art: "rot", strafeCent: 50, frueher: 4, kartenSaison: 5, strafenSaisonCent: 80, gehalt: 1.7, gesperrt: true, moral: 24, gebucht: "klub" };

describe("Karten-Gespräch, Anzeige", () => {
  it("nimmt das richtige Pronomen", () => {
    expect(antwortTitel("selbst", spieler("f"))).toBe("Sie zahlt selbst");
    expect(antwortTitel("selbst", spieler("m"))).toBe("Er zahlt selbst");
    expect(antwortHinweis("selbst", spieler("f"), 50)).toContain("ihrem Gehalt");
  });

  it("erklärt die Strafe mit Aufschlag", () => {
    const text = strafeErklaerung(lage).join(" | ");
    expect(text).toContain("4 Karten davor");
    expect(text).toContain("×3");
    expect(text).toContain("Zusammen 6 Spieltagslöhne = 0,5 C");
  });
});
