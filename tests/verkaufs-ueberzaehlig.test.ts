/**
 * VERKAUFSWEGE: wer selbst anbietet, bekommt keinen Abschlag nur weil der Spieler ueberzaehlig ist (ausser Geldnot).
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { abgabedruckImKader, abloeseFuer, angebotenOhneDruck } from "@/lib/market/abloese-modell";

/** Ein Klub mit 20 Spielern: der schwaechste ist sicher ueberzaehlig. */
function spielstand(opts: { mensch: boolean; kasse: number; vermittler?: boolean }) {
  const basis = createFreshSeasonOneGameState();
  const teamId = basis.teams[0]!.teamId;
  const spieler = [...basis.players].filter((p) => p.marketValue > 0).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (a.id < b.id ? -1 : 1)).slice(0, 20);
  const rosters = spieler.map((p) => ({ id: `r-${p.id}`, teamId, playerId: p.id, salary: 2, upkeep: 0, contractLength: 3, purchasePrice: p.marketValue, currentValue: p.marketValue })) as unknown as GameState["rosters"];
  const stempel = { seasonId: basis.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
  const schwach = rosters[rosters.length - 1]!;
  const gs = {
    ...basis,
    rosters,
    teams: basis.teams.map((t) => (t.teamId === teamId ? { ...t, cash: opts.kasse, humanControlled: opts.mensch } : t)),
    seasonState: {
      ...basis.seasonState,
      teamControlSettings: {},
      normalPreis: stempel,
      verkaufsWege: { ...stempel, saat: 3 },
      verkaufVormerkungen: opts.vermittler ? [{ id: "v", teamId, activePlayerId: schwach.id, playerId: schwach.playerId, vermittler: { quelle: "ki" } }] : [],
    },
  } as unknown as GameState;
  return { gs, eintrag: schwach, spieler: spieler[spieler.length - 1]! };
}

const druckFaktor = (s: ReturnType<typeof spielstand>) => abloeseFuer(s.gs, s.spieler, s.eintrag, { ohneStempel: true })!.faktoren.abgabedruck;

describe("Ueberzaehlig beim Selbstanbieten", () => {
  it("Spieler eines Menschen: kein Abschlag, obwohl ueberzaehlig", () => {
    const s = spielstand({ mensch: true, kasse: 100 });
    expect(abgabedruckImKader(s.gs, s.spieler, s.eintrag)).toBeGreaterThan(0);
    expect(angebotenOhneDruck(s.gs, s.eintrag)).toBe(true);
    expect(druckFaktor(s)).toBe(1);
  });
  it("Geldnot: der Abschlag bleibt", () => {
    const s = spielstand({ mensch: true, kasse: -5 });
    expect(angebotenOhneDruck(s.gs, s.eintrag)).toBe(false);
    expect(druckFaktor(s)).toBeLessThan(1);
  });
  it("KI-Klub ohne Auftrag wie bisher, mit Vermittler-Auftrag ohne Abschlag", () => {
    expect(druckFaktor(spielstand({ mensch: false, kasse: 100 }))).toBeLessThan(1);
    expect(druckFaktor(spielstand({ mensch: false, kasse: 100, vermittler: true }))).toBe(1);
  });
});
