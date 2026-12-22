import { describe, expect, it } from "vitest";

import schattenTeamsJson from "@/data/source/schatten-teams.json";
import type { GameState } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege, istOffen } from "@/lib/ereignisse/buch";
import type { EreignisNr } from "@/lib/ereignisse/katalog";
import { buecherpruefungDran, gebietName } from "@/lib/ereignisse/katalog-liga-welt";
import { ereignisseNachSpieltag, stelleBriefZu, ziehEreignisse } from "@/lib/ereignisse/takt";
import { ligaLagen, weltBriefFuer } from "@/lib/ereignisse/takt-liga-welt";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";

const TAGE = Array.from({ length: 20 }, (_, i) => `season-1-md-${i + 1}`);
const TEAMS = ["mensch", "delegiert", "ki"];
const KLUBS = (schattenTeamsJson as unknown as { teams: Array<{ id: string; name: string; kontinent: string; ligaStufe: number }> }).teams;
const AUSLAND = KLUBS[0]!;
/** Ein Spielstand, in dem die Buecherpruefung in Saison 1 dran ist. */
const SAVE = ["a", "b", "c", "d", "e", "f"].find((s) => buecherpruefungDran(s, "season-1"))!;

function spielstand(): GameState {
  const spieler = TEAMS.flatMap((t) => [1, 2, 3, 4].map((i) => ({ id: `${t}-p${i}`, name: `${t} Spieler ${i}`, rating: 50 + i, traitsPositive: [], traitsNegative: [] })));
  const fremde = [1, 2, 3, 4].map((i) => ({ id: `aus-p${i}`, name: `Auslandsstar ${i}`, rating: 90 + i, traitsPositive: [], traitsNegative: [] }));
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: TAGE },
    matchdayState: { matchdayId: TAGE[0] },
    teams: TEAMS.map((teamId) => ({ teamId, name: `Klub ${teamId}`, cash: 50, humanControlled: teamId !== "ki" })),
    players: [...spieler, ...fremde],
    rosters: spieler.map((p) => ({ teamId: p.id.split("-")[0], playerId: p.id, contractLength: 2 })),
    disciplines: [],
    playerMoraleState: spieler.map((p) => ({ playerId: p.id, teamId: p.id.split("-")[0], morale: 60 })),
    seasonState: {
      seasonId: "season-1",
      ereignisse: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      teamControlSettings: {
        mensch: { controlMode: "manual", ownerId: "user_local" },
        delegiert: { controlMode: "manual", ownerId: "ramona_local", delegation: { stufe: "halbautomatik" } },
        ki: { controlMode: "ai" },
      },
      arenaRegel: { seasonId: "season-1", regel: "an" },
      finanzenJeSpieltag: { seasonId: "season-1", version: "v1" },
      alterRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      schedule: [{ matchdayId: TAGE[4], homeTeamId: "mensch", awayTeamId: "ki" }],
      matchdayResults: [],
      disciplineResults: [],
      lineupDrafts: [],
    },
  } as unknown as GameState;
}

const amTag = (gs: GameState, tag: number): GameState => ({ ...gs, matchdayState: { ...gs.matchdayState, matchdayId: TAGE[tag - 1]! } });
const ctx = (gs: GameState, teamId: string, spieltag = 5) => ({ gameState: gs, teamId, saveId: SAVE, seasonId: gs.seasonState.seasonId, spieltag, halbserie: (spieltag <= 10 ? 1 : 2) as 1 | 2 });
const kasse = (gs: GameState, teamId: string) => gs.teams.find((t) => t.teamId === teamId)!.cash;
const moral = (gs: GameState, e: EreignisEintrag | undefined) => (e?.antwort?.wirkung ?? []).filter((f) => f.art === "moral").map((f) => (f.art === "moral" ? f.punkte : 0));
const brief = (gs: GameState, teamId: string, nr: string) => ereignisEintraege(gs).find((e) => e.teamId === teamId && e.katalogNr === nr && !e.nachtrag)!;

/** Stellt allen drei Klubs den Brief am Spieltag zu (KI und delegierte antworten sofort). */
function zustellen(gs: GameState, nr: EreignisNr, spieltag = 5): GameState {
  let stand = amTag(gs, spieltag);
  for (const team of stand.teams) stand = stelleBriefZu(stand, ctx(stand, team.teamId, spieltag), nr, "liga", team) ?? stand;
  return stand;
}
const antworte = (gs: GameState, nr: string, optionId: string, teamId = "mensch") => beantworteEreignis(gs, { eintragId: brief(gs, teamId, nr).id, optionId, von: "mensch", saveId: SAVE });

describe("Liga-Lagen: Takt", () => {
  it("die Hitzewelle gibt es nur in der ersten Haelfte, die Reihenfolge haengt nur an Spielstand und Saison", () => {
    expect(ligaLagen(SAVE, "season-1", 1)).toHaveLength(6);
    expect(ligaLagen(SAVE, "season-1", 2)).not.toContain("L13");
    expect(ligaLagen(SAVE, "season-1", 1)).toEqual(ligaLagen(SAVE, "season-1", 1));
  });
});

describe("L11 Buecherpruefung", () => {
  it("kommt nur jede zweite Saison", () => {
    expect(buecherpruefungDran(SAVE, "season-1")).toBe(true);
    expect(buecherpruefungDran(SAVE, "season-2")).toBe(false);
    expect(buecherpruefungDran(SAVE, "season-3")).toBe(true);
  });

  it("jede Antwort kostet wie angekuendigt, auch bei leerer Kasse waehlbar", () => {
    const gs = zustellen(spielstand(), "L11");
    const sofort = antworte(gs, "L11", "sofort").gameState;
    expect(kasse(sofort, "mensch")).toBeCloseTo(49);
    const raten = antworte(gs, "L11", "raten").gameState;
    expect(kasse(raten, "mensch")).toBeCloseTo(49.45);
    const einspruch = antworte(gs, "L11", "einspruch").gameState;
    expect(kasse(einspruch, "mensch")).toBeCloseTo(49.2);
    expect(brief(einspruch, "mensch", "L11").antwort!.wirkung).toContainEqual(expect.objectContaining({ art: "vertrauen", punkte: -0.1 }));
    const arm = { ...gs, teams: gs.teams.map((t) => ({ ...t, cash: 0 })) };
    expect(antworte(arm, "L11", "sofort").ok).toBe(true);
  });

  it("die Kasse geht auf: zweite Rate abgebucht, alles zu gleichen Teilen zurueck, nur einmal", () => {
    const gs = antworte(zustellen(spielstand(), "L11"), "L11", "raten").gameState;
    const lauf = (s: GameState) => ereignisseNachSpieltag(amTag(s, 10), { saveId: SAVE, gewertet: 10, naechster: null });
    const fertig = lauf(gs);
    const summe = TEAMS.reduce((s, t) => s + (kasse(fertig, t) - 50), 0);
    expect(summe).toBeLessThanOrEqual(0.001);
    expect(summe).toBeGreaterThan(-0.03);
    expect(ereignisEintraege(fertig).filter((e) => e.nachtrag && e.katalogNr === "L11")).toHaveLength(3);
    const nochmal = lauf(fertig);
    expect(TEAMS.map((t) => kasse(nochmal, t))).toEqual(TEAMS.map((t) => kasse(fertig, t)));
  });

  it("solange ein Brief offen ist, wird nicht abgerechnet", () => {
    const gs = zustellen(spielstand(), "L11");
    const spaeter = ereignisseNachSpieltag(amTag(gs, 5), { saveId: SAVE, gewertet: 5, naechster: 6 });
    expect(ereignisEintraege(spaeter).some((e) => e.nachtrag)).toBe(false);
  });
});

describe("L13 Hitzewelle", () => {
  it("Getraenke kosten und bringen Fans, Nichtstun kostet Fans", () => {
    const gs = zustellen(spielstand(), "L13");
    const getraenke = antworte(gs, "L13", "getraenke").gameState;
    expect(kasse(getraenke, "mensch")).toBeCloseTo(49.7);
    expect(brief(getraenke, "mensch", "L13").antwort!.wirkung).toContainEqual(expect.objectContaining({ art: "fans", prozent: 2 }));
    const nichts = antworte(gs, "L13", "nichts").gameState;
    expect(kasse(nichts, "mensch")).toBe(50);
    expect(brief(nichts, "mensch", "L13").antwort!.wirkung).toContainEqual(expect.objectContaining({ art: "fans", prozent: -2 }));
    expect(brief(gs, "delegiert", "L13").antwort!.optionId).toBe("nichts");
  });
});

describe("L19 Kampfansage", () => {
  const ergebnis = (gs: GameState, mensch: number, ki: number): GameState => ({
    ...gs,
    seasonState: {
      ...gs.seasonState,
      matchdayResults: [{ id: "r5", matchdayId: TAGE[4], seasonId: "season-1" }],
      disciplineResults: [
        { matchdayResultId: "r5", matchdayId: TAGE[4], disciplineSide: "d1", teamId: "mensch", teamPoints: mensch },
        { matchdayResultId: "r5", matchdayId: TAGE[4], disciplineSide: "d1", teamId: "ki", teamPoints: ki },
      ],
    },
  } as unknown as GameState);

  it("loest nur mit Gegner aus", () => {
    const gs = zustellen(spielstand(), "L19");
    expect(brief(gs, "mensch", "L19").titel).toBe("Kampfansage von Klub ki");
    expect(brief(gs, "delegiert", "L19")).toBeUndefined();
  });

  it("Sticheln wirkt sofort", () => {
    const gs = antworte(zustellen(spielstand(), "L19"), "L19", "sticheln").gameState;
    expect(moral(gs, brief(gs, "mensch", "L19"))).toEqual([2]);
  });

  it.each([
    ["Sieg", 5, 1, [4]],
    ["Niederlage", 1, 5, [-2]],
    ["Gleichstand", 3, 3, []],
  ])("Antwort auf dem Platz: %s", (_name, mensch, ki, erwartet) => {
    const gewettet = antworte(zustellen(spielstand(), "L19"), "L19", "platz").gameState;
    const gs = ereignisseNachSpieltag(ergebnis(gewettet, mensch as number, ki as number), { saveId: SAVE, gewertet: 5, naechster: 6 });
    const nachtrag = ereignisEintraege(gs).find((e) => e.teamId === "mensch" && e.nachtrag);
    expect(nachtrag).toBeDefined();
    expect(moral(gs, nachtrag)).toEqual(erwartet);
  });

  it("nach dem Spiel kann man nicht mehr wetten", () => {
    const gs = ergebnis(zustellen(spielstand(), "L19"), 5, 1);
    expect(antworte(gs, "L19", "platz").ok).toBe(false);
  });
});

describe("L08 Wunderkind", () => {
  const mitTalent = (): GameState => {
    const basis = spielstand();
    const talent = { id: "talent", name: "Mika Morgen", rating: 40, birthSeason: 1, age: 17, traitsPositive: [], traitsNegative: [] };
    const lebenslauf = { playerId: "talent", alterBasis: 17, basisSaison: 1, entwicklung: "wunder", verlauf: "regel", abbauStart: 30, abbauTempo: 0.05, karriereEnde: 36 };
    return { ...basis, players: [...basis.players, talent], playerLifecycle: [lebenslauf], playerPotential: [{ playerId: "talent", hiddenPotentialScore: 99 }] } as unknown as GameState;
  };

  it("kommt nur, wenn es ein Talent ohne Vertrag gibt; Merken setzt es auf die Merkliste", () => {
    expect(brief(zustellen(spielstand(), "L08"), "mensch", "L08")).toBeUndefined();
    const gs = zustellen(mitTalent(), "L08");
    expect(brief(gs, "mensch", "L08").text![0]).toContain("Mika Morgen");
    const gemerkt = antworte(gs, "L08", "merken").gameState;
    expect(JSON.stringify(gemerkt.merkliste)).toContain("talent");
    expect(brief(gs, "ki", "L08").antwort!.optionId).toBe("ignorieren");
  });
});

describe("Welt-Meldungen", () => {
  const welt = (extra: Record<string, unknown> = {}, seasonId = "season-2"): GameState => {
    const basis = spielstand();
    return {
      ...basis,
      season: { ...basis.season, id: seasonId },
      schattenWelt: {
        teams: [{ id: AUSLAND.id, k: AUSLAND.kontinent, liga: AUSLAND.ligaStufe, kasse: 5, spieler: [1, 2, 3, 4].map((i) => ({ p: `aus-p${i}` })), kredite: [{ rest: 4, saison: 2 }] }],
        wertung: { vorsaison: { saison: 1, platz: KLUBS.map(() => 1) } },
      },
      seasonState: { ...basis.seasonState, seasonId, ereignisse: { seasonId, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" }, ...extra },
    } as unknown as GameState;
  };
  const ausblick = {
    seasonEconomyFactors: [{ seasonId: "season-2", horizonIndex: 2, factor: 1.1 }],
    ereignisBuch: { version: 1, eintraege: [], ausblickVorsaison: { seasonId: "season-2", wert: 0.9 } },
  };

  it("alles eines Spieltags kommt in EINEM roten Brief mit genau einer Entscheidung", () => {
    const gs = ziehEreignisse(amTag(welt(ausblick), 2), { saveId: SAVE, spieltag: 2 });
    const eigene = ereignisEintraege(gs).filter((e) => e.teamId === "mensch" && e.platz === "welt");
    expect(eigene).toHaveLength(1);
    expect(eigene[0]).toMatchObject({ katalogNr: "WELT", pflicht: true });
    expect(eigene[0]!.teile).toEqual(expect.arrayContaining(["W03", "W08", "W09", "W04"]));
    expect(eigene[0]!.optionen!.map((o) => o.id)).toEqual(["merken", "ignorieren"]);
  });

  it("W03 nur, wenn der Ausblick die Seite wechselt", () => {
    const teile = (s: GameState) => weltBriefFuer(s, ctx(s, "mensch", 2))!.teile;
    expect(teile(welt(ausblick))).toContain("W03");
    expect(teile(welt({ ...ausblick, seasonEconomyFactors: [{ seasonId: "season-2", horizonIndex: 2, factor: 0.8 }] }))).not.toContain("W03");
  });

  it("W08 nennt die Meister der Vorsaison, nicht die von frueher", () => {
    const gs = welt();
    expect(weltBriefFuer(gs, ctx(gs, "mensch", 2))!.brief.text.join(" ")).toContain(`In ${gebietName(AUSLAND.kontinent)} holte`);
    const alt = welt({}, "season-3");
    expect(weltBriefFuer(alt, ctx(alt, "mensch", 2))?.teile ?? []).not.toContain("W08");
  });

  it("W09 merkt die drei staerksten Spieler, die KI laesst es", () => {
    const gs = ziehEreignisse(amTag(welt(), 2), { saveId: SAVE, spieltag: 2 });
    const eigener = ereignisEintraege(gs).find((e) => e.teamId === "mensch" && e.platz === "welt")!;
    const gemerkt = beantworteEreignis(gs, { eintragId: eigener.id, optionId: "merken", von: "mensch", saveId: SAVE }).gameState;
    const liste = JSON.stringify(gemerkt.merkliste);
    expect(liste).toContain("aus-p4");
    expect(liste).not.toContain("aus-p1");
    expect(ereignisEintraege(gs).find((e) => e.teamId === "ki" && e.platz === "welt")!.antwort!.optionId).toBe("ignorieren");
  });

  it("W12 nur nach der Mitte fuer eine echte Groesse im Ausland", () => {
    const gs = welt({ karriereBuch: { saison: 2, entscheidungen: [{ playerId: "aus-p4", ende: true, auslandKlubId: AUSLAND.id, alter: 36 }] } });
    expect(weltBriefFuer(gs, ctx(gs, "mensch", 2))!.teile).not.toContain("W12");
    expect(weltBriefFuer(gs, ctx(gs, "mensch", 12))!.teile).toContain("W12");
    expect(weltBriefFuer(gs, ctx(gs, "mensch", 12))!.brief.text.join(" ")).toContain("Auslandsstar 4 von ");
  });

  it("hoechstens drei Welt-Briefe je Saison und keine Meldung zweimal", () => {
    let gs = welt({ karriereBuch: { saison: 2, entscheidungen: [{ playerId: "aus-p4", ende: true, auslandKlubId: AUSLAND.id, alter: 36 }] } });
    for (let tag = 2; tag <= 20; tag += 1) gs = ziehEreignisse(amTag(gs, tag), { saveId: SAVE, spieltag: tag });
    const eigene = ereignisEintraege(gs).filter((e) => e.teamId === "mensch" && e.platz === "welt");
    expect(eigene.length).toBeLessThanOrEqual(3);
    const teile = eigene.flatMap((e) => e.teile ?? [e.katalogNr]);
    expect(new Set(teile).size).toBe(teile.length);
    expect(eigene.every((e) => e.pflicht)).toBe(true);
    expect(eigene.some(istOffen)).toBe(true);
  });
});
