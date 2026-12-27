import { describe, expect, it } from "vitest";

import { managerCharakterFuer } from "@/lib/ai/manager-charakter";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { baueGegnerVorschau, vorschauUrteil } from "@/lib/foundation/start-kalender/gegner-vorschau";
import { stempleKiDuellNeuesSpiel } from "@/lib/resolve/ki-duell";
import { getOpponentOf } from "@/lib/season/season-fixture-schedule";

/** Gegnervorschau auf der Startseite (27.12.): Namen aus derselben Schätzung wie die Taktik-Seite, Star nur vom Tagesgegner. */
const gs = createSingleplayerGameState();
const matchdayId = gs.season.matchdayIds[0]!;
const eigen = gs.seasonState.schedule!.find((f) => f.matchdayId === matchdayId)!.homeTeamId;
const gegner = getOpponentOf(gs, eigen, matchdayId)!;
const kaderVon = (teamId: string) => new Set(gs.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));

function gutGescoutet(state: GameState): GameState {
  return {
    ...state,
    seasonState: {
      ...state.seasonState,
      teamFacilities: {
        ...(state.seasonState.teamFacilities ?? {}),
        [eigen]: { facilities: { scouting_office: { level: 5, enabled: true, conditionPct: 100 } } },
      } as unknown as GameState["seasonState"]["teamFacilities"],
    },
  };
}

describe("Gegnervorschau", () => {
  it("Urteil: erst ab drei Plätzen Abstand, Rang 1 ist der beste", () => {
    expect(vorschauUrteil(4, 7)).toBe("chance");
    expect(vorschauUrteil(19, 9)).toBe("gefahr");
    expect(vorschauUrteil(5, 7)).toBe("offen");
    expect(vorschauUrteil(null, 7)).toBeNull();
  });

  it("nennt den Gegner, seine erwarteten Spieler und einen Star aus seinem Kader", () => {
    const v = baueGegnerVorschau({ gameState: gutGescoutet(gs), teamId: eigen, matchdayId })!;
    expect(v.gegnerTeamId).toBe(gegner);
    const namen = v.disziplinen.flatMap((d) => d.namen);
    expect(namen.length).toBeGreaterThan(0);
    for (const n of namen) expect(kaderVon(gegner).has(n.playerId)).toBe(true);
    expect(v.star && kaderVon(gegner).has(v.star.playerId)).toBe(true);
  });

  it("Star ist, wer in seiner Disziplin im Liga-Vergleich am weitesten vorne steht, nicht wer die höchste Zahl hat", () => {
    const v = baueGegnerVorschau({ gameState: gutGescoutet(gs), teamId: eigen, matchdayId })!;
    const [erste, zweite] = v.disziplinen;
    const spitze = erste!.namen[0]!;
    // In Disziplin 1 sind alle anderen viel stärker: dort steht niemand vom Gegner mehr vorne, obwohl seine Zahl gleich bleibt.
    const stark: GameState = {
      ...gs,
      players: gs.players.map((p) => (kaderVon(gegner).has(p.id) ? p : { ...p, disciplineRatings: { ...p.disciplineRatings, [erste!.disciplineId]: 999 } })),
    };
    const w = baueGegnerVorschau({ gameState: gutGescoutet(stark), teamId: eigen, matchdayId })!;
    expect(spitze).toBeTruthy();
    expect(w.star!.disziplinName).toBe(zweite!.name);
    expect(w.star!.ligaPlatz).toBeGreaterThanOrEqual(1);
  });

  it("Manager-Zeile nur mit der Regel `kiDuell` und nur bei KI-Gegnern", () => {
    const ohne = baueGegnerVorschau({ gameState: gs, teamId: eigen, matchdayId })!;
    expect(ohne.manager).toBeNull();
    const neu = stempleKiDuellNeuesSpiel(gs);
    expect(baueGegnerVorschau({ gameState: neu, teamId: eigen, matchdayId })!.manager).toBe(managerCharakterFuer(neu, gegner));
    const mitspieler: GameState = { ...neu, teams: neu.teams.map((t) => (t.teamId === gegner ? { ...t, humanControlled: true } : t)), seasonState: { ...neu.seasonState, teamControlSettings: {} } };
    expect(baueGegnerVorschau({ gameState: mitspieler, teamId: eigen, matchdayId })!.manager).toBeNull();
  });

  it("Verletzte des Gegners stehen unter „verletzt“ und nicht in der erwarteten Aufstellung", () => {
    const vorher = baueGegnerVorschau({ gameState: gutGescoutet(gs), teamId: eigen, matchdayId })!;
    const star = vorher.star!.playerId;
    const krank = gutGescoutet({
      ...gs,
      matchdayState: { ...gs.matchdayState, matchdayId },
      seasonState: { ...gs.seasonState, playerAvailabilityState: [{ playerId: star, injuryStatus: "injured" }] as GameState["seasonState"]["playerAvailabilityState"] },
    });
    const v = baueGegnerVorschau({ gameState: krank, teamId: eigen, matchdayId })!;
    expect(v.verletzte.map((x) => x.playerId)).toContain(star);
    expect(v.disziplinen.flatMap((d) => d.namen.map((n) => n.playerId))).not.toContain(star);
  });

  it("Vierergruppe: je Gegner sein Stärkster mit Teamname, der Star bleibt beim Tagesgegner", () => {
    const basis = baueGegnerVorschau({ gameState: gutGescoutet(gs), teamId: eigen, matchdayId })!;
    const disciplineId = basis.disziplinen[0]!.disciplineId;
    const andere = gs.teams.map((t) => t.teamId).filter((id) => id !== eigen && id !== gegner && kaderVon(id).size > 0);
    const gruppe = [eigen, gegner, ...andere.slice(0, 4)].map((teamId) => ({ teamId, name: teamId, logoUrl: null, logoInitials: "", rang: null, staerke: 0, istEigen: teamId === eigen }));
    const v = baueGegnerVorschau({ gameState: gutGescoutet(gs), teamId: eigen, matchdayId, karten: [{ disciplineId, art: "vierer", gruppe }] })!;
    const d = v.disziplinen[0]!;
    expect(d.art).toBe("vierer");
    expect(d.feldGroesse).toBe(gruppe.length - 1);
    expect(d.feld.length).toBeLessThanOrEqual(3);
    for (const n of d.namen) expect(n.teamName).toBeTruthy();
    expect(kaderVon(gegner).has(v.star!.playerId)).toBe(true);
  });
});
