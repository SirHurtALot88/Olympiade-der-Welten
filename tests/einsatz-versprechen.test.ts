import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { zusageFenster } from "@/lib/ereignisse/anwenden";
import { zusageDisziplinen, zusageSpieltage } from "@/lib/ereignisse/zusage-disziplinen";
import { einsatzVersprechenFuer, versprechenHover, versprechenSatz } from "@/lib/morale/einsatz-versprechen";

const MD = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);
const stempel = { seasonId: "s1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };

function spielstand(opt: { zusage?: Record<string, unknown>; rolle?: boolean; aktuell?: number; ereignisse?: boolean } = {}): GameState {
  const aktuell = opt.aktuell ?? 4;
  const slot = (disciplineId: string, playerCount: number) => ({ disciplineId, displayName: disciplineId.toUpperCase(), playerCount });
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "s1", matchdayIds: MD },
    matchdayState: { matchdayId: MD[aktuell - 1] },
    teams: [{ teamId: "A", name: "A" }],
    players: [
      { id: "p1", name: "Eins", disciplineRatings: { sprint: 60, schach: 30 } },
      { id: "p2", name: "Zwei", disciplineRatings: { sprint: 70, schach: 90 } },
      { id: "p3", name: "Drei", disciplineRatings: { sprint: 50, schach: 80 } },
      { id: "fremd", name: "Fremd", disciplineRatings: { sprint: 99, schach: 99 } },
    ],
    rosters: [
      { teamId: "A", playerId: "p1", ...(opt.rolle ? { rollenVersprechen: { rolle: "stamm", quote: 0.5, seasonId: "s1", gegebenAm: null } } : {}) },
      { teamId: "A", playerId: "p2" },
      { teamId: "A", playerId: "p3" },
      { teamId: "B", playerId: "fremd" },
    ],
    disciplines: [],
    seasonState: {
      seasonId: "s1",
      ...(opt.ereignisse === false ? {} : { ereignisse: stempel }),
      verhandlungSpielraum: stempel,
      verhandlungSpieler: stempel,
      matchdayResults: [],
      disciplineResults: [],
      disciplineSchedule: MD.map((matchdayId) => ({ seasonId: "s1", matchdayId, discipline1: slot("sprint", 2), discipline2: slot("schach", 3) })),
      ereignisBuch: {
        version: 1,
        eintraege: opt.zusage
          ? [{ id: "e1", teamId: "A", seasonId: "s1", titel: "Eins will spielen", zusage: { spielerId: "p1", einsaetze: 2, spieltage: 3, abSpieltag: 4, bisSpieltag: 6, status: "offen", stand: 0, ...opt.zusage } }]
          : [],
      },
    },
  } as unknown as GameState;
}

describe("Versprochene Einsätze", () => {
  it("Brief-Zusage: Rest und Frist, erfüllt oder abgelaufen verschwindet sie", () => {
    const v = einsatzVersprechenFuer(spielstand({ zusage: { stand: 1 } }), "A").get("p1")!;
    expect(versprechenSatz(v[0]!)).toBe("Versprochen: noch 1 Einsatz bis Spieltag 6");
    expect(v[0]!.erreichbar).toBe(true);
    for (const zusage of [{ status: "gehalten", stand: 2 }, { status: "gebrochen" }, { status: "entfallen" }]) {
      expect(einsatzVersprechenFuer(spielstand({ zusage }), "A").size).toBe(0);
    }
    expect(einsatzVersprechenFuer(spielstand({ zusage: {}, aktuell: 7 }), "A").size).toBe(0);
    expect(einsatzVersprechenFuer(spielstand({ zusage: {}, ereignisse: false }), "A").size).toBe(0);
    expect(einsatzVersprechenFuer(spielstand({ zusage: {} }), "B").size).toBe(0);
  });

  it("Kaderrolle aus dem Spielergespräch wird gleich angezeigt, neben einer Brief-Zusage", () => {
    const v = einsatzVersprechenFuer(spielstand({ zusage: {}, rolle: true }), "A").get("p1")!;
    expect(v.map((x) => x.quelle)).toEqual(["brief", "kaderrolle"]);
    expect(versprechenSatz(v[1]!)).toBe("Versprochen: noch 10 Einsätze bis Spieltag 20");
    expect(versprechenHover(v)).toContain("Stammspieler");
  });

  it("schon gewertete Disziplinen des laufenden Spieltags fehlen in der Liste", () => {
    const gs = spielstand();
    const teilweise = {
      ...gs,
      seasonState: {
        ...gs.seasonState,
        matchdayResults: [{ id: "r4", seasonId: "s1", matchdayId: "md-4" }],
        disciplineResults: [{ matchdayResultId: "r4", disciplineId: "sprint", disciplineSide: "d1", teamId: "A" }],
      },
    } as unknown as GameState;
    const liste = zusageDisziplinen(teilweise, { teamId: "A", playerId: "p1", abSpieltag: 4, bisSpieltag: 5 });
    expect(liste.map((d) => `${d.spieltag} ${d.name}`)).toEqual(["4 SCHACH", "5 SPRINT", "5 SCHACH"]);
    // Halb gespielter Spieltag zaehlt mit, die Zusage beginnt heute.
    expect(zusageFenster(teilweise, 3)).toEqual({ abSpieltag: 4, bisSpieltag: 6 });
  });

  it("zeigt jeden Spieltag der Zusage: gespielt mit ihm, gespielt ohne ihn, und beginnt nach einem ganz gewerteten Spieltag", () => {
    const basis = spielstand();
    const fertig = {
      ...basis,
      seasonState: {
        ...basis.seasonState,
        matchdayResults: [{ id: "r4", seasonId: "s1", matchdayId: MD[3] }],
        disciplineResults: [
          { matchdayResultId: "r4", disciplineId: "sprint", disciplineSide: "d1", teamId: "A" },
          { matchdayResultId: "r4", disciplineId: "schach", disciplineSide: "d2", teamId: "A" },
        ],
      },
    } as unknown as GameState;
    expect(zusageFenster(fertig, 3)).toEqual({ abSpieltag: 5, bisSpieltag: 7 });
    const ohne = zusageSpieltage(fertig, { teamId: "A", playerId: "p1", abSpieltag: 4, bisSpieltag: 6 });
    expect(ohne.map((t) => [t.spieltag, t.offen.length, t.dabei])).toEqual([[4, 0, null], [5, 2, null], [6, 2, null]]);
    const mit = {
      ...fertig,
      seasonState: { ...fertig.seasonState, lineupDrafts: [{ teamId: "A", seasonId: "s1", matchdayId: MD[3], entries: [{ disciplineId: "sprint", disciplineSide: "d1", playerId: "p1", activePlayerId: null }] }] },
    } as unknown as GameState;
    expect(zusageSpieltage(mit, { teamId: "A", playerId: "p1", abSpieltag: 4, bisSpieltag: 6 })[0]).toMatchObject({ offen: [], dabei: "SPRINT" });
  });

  it("Disziplinen der Zusage: Plätze, Rang im eigenen Kader und ob er reinkäme", () => {
    const liste = zusageDisziplinen(spielstand(), { teamId: "A", playerId: "p1", abSpieltag: 4, bisSpieltag: 6 });
    expect(liste).toHaveLength(6);
    expect(liste[0]).toMatchObject({ spieltag: 4, name: "SPRINT", plaetze: 2, rang: 2, kaderGroesse: 3, drin: true });
    expect(liste[1]).toMatchObject({ name: "SCHACH", plaetze: 3, rang: 3, drin: true });
    expect(zusageDisziplinen(spielstand(), { teamId: "A", playerId: "fremd", abSpieltag: 4, bisSpieltag: 6 })).toEqual([]);
  });
});
