import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleSpieltag } from "@/lib/zeitung/archiv";
import { ausgabeArt, baueAusgabe } from "@/lib/zeitung/ausgabe";
import { fassungsWahl } from "@/lib/zeitung/baustein";
import { einordneSpieler, rolleAus } from "@/lib/zeitung/einordnung";
import type { Saison } from "@/lib/zeitung/lage";
import { disziplin, klartext, klubSatz, satz, spieltagen } from "@/lib/zeitung/sprache";

/** Der Arenabote (22.12.): die Sprachregeln, an denen Chris „komisch“ klingende Saetze bemerkt. */
describe("Arenabote: Sprache", () => {
  it("setzt Artikel und Mehrzahl je Klubname richtig", () => {
    const beasts = klubSatz("b", "Blazing Beasts");
    expect(klartext(satz`Als Nächstes ${beasts.v("wartet", "warten")} ${beasts.nom}.`)).toBe("Als Nächstes warten die Blazing Beasts.");
    const done = klubSatz("w", "Well Done");
    expect(klartext(satz`${done.Nom} ${done.v("steht", "stehen")} ${done.bei} oben.`)).toBe("Well Done steht bei Well Done oben.");
  });

  it("schreibt den Dativ bei einem Spieltag in der Einzahl", () => {
    expect(spieltagen(1)).toBe("einem Spieltag");
    expect(spieltagen(3)).toBe("drei Spieltagen");
  });
});

describe("Arenabote: Abwechslung", () => {
  it("nimmt keine Kleinigkeit, die in den letzten Ausgaben stand, solange es Neues gibt", () => {
    const frueher = ["eins", "zwei"];
    expect(fassungsWahl("save", 1, 3, frueher)("z", ["eins", "zwei", "drei"])).toBe("drei");
    // Ist alles schon dagewesen, kommt das aelteste wieder.
    expect(fassungsWahl("save", 1, 3, frueher)("z", ["zwei", "eins"])).toBe("eins");
  });

  it("schreibt I Spy ohne Artikel und den Eiskunstlauf maennlich", () => {
    expect(disziplin("i-spy", "I Spy").im).toBe("in I Spy");
    expect(disziplin("eiskunstlauf", "Eiskunst")).toMatchObject({ das: "den Eiskunstlauf", im: "im Eiskunstlauf", name: "Eiskunstlauf" });
  });
});

describe("Arenabote: Sonderausgaben", () => {
  it("erscheint nach der Haelfte der Spieltage und nach dem letzten", () => {
    const saison = { halbzeit: 10, letzterSpieltag: 20 };
    expect([1, 9, 10, 11, 19, 20].map((nr) => ausgabeArt(saison, nr))).toEqual(["normal", "normal", "halbzeit", "normal", "normal", "saisonende"]);
  });
});

describe("Arenabote: Einordnung eines Spielers", () => {
  const auftritt = (spielerId: string, klubId: string, disziplinId: string, pp: number) => ({ spielerId, klubId, disziplinId, pp, wert: 0, support: 0 });
  const tag = (nr: number, verletzt: string[] = []) => ({
    nr,
    verletzte: verletzt.map((spielerId) => ({ klubId: "k", spielerId, spieltage: 2, diagnose: null })),
    alleAuftritte: [
      auftritt("star", "k", "spurt", 5),
      auftritt("zwei", "k", "spurt", 3),
      auftritt("drei", "k", "tennis", 4),
      auftritt("vier", "k", "tennis", 2),
      ...(nr === 1 ? [auftritt("selten", "k", "tennis", 1)] : []),
      auftritt("fremd", "f", "spurt", 9),
    ],
  });
  const saison = (tage: ReturnType<typeof tag>[]) =>
    ({ tage, gameState: { teams: [], rosters: [], seasonState: {} } }) as unknown as Saison;

  it("nennt Rolle, Rang, staerkste Disziplin und den Ersatz aus derselben Disziplin", () => {
    const e = einordneSpieler(saison([tag(1), tag(2), tag(3, ["star"])]), "star", 3)!;
    expect(e).toMatchObject({ klubId: "k", rolle: "leistungstraeger", einsaetze: 3, klubSpieltage: 3, pp: 15, rangImTeam: 1, rangInLiga: 2, ersatzId: "zwei" });
    expect(e.staerksteDisziplin).toEqual({ id: "spurt", pp: 15 });
  });

  it("haelt selten Eingesetzte fuer Ergaenzung", () => {
    expect(einordneSpieler(saison([tag(1), tag(2), tag(3)]), "selten", 3)!.rolle).toBe("ergaenzung");
    expect(rolleAus(8, 3, 4)).toBe("stammkraft");
    expect(rolleAus(1, 1, 4)).toBe("ergaenzung");
  });
});

describe("Arenabote: Spieltag an Vertrags- und Bau-Ereignissen", () => {
  const ereignis = (seasonId: string, timestamp: string, matchdayId?: string) => ({ seasonId, timestamp, matchdayId });
  const stand = (events: unknown[], logs: unknown[]) =>
    ({
      season: { id: "season-2", matchdayIds: ["md-1", "md-2", "md-3"] },
      seasonState: { contractEvents: events, matchdayAdvanceLogs: logs },
    }) as unknown as GameState;

  it("stempelt nur, was seit dem letzten Spieltagswechsel dazukam", () => {
    const events = [ereignis("season-1", "2026-03-01"), ereignis("season-2", "2026-01-01"), ereignis("season-2", "2026-03-01"), ereignis("season-2", "2026-03-02", "md-1")];
    const g = stand(events, [{ seasonId: "season-2", createdAt: "2026-02-01" }]);
    expect(stempleSpieltag(g, g, "md-2").seasonState.contractEvents!.map((e) => e.matchdayId)).toEqual([undefined, undefined, "md-2", "md-1"]);
  });

  it("laesst alte Ereignisse offen, wenn mitten in der Saison kein Wechsel bekannt ist", () => {
    const g = stand([ereignis("season-2", "2026-03-01")], []);
    expect(stempleSpieltag(g, g, "md-2")).toBe(g);
    expect(stempleSpieltag(g, g, "md-1").seasonState.contractEvents![0]!.matchdayId).toBe("md-1");
  });
});

describe("Arenabote: Draft-Ausgabe (24.12.)", () => {
  const spieler = (id: string, wert: number) => ({
    id,
    name: id,
    gender: "m",
    className: "Warlord",
    traitsPositive: [],
    traitsNegative: [],
    disciplineRatings: { spurt: wert },
  });
  const pick = (nr: number, teamId: string, playerId: string, abloese: number) => ({ nr, pickNr: nr, runde: 1, platz: nr, teamId, art: "pick", playerId, abloese, gehalt: 7.77, quelle: "ki" });
  const stand = (status: "laeuft" | "fertig") =>
    ({
      season: { id: "season-1", matchdayIds: ["matchday-1", "matchday-2"] },
      teams: [
        { teamId: "a", name: "Alpha" },
        { teamId: "b", name: "Beta" },
      ],
      players: [spieler("Teuer", 90), spieler("Billig", 20)],
      rosters: [],
      disciplines: [{ id: "spurt", name: "Spurt", category: "speed" }],
      transferHistory: [],
      seasonState: {
        standings: {},
        schedule: [],
        ligaDraft: { saisonId: "season-1", status, teams: {}, verlauf: [pick(1, "b", "Billig", 10), pick(2, "a", "Teuer", 60)] },
      },
    }) as unknown as GameState;

  it("erscheint erst, wenn der Draft fertig ist", () => {
    expect(baueAusgabe(stand("laeuft"), { saveId: "s" })).toMatchObject({ verfuegbar: [], meldungen: [] });
    expect(baueAusgabe(stand("fertig"), { saveId: "s" })).toMatchObject({ art: "draft", nummer: 1, spieltag: 0, verfuegbar: [0] });
  });

  it("macht mit dem teuersten Pick auf und nennt keine Gehaelter", () => {
    const { meldungen } = baueAusgabe(stand("fertig"), { saveId: "s" });
    const aufmacher = meldungen.find((m) => m.platz === "A")!;
    expect(aufmacher.spieler).toEqual(["Teuer"]);
    expect(klartext(aufmacher.text[0]!)).toBe("Alpha holt Teuer für 60 C.");
    expect(JSON.stringify(meldungen)).not.toContain("7,77");
  });
});
