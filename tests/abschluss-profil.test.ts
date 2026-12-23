/** Spielerprofil der Abschluss-Karte (Chris 22.12.: POW/SPE/MEN/SOC, OVR, PPs, Netz); fremde Spieler nur mit Spannen. */
import { describe, expect, it } from "vitest";

import { abschlussProfilFuer } from "@/lib/market/abschluss-profil";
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
    disciplines: NETZ_DISZIPLIN_IDS.map((id) => ({ id, name: id, category: "power" })),
    logs: [],
  } as never;
}

describe("Abschluss-Profil", () => {
  it("eigener Spieler: genaue Werte fuer POW/SPE/MEN/SOC und alle acht Ecken", () => {
    const p = abschlussProfilFuer(spielstand(), "M1", "eigener")!;
    expect(p.ovrVerdeckt).toBe(false);
    expect(p.achsen.map((a) => a.id)).toEqual(["pow", "spe", "men", "soc"]);
    expect(p.achsen.map((a) => a.wert)).toEqual(Array(4).fill({ von: 53, bis: 53 }));
    expect(p.netz.map((e) => e.id)).toEqual(NETZ_GRUPPEN.map((g) => g.id));
    expect(p.netz.every((e) => e.wert?.von === 47 && e.wert.bis === 47)).toBe(true);
  });

  it("fremder Spieler: nur Spannen um den wahren Wert, OVR verdeckt", () => {
    const p = abschlussProfilFuer(spielstand(), "M1", "fremder")!;
    expect(p.ovrVerdeckt).toBe(true);
    for (const { wert } of p.achsen) {
      expect(wert!.bis).toBeGreaterThan(wert!.von);
      expect(wert!.von).toBeLessThanOrEqual(53);
      expect(wert!.bis).toBeGreaterThanOrEqual(53);
    }
    for (const { wert } of p.netz) expect(wert!.bis).toBeGreaterThan(wert!.von);
  });

  it("POW/SPE/MEN/SOC stehen auf derselben Skala wie die Staerke", () => {
    const gs = spielstand() as unknown as { seasonState: Record<string, unknown> };
    gs.seasonState.staerkeAnker = { gemessenIn: "season-1", median: 40, best: 80, anzahl: 100 };
    const p = abschlussProfilFuer(gs as never, "M1", "eigener")!;
    // Alle zwoelf Attribute gleich: Staerke und jeder Bereich muessen dieselbe Zahl zeigen (gestreckt, nicht roh 53).
    expect(p.staerke!.von).toBeGreaterThan(53);
    expect(p.achsen.map((a) => a.wert!.von)).toEqual(Array(4).fill(p.staerke!.von));
  });
});
