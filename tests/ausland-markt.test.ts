import { describe, expect, it } from "vitest";
import { bereiteKaeufer, bucheKauf, pruefeKaufMitSicht } from "@/lib/schatten/auslands-kern";
import { kaufRolle } from "@/lib/schatten/kauf-rolle";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { SchattenTeam } from "@/lib/schatten/schatten-typen";

const MW = [80, 78, 76, 74, 72, 70, 30, 28, 26, 24, 22, 20];
const team: SchattenTeam = {
  id: SCHATTEN_STAMM.find((s) => s.id.startsWith("AUR"))!.id,
  k: "AUR",
  liga: 1,
  kasse: 1000,
  spieler: MW.map((_, i) => ({ p: `p${i}`, g: 1, e: 3 })),
};
const mwVon = (id: string) => MW[Number(id.slice(1))];
const stamm = SCHATTEN_STAMM.find((s) => s.id === team.id)!;
const sicht = (markt: boolean, kasse = 1000) => bereiteKaeufer({ team: { ...team, kasse }, stamm, mwVon, unserBestes6: 400, bremse: "neu", einnahmenPlan: 300, markt });

describe("ausland-markt: Kauf nach Rolle", () => {
  it("Rolle: Stamm ab dem Sechstbesten, Breite ueber dem Schwaechsten, sonst keine", () => {
    expect(kaufRolle(MW, 71)).toBe("stamm");
    expect(kaufRolle(MW, 40)).toBe("breite");
    expect(kaufRolle(MW, 19)).toBeNull();
    expect(kaufRolle(MW.slice(0, 11), 19)).toBe("breite");
  });

  it("starker Klub darf einen mittleren Spieler fuer die Breite holen, ohne Stempel nicht", () => {
    expect(pruefeKaufMitSicht(sicht(false), 40, 40)).toEqual({ ok: false, grund: "passung" });
    expect(pruefeKaufMitSicht(sicht(true), 40, 40).ok).toBe(true);
  });

  it("das zugesagte Gehalt zaehlt in der Budgetpruefung", () => {
    expect(pruefeKaufMitSicht(sicht(true, 100), 40, 40, 10).ok).toBe(true);
    expect(pruefeKaufMitSicht(sicht(true, 100), 40, 40, 400).ok).toBe(false);
  });

  it("gebucht wird das zugesagte Gehalt, als fester Vertrag", () => {
    const g = bucheKauf({ team, spielerId: "neu", mw: 40, preis: 40, ersetzt: null, vertragsEnde: 3, mwVon, gehalt: 17 });
    expect(g.team.spieler.find((v) => v.p === "neu")).toEqual({ p: "neu", g: 17, e: 3, f: 1 });
  });
});
