import { afterEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { FORMKARTEN_ECHT_DISCIPLINE_IDS } from "@/lib/battle/formkarten-echt-disziplinen";
import { buildArenaAufstellung } from "@/lib/foundation/battle-arena/arena-aufstellung-adapter";
import {
  KAPITAEN_ARENA_FAKTOR,
  kapitaenArenaAktiv,
  kapitaenZuschlag,
  stempleKapitaenBeimAnlegen,
  stempleKapitaenNachLaden,
} from "@/lib/resolve/kapitaen-regel";

/**
 * KAPITAEN IN DER ARENA (Chris 28.11.: „conan hatte captain, der captain wurde nicht eingerechnet“). Der Motor kannte den Captain nicht;
 * jetzt reist er als kalibrierter Zuschlag (`KAPITAEN_ARENA_FAKTOR` x Disziplin-Eignung, Ziel: Beitrag etwa 1,5-fach wie `captainMultiplier`
 * der Legacy-Wertung) im Formkanal des Aufstellungseintrags — in JEDER Disziplin mit gespielter Karte, aber nur mit dem Saison-Stempel
 * `seasonState.kapitaenRegel` "an" (neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten Saisonwechsel, Rueckweg OLY_KAPITAEN_ARENA=aus).
 */
function spielstand(disciplineId: string, captainId: string | null, regel: "an" | "aus" | null = "an") {
  const spieler = ["a", "b"].map((id) => ({ id, name: `Name ${id}`, className: undefined, disciplineRatings: { [disciplineId]: id === "a" ? 86 : 32 } }));
  return {
    players: spieler,
    rosters: spieler.map((s) => ({ id: `roster-${s.id}`, teamId: "t1", playerId: s.id })),
    disciplines: [{ id: disciplineId, name: disciplineId, category: "mental" }],
    seasonState: {
      seasonId: "season-1",
      ...(regel ? { kapitaenRegel: { seasonId: "season-1", regel } } : {}),
      formCards: [],
      formCardPlans: [],
      lineupDrafts: [
        {
          lineupId: "l1",
          saveId: "s1",
          seasonId: "season-1",
          matchdayId: "md-1",
          teamId: "t1",
          status: "draft",
          entries: spieler.map((s, i) => ({
            disciplineId,
            disciplineSide: "d1",
            slotIndex: i,
            playerId: s.id,
            activePlayerId: `roster-${s.id}`,
            isCaptain: s.id === captainId,
          })),
        },
      ],
    },
  } as unknown as GameState;
}

afterEach(() => {
  delete process.env.OLY_KAPITAEN_ARENA;
});

describe("Kapitaen in der Arena-Aufstellung", () => {
  it("Zuschlag = Faktor x Eignung, ohne Eignung 0, Faktor klar unter dem alten Entwurf (0,5)", () => {
    expect(KAPITAEN_ARENA_FAKTOR).toBeGreaterThan(0);
    expect(KAPITAEN_ARENA_FAKTOR).toBeLessThan(0.5);
    expect(kapitaenZuschlag(86)).toBeCloseTo(86 * KAPITAEN_ARENA_FAKTOR, 0);
    expect(kapitaenZuschlag(null)).toBe(0);
    expect(kapitaenZuschlag(-3)).toBe(0);
  });

  it.each(["speed-schach", "time-trial", "basketball"])("%s: nur der Captain bekommt den Zuschlag, der andere bleibt bei Form 0", (disciplineId) => {
    expect(FORMKARTEN_ECHT_DISCIPLINE_IDS.has(disciplineId)).toBe(true);
    const a = buildArenaAufstellung(spielstand(disciplineId, "a"), "t1", "md-1");
    expect(a["Name a"]!.form).toBe(kapitaenZuschlag(86, disciplineId));
    expect(a["Name b"]!.form).toBe(0);
  });

  it("ohne Captain bleibt alles beim Alten", () => {
    const a = buildArenaAufstellung(spielstand("speed-schach", null), "t1", "md-1");
    expect(a["Name a"]!.form).toBe(0);
    expect(a["Name b"]!.form).toBe(0);
  });

  it("Stempel 'aus' oder fehlender Stempel: der Captain wirkt nicht (alte Regel)", () => {
    for (const regel of ["aus", null] as const) {
      const a = buildArenaAufstellung(spielstand("speed-schach", "a", regel), "t1", "md-1");
      expect(a["Name a"]!.form).toBe(0);
    }
  });

  it("Notbremse OLY_KAPITAEN_ARENA=aus-sofort schaltet auch einen Stempel 'an' ab", () => {
    process.env.OLY_KAPITAEN_ARENA = "aus-sofort";
    const a = buildArenaAufstellung(spielstand("speed-schach", "a"), "t1", "md-1");
    expect(a["Name a"]!.form).toBe(0);
  });
});

describe("Kapitaen-Regel: Stempel", () => {
  const basis = { season: { id: "season-1" }, seasonState: { seasonId: "season-1" }, teams: [] } as unknown as GameState;

  it("neues Spiel: 'an'; Rueckweg OLY_KAPITAEN_ARENA=aus: 'aus'", () => {
    expect(kapitaenArenaAktiv(stempleKapitaenBeimAnlegen(basis))).toBe(true);
    process.env.OLY_KAPITAEN_ARENA = "aus";
    expect(kapitaenArenaAktiv(stempleKapitaenBeimAnlegen(basis))).toBe(false);
  });

  it("laufender Spielstand ohne Stempel: 'aus' bis zum Saisonwechsel; ein Stempel einer anderen Saison zaehlt nicht", () => {
    const geladen = stempleKapitaenNachLaden(basis);
    expect(geladen.seasonState.kapitaenRegel).toEqual({ seasonId: "season-1", regel: "aus" });
    expect(kapitaenArenaAktiv(geladen)).toBe(false);
    const andere = { ...basis, seasonState: { seasonId: "season-2", kapitaenRegel: { seasonId: "season-1", regel: "an" as const } } } as unknown as GameState;
    expect(kapitaenArenaAktiv(andere)).toBe(false);
  });
});
