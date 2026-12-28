import { describe, expect, it } from "vitest";

import { derbyAbnutzung, derbyBezeichnung, derbyIntensitaetZwischen, derbyPokal, derbyStimmungFaktor, nachbarschaftsFreunde } from "@/lib/rivalries/derby";
import { derbyLageNachSpieltag, zuendstoffDazu } from "@/lib/rivalries/derby-lage";
import { derbyGrundSatz, pokalName, pokalStandSatz, pokalWort } from "@/lib/rivalries/derby-texte";
import { POKAL_FEST, POKAL_VORRAT } from "@/lib/rivalries/pokal-namen";
import { buildTeamRivalryLedger } from "@/lib/rivalries/team-rivalries";
import { KLUB_HEIMAT, sindNachbarn } from "@/lib/welt/klub-heimat";
import type { GameState } from "@/lib/data/olyDataTypes";

const TAGE = ["md-1", "md-2", "md-3"];

/** R-C und T-T wohnen beide in Greifenhorst und moegen sich weder besonders noch hassen sie sich. */
function stand(punkte: Array<[string, string, number, number]>, teile = ["derby", "derby-lebendig"]): GameState {
  const ids = [...new Set(["R-C", "T-T", "M-M", "W-D", ...punkte.flatMap(([, paar]) => paar.split(">"))])];
  return {
    season: { id: "season-1", matchdayIds: TAGE, currentMatchday: 1 },
    teams: ids.map((teamId) => ({ teamId, name: teamId })),
    teamIdentities: [],
    players: [],
    rosters: [],
    seasonState: {
      seasonId: "season-1",
      menschenRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile },
      schedule: punkte.map(([md, paar]) => ({ matchdayId: md, homeTeamId: paar.split(">")[0], awayTeamId: paar.split(">")[1] })),
      matchdayResults: TAGE.map((md) => ({ id: `r-${md}`, seasonId: "season-1", matchdayId: md, status: "preview_applied" })),
      disciplineResults: punkte.flatMap(([md, paar, a, b]) => {
        const [heim, gast] = paar.split(">");
        return [
          { matchdayResultId: `r-${md}`, teamId: heim, teamPoints: a },
          { matchdayResultId: `r-${md}`, teamId: gast, teamPoints: b },
        ];
      }),
    },
  } as unknown as GameState;
}

describe("lebendige Derbys", () => {
  it("Nachbarn starten gereizt unter der Schwelle, ein enges Spiel macht daraus ein Derby mit Pokal", () => {
    const vorher = stand([["md-1", "R-C>T-T", 14, 13]]);
    expect(derbyIntensitaetZwischen(vorher, "R-C", "T-T")).toBe(1.2);
    const nachher = derbyLageNachSpieltag(vorher, "md-1");
    expect(derbyIntensitaetZwischen(nachher, "R-C", "T-T")).toBe(2);
    expect(derbyPokal(nachher, "T-T", "R-C")).toMatchObject({ name: "Die Königsglocke", halterTeamId: "R-C", ereignis: "neu" });
    expect(derbyGrundSatz(nachher, "R-C", "T-T")).toContain("14:13");
    expect(pokalStandSatz(nachher, "R-C", "T-T")).toMatch(/R-C/);
  });

  it("ohne neuen Zuendstoff kuehlt es ab, der Pokal bleibt", () => {
    let gs = derbyLageNachSpieltag(stand([["md-1", "R-C>T-T", 14, 13]]), "md-1");
    for (let i = 0; i < 12; i += 1) gs = derbyLageNachSpieltag(gs, "md-2");
    expect(derbyIntensitaetZwischen(gs, "R-C", "T-T")).toBeLessThan(2);
    expect(derbyPokal(gs, "R-C", "T-T")).not.toBeNull();
  });

  it("der Pokal wandert zum Sieger und bleibt beim Remis", () => {
    const gs = derbyLageNachSpieltag(stand([["md-1", "R-C>T-T", 14, 13], ["md-2", "T-T>R-C", 20, 10], ["md-3", "R-C>T-T", 9, 9]]), "md-1");
    const zwei = derbyLageNachSpieltag(gs, "md-2");
    expect(derbyPokal(zwei, "R-C", "T-T")).toMatchObject({ halterTeamId: "T-T", ereignis: "gewonnen", punkte: [20, 10] });
    expect(derbyPokal(derbyLageNachSpieltag(zwei, "md-3"), "R-C", "T-T")).toMatchObject({ halterTeamId: "T-T", ereignis: "remis" });
  });

  it("ohne den Teil bleibt alles wie vorher", () => {
    const gs = stand([["md-1", "R-C>T-T", 14, 13]], ["derby"]);
    expect(derbyIntensitaetZwischen(gs, "R-C", "T-T")).toBe(0);
    expect(derbyPokal(gs, "R-C", "T-T")).toBeNull();
  });

  it("jedes weitere Derby der Saison wirkt schwaecher", () => {
    const gs = stand([]);
    gs.seasonState.derbyBuch = [{ seasonId: "season-1", matchdayId: "md-1", teamId: "R-C", rivaleTeamId: "T-T", ausgang: "sieg", moral: 2 }];
    expect(derbyAbnutzung(gs, "R-C", "md-1")).toBe(1);
    expect(derbyAbnutzung(gs, "R-C", "md-2")).toBeCloseTo(1 / 1.2, 5);
    expect(derbyStimmungFaktor(gs, "R-C", "md-2", 3)).toBe(1);
  });

  it("Nachbarn, die sich moegen, bleiben Freunde", () => {
    const gs = stand([]);
    gs.seasonState.klubBeziehung = { "R-C>T-T": 3, "T-T>R-C": 3 };
    gs.seasonState.klubGedaechtnis = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } as never;
    expect(derbyIntensitaetZwischen(gs, "R-C", "T-T")).toBe(0);
    expect(nachbarschaftsFreunde(gs, "R-C", "T-T")).toBe(true);
    expect(pokalName(gs, "T-T", "R-C")).toBe("Die Königsglocke");
  });

  it("nach einem Remis ist der Pokal noch nicht vergeben", () => {
    const gs = derbyLageNachSpieltag(stand([["md-1", "R-C>T-T", 3, 3]]), "md-1");
    expect(derbyPokal(gs, "R-C", "T-T")).toMatchObject({ halterTeamId: null });
  });

  it("Derby heisst nur das Duell unter Nachbarn", () => {
    const gs = stand([["md-1", "D-L>H-T", 14, 13]]);
    expect(derbyBezeichnung(gs, "R-C", "T-T")).toBe("Derby");
    expect(derbyBezeichnung(gs, "D-L", "H-T")).toBe("Erzrivale");
  });

  it("jeder Pokalname kommt einmal vor und jedes Nachbarpaar und jede alte Feindschaft hat einen", () => {
    const namen = [...Object.values(POKAL_FEST), ...Object.values(POKAL_VORRAT).flat()];
    expect(new Set(namen).size).toBe(namen.length);
    const ids = Object.keys(KLUB_HEIMAT).sort();
    for (const a of ids) for (const b of ids) if (a < b && sindNachbarn(a, b)) expect(POKAL_FEST[`${a}|${b}`], `${a}|${b}`).toBeTruthy();
    const gs = { teams: ids.map((teamId) => ({ teamId, name: teamId })), teamIdentities: [] } as unknown as GameState;
    for (const e of buildTeamRivalryLedger(gs)) {
      if (e.intensity >= 4) expect(POKAL_FEST[[e.teamAId, e.teamBId].sort().join("|")], e.label).toBeTruthy();
    }
    expect(pokalWort("Der Blutige Kochlöffel").akk).toBe("den Blutigen Kochlöffel");
    expect(pokalWort("Die Königsglocke").dat).toBe("der Königsglocke");
  });

  it("weiche Bremse statt Deckel", () => {
    expect(zuendstoffDazu(0, 1)).toBe(1);
    expect(zuendstoffDazu(3, 1)).toBe(3.5);
  });
});
