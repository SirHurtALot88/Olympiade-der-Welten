import { describe, expect, it } from "vitest";

import { andereSpieleFertigBei } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import { baueArenaHudKontext, type ArenaHudKontext } from "@/lib/foundation/battle-arena/arena-hud-kontext";
import {
  anteilAnderesSpiel,
  baueLiveSpieltag,
  baueLiveTabelle,
  eigenerStandOffen,
  zwischenstandProportional,
  type EigenesLive,
} from "@/lib/foundation/battle-arena/arena-overlay-live";

/** Arena-Overlays live (07.12., docs/design/arena-overlays-live-07-12.md): Spieltag und Live-Tabelle im Blatt des Arena-HUD. */

const eigen = (x: Partial<EigenesLive>): EigenesLive => ({ p: 0.5, done: false, zahlen: null, gruppe: null, gebuchtZeigen: true, ...x });

const tabelle = (ids: string[]): ArenaHudKontext["tabelle"] =>
  ids.map((id, i) => ({ teamId: id, name: `Team ${id}`, kurz: id, rang: i + 1, punkte: 10 - i, verhaeltnis: 0 }));

describe("andere Spiele laufen proportional zur eigenen Spieluhr", () => {
  it("ab 0 % mit, endet bei fertigBei, am Ende immer 1", () => {
    expect(anteilAnderesSpiel(0, false, 0.6)).toBe(0);
    expect(anteilAnderesSpiel(0.3, false, 0.6)).toBeCloseTo(0.5);
    expect(anteilAnderesSpiel(0.9, false, 0.6)).toBe(1);
    expect(anteilAnderesSpiel(0.1, true, 0.6)).toBe(1);
  });
  it("Zwischenstand abgerundet, nie ueber dem Endstand, am Ende exakt", () => {
    expect(zwischenstandProportional([85, 57], 0.5)).toEqual([42, 28]);
    expect(zwischenstandProportional([85, 57], 1)).toEqual([85, 57]);
    expect(zwischenstandProportional([5, 0], 0.3)).toEqual([1, 0]);
  });
});

describe("eigenes Spiel: kein vorgetäuschtes Remis vor der ersten Wertung", () => {
  it("0:0 oder vor dem Start ist offen", () => {
    expect(eigenerStandOffen({ p: 0, done: false, zahlen: [0, 0] })).toBe(true);
    expect(eigenerStandOffen({ p: 0.4, done: false, zahlen: [0, 0] })).toBe(true);
    expect(eigenerStandOffen({ p: 0.4, done: false, zahlen: [3, 1] })).toBe(false);
    expect(eigenerStandOffen({ p: 1, done: true, zahlen: [0, 0] })).toBe(false);
  });
});

describe("Paarungen: Zwischenstand, gebuchtes Ende, Live-Tabelle", () => {
  const kontext: Pick<ArenaHudKontext, "paarungen" | "gruppen"> = {
    gruppen: null,
    paarungen: [
      { heimTeamId: "A", gastTeamId: "B", eigenes: true, ergebnis: [10, 0], teamPunkte: [2, 0], seiten: [85, 57], verhaeltnis: 10, wertungsModus: "team" },
      { heimTeamId: "C", gastTeamId: "D", eigenes: false, ergebnis: [3, 7], teamPunkte: [0, 2], seiten: [40, 61], verhaeltnis: -4, wertungsModus: "team" },
    ],
  };
  it("eigenes Spiel nur aus dem Motor, fremdes proportional, am Ende gebucht", () => {
    const fb = andereSpieleFertigBei("C", "D");
    const halb = baueLiveSpieltag({ kontext, heimTeamId: "A", eigen: eigen({ p: fb / 2, zahlen: [12, 20] }) });
    const [ich, cd] = halb.duelle;
    expect(ich!.stand).toEqual([12, 20]);
    expect(ich!.punkte).toEqual([0, 2]);
    expect(cd!.status).toBe("laeuft");
    expect(cd!.stand).toEqual([20, 30]);
    expect(cd!.punkte).toEqual([0, 2]);
    const ende = baueLiveSpieltag({ kontext, heimTeamId: "A", eigen: eigen({ p: 1, done: true, zahlen: [85, 57] }) });
    expect(ende.duelle[1]!.stand).toEqual([40, 61]);
    expect(ende.duelle[1]!.punkte).toEqual([0, 2]);
    expect(ende.duelle[0]!.punkte).toEqual([2, 0]);
  });
  it("vor dem Start ist alles offen und zaehlt nichts", () => {
    const st = baueLiveSpieltag({ kontext, heimTeamId: "A", eigen: eigen({ p: 0, zahlen: [0, 0] }) });
    expect(st.duelle.map((d) => d.status)).toEqual(["offen", "offen"]);
    const t = baueLiveTabelle({ tabelle: tabelle(["A", "B", "C", "D"]), spieltag: st, bereitsGewertet: false });
    expect(t.map((z) => z.plus)).toEqual([0, 0, 0, 0]);
    expect(t.map((z) => z.teamId)).toEqual(["A", "B", "C", "D"]);
  });
  it("Rangfolge wie die Saisontabelle: Punkte, dann Punkteverhältnis, dann Rang vorher", () => {
    const st = baueLiveSpieltag({ kontext, heimTeamId: "A", eigen: eigen({ p: 1, done: true, zahlen: [85, 57] }) });
    const tab = tabelle(["A", "B", "C", "D"]).map((z) => ({ ...z, punkte: 10 }));
    tab.find((z) => z.teamId === "B")!.verhaeltnis = 5;
    const t = baueLiveTabelle({ tabelle: tab, spieltag: st, bereitsGewertet: false });
    // A und D je 12, B und C je 10. Die fertigen Spiele zaehlen auch in die Diff (wie gebucht, 22.12.): B 5 + (57 - 85) = -23, C (40 - 61) = -21, also C vor B.
    expect(t.map((z) => z.teamId)).toEqual(["A", "D", "C", "B"]);
    expect(t.map((z) => z.platz)).toEqual([1, 2, 3, 4]);
  });
});

describe("Vierergruppen als Gruppe, eigener Pod zählt mit", () => {
  const gruppen: NonNullable<ArenaHudKontext["gruppen"]> = [
    {
      podId: "pod-1",
      teamIds: ["A", "B", "C", "D"],
      eigenes: true,
      teams: [
        { teamId: "A", platz: 1, wert: 10, teamWert: 8.2, teamPunkte: 2 },
        { teamId: "B", platz: 2, wert: 6, teamWert: 10.7, teamPunkte: 1 },
        { teamId: "C", platz: 3, wert: 2, teamWert: 14.1, teamPunkte: 0 },
        { teamId: "D", platz: 4, wert: 1, teamWert: 14.2, teamPunkte: 0 },
      ],
    },
    {
      podId: "pod-2",
      teamIds: ["E", "F", "G", "H"],
      eigenes: false,
      teams: [
        { teamId: "E", platz: 3, wert: 2, teamWert: 13.5, teamPunkte: 0 },
        { teamId: "F", platz: 1, wert: 10, teamWert: 7.9, teamPunkte: 2 },
        { teamId: "G", platz: 2, wert: 6, teamWert: 11.0, teamPunkte: 1 },
        { teamId: "H", platz: 4, wert: 0, teamWert: 14.3, teamPunkte: 0 },
      ],
    },
  ];
  const kontext = { gruppen, paarungen: [] };
  it("eigene Gruppe aus dem Motor (kein Spoiler aus der Buchung), fremde Gruppe proportional, Punkte 2-1-0-0", () => {
    const motor = [
      { teamId: "A", platz: 3, anzeige: "40 %" },
      { teamId: "B", platz: 1, anzeige: "46 %" },
      { teamId: "C", platz: 2, anzeige: "44 %" },
      { teamId: "D", platz: 4, anzeige: "39 %" },
    ];
    const st = baueLiveSpieltag({ kontext, heimTeamId: "A", eigen: eigen({ p: 0.3, gruppe: motor }), wertText: (w) => (w == null ? null : `${w} s`) });
    expect(st.duelle).toEqual([]);
    const [ich, andere] = st.gruppen!;
    expect(ich!.reihe.map((t) => [t.teamId, t.platz, t.punkte])).toEqual([["B", 1, 2], ["C", 2, 1], ["A", 3, 0], ["D", 4, 0]]);
    expect(andere!.status).toBe("laeuft");
    expect(andere!.reihe.map((t) => t.teamId)).toEqual(["F", "G", "E", "H"]);
    const t = baueLiveTabelle({ tabelle: tabelle(["A", "B", "C", "D", "E", "F", "G", "H"]), spieltag: st, bereitsGewertet: false });
    expect(t.find((z) => z.teamId === "B")!.plus).toBe(2);
    expect(t.find((z) => z.teamId === "A")!.plus).toBe(0);
    expect(t.find((z) => z.teamId === "F")!.plus).toBe(2);
  });
  it("am Ende steht das gebuchte Ergebnis (eigene und fremde Gruppe)", () => {
    const st = baueLiveSpieltag({ kontext, heimTeamId: "A", eigen: eigen({ p: 1, done: true, gruppe: [] }), wertText: (w) => (w == null ? null : `${w} s`) });
    expect(st.gruppen![0]!.reihe.map((t) => [t.teamId, t.punkte, t.anzeige])).toEqual([["A", 2, "8.2 s"], ["B", 1, "10.7 s"], ["C", 0, "14.1 s"], ["D", 0, "14.2 s"]]);
    expect(st.gruppen![1]!.status).toBe("fertig");
  });
  it("vor dem Start: eigene Gruppe offen, nichts gezählt", () => {
    const st = baueLiveSpieltag({ kontext, heimTeamId: "A", eigen: eigen({ p: 0, gruppe: [{ teamId: "A", platz: 1, anzeige: null }] }) });
    expect(st.gruppen![0]!.status).toBe("offen");
    expect(st.gruppen![0]!.reihe.every((t) => t.punkte == null)).toBe(true);
  });
});

describe("Kontext: Vierergruppen aus der Spieltags-Vorschau", () => {
  it("baut die Gruppen der eigenen Liga aus miniDmPod, eigene Gruppe zuerst", () => {
    const pod = (podId: string, teamIds: string[], teamId: string, platz: number) => ({
      teamId,
      teamPoints: [2, 1, 0, 0][platz - 1],
      entries: [],
      miniDmPod: { podId, platz, teamIds, wert: 10 - platz, quelle: "bahn", teamWert: 8 + platz },
    });
    const ids1 = ["A", "B", "C", "D"];
    const ids2 = ["E", "F", "G", "H"];
    const preview = {
      disciplinePreviews: [
        { disciplineId: "staffel", teamResults: [...ids2.map((t, i) => pod("p2", ids2, t, i + 1)), ...ids1.map((t, i) => pod("p1", ids1, t, i + 1))] },
      ],
    };
    const k = baueArenaHudKontext({
      gameState: {
        teams: [...ids1, ...ids2].map((id) => ({ teamId: id, name: `Team ${id}`, shortCode: id })),
        season: { currentMatchday: 2 },
        seasonState: {
          schedule: [
            { matchdayId: "m2", homeTeamId: "A", awayTeamId: "B", leagueTier: "liga2" },
            { matchdayId: "m2", homeTeamId: "C", awayTeamId: "D", leagueTier: "liga2" },
            { matchdayId: "m2", homeTeamId: "E", awayTeamId: "F", leagueTier: "liga2" },
            { matchdayId: "m2", homeTeamId: "G", awayTeamId: "H", leagueTier: "liga2" },
          ],
          standings: { A: { points: 3, rank: 1, verhaeltnis: 4 } },
        },
      } as never,
      preview: preview as never,
      matchdayId: "m2",
      disciplineId: "staffel",
      heimTeamId: "A",
      gastTeamId: "B",
      disziplinNr: 2,
      disziplinAnzahl: 2,
      danachName: null,
      bereitsGewertet: false,
    });
    expect(k.gruppen!.map((g) => [g.podId, g.eigenes])).toEqual([["p1", true], ["p2", false]]);
    expect(k.gruppen![0]!.teams!.map((t) => [t.teamId, t.platz, t.teamPunkte])).toEqual([["A", 1, 2], ["B", 2, 1], ["C", 3, 0], ["D", 4, 0]]);
    expect(k.tabelle.find((z) => z.teamId === "A")!.verhaeltnis).toBe(4);
  });
});

describe("Lesesonde der Engine ausserhalb des Vorlauf-Hashes", () => {
  it("ein <hash-aus>-Block faellt Byte fuer Byte heraus, ohne Block bleibt der Text gleich", async () => {
    const { motorTextOhneHashAus } = await import("@/lib/battle/arena-eingabe-hash");
    const alt = "a\n  b();\n})();\n";
    const neu = "a\n  b();\n  // <hash-aus> Sonde\n  function s(){ return 1; }\n  // </hash-aus>\n})();\n";
    expect(motorTextOhneHashAus(neu)).toBe(alt);
    expect(motorTextOhneHashAus(alt)).toBe(alt);
  });
  it("die Gesamtdatei traegt die Sonde nur im markierten Block", async () => {
    const { readFileSync } = await import("node:fs");
    const { motorTextOhneHashAus } = await import("@/lib/battle/arena-eingabe-hash");
    const motor = readFileSync("public/mockups/battle-mode.engine.js", "utf8");
    expect(motor).toContain("hudErlebnisTabelle");
    expect(motorTextOhneHashAus(motor)).not.toContain("hudErlebnisTabelle");
  });
});
