import { describe, expect, it } from "vitest";
import {
  angebotsGehaltBeimWechsel,
  mindestGehaltBeimWechsel,
  spielerStimmtWechselZu,
  wechselAusnahme,
  wechselAusnahmeAusSpielstand,
} from "@/lib/market/spieler-zustimmung";

describe("Spieler-Zustimmung beim Wechsel", () => {
  it("sagt nur ja, wenn er mindestens 15 % mehr verdient", () => {
    expect(mindestGehaltBeimWechsel(20)).toBe(23);
    expect(spielerStimmtWechselZu({ gehaltNeu: 22.9, gehaltJetzt: 20 })).toBe(false);
    expect(spielerStimmtWechselZu({ gehaltNeu: 23, gehaltJetzt: 20 })).toBe(true);
    expect(spielerStimmtWechselZu({ gehaltNeu: 40, gehaltJetzt: 20 })).toBe(true);
  });

  it("der Klub legt sein übliches Gehalt vor, mindestens aber das Ja-Gehalt", () => {
    expect(angebotsGehaltBeimWechsel({ ueblich: 18, gehaltJetzt: 26.4 })).toBe(30.36);
    expect(angebotsGehaltBeimWechsel({ ueblich: 40, gehaltJetzt: 26.4 })).toBe(40);
    expect(angebotsGehaltBeimWechsel({ ueblich: 18, gehaltJetzt: 26.4, ausnahme: "unzufrieden" })).toBe(18);
  });

  it("Ausnahmen: überhöhter Vertrag, unzufrieden, kaum Einsätze; sonst keine", () => {
    expect(wechselAusnahme({ gehaltJetzt: 9, mw: 20 })).toBe("ueberteuert");
    expect(wechselAusnahme({ gehaltJetzt: 4, mw: 20, moral: 35 })).toBe("unzufrieden");
    expect(wechselAusnahme({ gehaltJetzt: 4, mw: 20, moral: 60, einsaetze: 1, gebuchteSpieltage: 10 })).toBe("kaum_einsaetze");
    expect(wechselAusnahme({ gehaltJetzt: 4, mw: 20, moral: 60, einsaetze: 0, gebuchteSpieltage: 2 })).toBeNull();
    expect(wechselAusnahme({ gehaltJetzt: 4, mw: 20, moral: 60, einsaetze: 8, gebuchteSpieltage: 10 })).toBeNull();
    expect(wechselAusnahme({ gehaltJetzt: 4, mw: 20 })).toBeNull();
  });

  it("aus dem Spielstand zählen nur Einsätze der laufenden Saison", () => {
    const gs = {
      season: { id: "season-2" },
      playerMoraleState: [{ playerId: "p", teamId: "T", morale: 70 }],
      playerFormState: [{ playerId: "p", lastSeasonId: "season-1", appearances: 0 }],
    } as never;
    expect(wechselAusnahmeAusSpielstand(gs, { playerId: "p", teamId: "T", gehaltJetzt: 4, mw: 20, gebuchteSpieltage: 10 })).toBeNull();
  });
});
