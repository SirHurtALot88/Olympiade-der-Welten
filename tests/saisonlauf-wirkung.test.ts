import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";

import { alsMarkdown, korrelation, leihen, trainerwechsel, warnungen, werteAus } from "../scripts/wirkung/auswertung";
import { baueDaten } from "../scripts/wirkung/daten";

const zeile = (teamId: string, rank: number) => ({ teamId, rank, leagueTier: "liga1", points: 10, marketValueSeasonEnd: 100 });
const spieler = (id: string, teamId: string, kraft: number) => ({ playerId: id, teamId, attribute: { power: kraft }, disciplineRatings: { tdm: kraft }, marketValue: 10 });

function daten(seasonState: Record<string, unknown>, faktor = 1) {
  const g = {
    season: { id: "season-3" },
    seasonState: {
      seasonSnapshots: [1, 2].map((n) => ({ seasonId: `season-${n}`, finalStandings: [zeile("A", n === 1 ? 4 : 1), zeile("B", n === 1 ? 5 : 5)] })),
      ...seasonState,
    },
    transferHistory: [],
    playerLifecycle: [{ playerId: "p", alterBasis: 18, basisSaison: 1 }],
  } as unknown as GameState;
  const chronik = (art: string, saison: string) => (art === "wirtschaftsfaktoren" ? [{ seasonId: saison, horizonIndex: 0, factor: faktor }] : art === "spieler" ? [spieler("p", "A", saison === "season-1" ? 50 : 62)] : []);
  return baueDaten(g, chronik);
}

describe("Wirkungs-Tracking", () => {
  it("warnt je Saison ohne Luxussteuer oder Vorstandspraemien", () => {
    const d = daten({ apronSettlementLogs: [{ seasonId: "season-1", kind: "levy" }, { seasonId: "season-2", kind: "payout" }], objectiveRewardApplyLogs: [{ seasonId: "season-2" }] });
    expect(warnungen(d)).toEqual(["Saison 1: KEINE Vorstandspraemien gebucht.", "Saison 2: KEINE Luxussteuer gebucht."]);
  });

  it("warnt nicht wegen Luxussteuer, wenn der Faktor laut Regel keine zulaesst", () => {
    const d = daten({ objectiveRewardApplyLogs: [{ seasonId: "season-1" }, { seasonId: "season-2" }] }, 0.87);
    expect(warnungen(d)).toEqual([]);
  });

  it("ordnet den Zuwachs eines verliehenen Talents der Leihgruppe zu", () => {
    const d = daten({ leihBuch: { verlauf: [{ seasonId: "season-2", playerId: "p", ausleiherTeamId: "B", einsaetze: 12 }] } });
    expect(leihen(d).tabellen[0]!.zeilen).toEqual([["verliehen, gespielt (ab 10)", 1, 12, 4]]);
  });

  it("vergleicht Klubs mit Trainerwechsel mit gleich platzierten ohne", () => {
    const d = daten({ managerWechsel: [{ seasonId: "season-1", teamId: "A" }] });
    expect(trainerwechsel(d).tabellen[0]!.zeilen[0]).toEqual(["nach 1 Saison(en)", 1, 3, 0, 100, 0]);
  });

  it("schreibt alle Abschnitte auch fuer einen fast leeren Stand", () => {
    const d = daten({});
    const text = alsMarkdown(werteAus(d, []), warnungen(d));
    for (const nr of [1, 2, 3, 4, 5, 6, 7, 8, 9]) expect(text).toContain(`## ${nr}. `);
    expect(korrelation([1, 2, 3], [2, 4, 6])).toBeCloseTo(1);
  });
});
