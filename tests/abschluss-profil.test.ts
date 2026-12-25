/** Spielerprofil der Abschluss-Karte (Chris 22.12.: POW/SPE/MEN/SOC, OVR, PPs, Netz); fremde Spieler nur mit Spannen. */
import { describe, expect, it } from "vitest";

import { abschlussProfilFuer } from "@/lib/market/abschluss-profil";
import { scoutSichtFuer } from "@/lib/scouting/scout-sicht";
import { NETZ_DISZIPLIN_IDS, NETZ_GRUPPEN } from "@/lib/foundation/disziplin-netz-modell";

const ATTRIBUTE = ["power", "health", "determination", "stamina", "speed", "dexterity", "awareness", "intelligence", "will", "charisma", "spirit", "torment"];

function spielstand() {
  const werte = Object.fromEntries(NETZ_DISZIPLIN_IDS.map((id) => [id, 47]));
  const spieler = (id: string) => ({
    id,
    name: id,
    className: "Mage",
    race: "Human",
    attributeSheetStats: Object.fromEntries(ATTRIBUTE.map((a) => [a, 53])),
    disciplineRatings: werte,
    currentDisciplineValues: werte,
    coreStats: { pow: 47, spe: 47, men: 47, soc: 47 },
  });
  return {
    season: { id: "season-1", currentMatchday: 1, matchdayIds: ["matchday-1"] },
    matchdayState: { matchdayId: "matchday-1" },
    seasonState: { seasonId: "season-1", scoutSpannen: { seasonId: "season-1", ursprung: "neu", wechsel: [{ ab: null, format: "neu" }] } },
    rosters: [
      { id: "r1", teamId: "M1", playerId: "eigener" },
      { id: "r2", teamId: "K1", playerId: "fremder" },
    ],
    teams: [{ teamId: "M1", name: "M1", humanControlled: true }, { teamId: "K1", name: "K1" }],
    players: [spieler("eigener"), spieler("fremder")],
    disciplines: NETZ_DISZIPLIN_IDS.map((id, i) => ({ id, name: id, category: ["power", "speed", "mental", "social"][i % 4] })),
    logs: [],
  } as never;
}

describe("Abschluss-Profil", () => {
  it("eigener Spieler: genaue Werte fuer POW/SPE/MEN/SOC und alle acht Ecken", () => {
    const p = abschlussProfilFuer(spielstand(), "M1", "eigener")!;
    expect(p.ovrVerdeckt).toBe(false);
    expect(p.achsen.map((a) => a.id)).toEqual(["pow", "spe", "men", "soc"]);
    expect(p.achsen.map((a) => a.wert)).toEqual(Array(4).fill({ von: 47, bis: 47 }));
    expect(p.netz.map((e) => e.id)).toEqual(NETZ_GRUPPEN.map((g) => g.id));
    expect(p.netz.every((e) => e.wert?.von === 47 && e.wert.bis === 47)).toBe(true);
  });

  it("fremder Spieler: nur Spannen um den wahren Wert, OVR verdeckt", () => {
    const p = abschlussProfilFuer(spielstand(), "M1", "fremder")!;
    expect(p.ovrVerdeckt).toBe(true);
    for (const { wert } of p.achsen) {
      expect(wert!.bis).toBeGreaterThan(wert!.von);
      expect(wert!.von).toBeLessThanOrEqual(47);
      expect(wert!.bis).toBeGreaterThanOrEqual(47);
    }
    for (const { wert } of p.netz) expect(wert!.bis).toBeGreaterThan(wert!.von);
  });

  it("POW/SPE/MEN/SOC sind der Disziplin-Schnitt und werden nicht auf die Stärke-Skala gestreckt", () => {
    const gs = spielstand() as unknown as { seasonState: Record<string, unknown> };
    gs.seasonState.staerkeAnker = { gemessenIn: "season-1", median: 40, best: 80, anzahl: 100 };
    const p = abschlussProfilFuer(gs as never, "M1", "eigener")!;
    // Die Stärke ist gestreckt (Attribute 53), die vier Bereiche bleiben beim Schnitt der fünf Disziplinen (47).
    expect(p.staerke!.von).toBeGreaterThan(53);
    expect(p.achsen.map((a) => a.wert!.von)).toEqual(Array(4).fill(47));
  });

  it("Nebel: die Spanne der Attribut-Kästen liegt um den Attribut-Schnitt, die Kartenspanne um den Disziplin-Schnitt", () => {
    const gs = spielstand() as unknown as { players: Array<{ attributeSheetStats: Record<string, number>; coreStats: Record<string, number> }> };
    const fremder = gs.players[1]!;
    fremder.attributeSheetStats = Object.fromEntries(ATTRIBUTE.map((a) => [a, 90]));
    fremder.coreStats = { pow: 20, spe: 20, men: 20, soc: 20 };
    const sicht = scoutSichtFuer(gs as never, "M1", fremder as never);
    expect(sicht.attributAchsen.pow!.von).toBeLessThanOrEqual(90);
    expect(sicht.attributAchsen.pow!.bis).toBeGreaterThanOrEqual(90);
    expect(sicht.achsen.pow!.von).toBeLessThanOrEqual(20);
    expect(sicht.achsen.pow!.bis).toBeGreaterThanOrEqual(20);
  });
});
