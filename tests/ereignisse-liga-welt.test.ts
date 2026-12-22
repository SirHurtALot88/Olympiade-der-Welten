import { describe, expect, it } from "vitest";

import schattenTeamsJson from "@/data/source/schatten-teams.json";
import type { GameState } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege, istOffen } from "@/lib/ereignisse/buch";
import { buildEreignisMeldungen } from "@/lib/ereignisse/meldungen";
import type { EreignisNr } from "@/lib/ereignisse/katalog";
import { buecherpruefungDran, gebietName, wunderkindDerSaison } from "@/lib/ereignisse/katalog-liga-welt";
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
    expect(TEAMS.reduce((s, t) => s + (kasse(fertig, t) - 50), 0)).toBeCloseTo(0, 9);
    expect(ereignisEintraege(fertig).filter((e) => e.nachtrag && e.katalogNr === "L11")).toHaveLength(3);
    const nochmal = lauf(fertig);
    expect(TEAMS.map((t) => kasse(nochmal, t))).toEqual(TEAMS.map((t) => kasse(fertig, t)));
  });

  it("Geld entsteht nicht und verschwindet nicht, auch wenn es sich nicht glatt teilen laesst; jeder liest seinen Anteil", () => {
    for (const antwort of ["einspruch", "raten", "sofort"]) {
      let gs = spielstand();
      gs = amTag(gs, 5);
      for (const team of gs.teams) gs = stelleBriefZu(gs, ctx(gs, team.teamId), "L11", "liga", team) ?? gs;
      gs = antworte(gs, "L11", antwort).gameState;
      const vorher = TEAMS.reduce((s, t) => s + kasse(gs, t), 0);
      const fertig = ereignisseNachSpieltag(amTag(gs, 10), { saveId: SAVE, gewertet: 10, naechster: null });
      expect(TEAMS.reduce((s, t) => s + kasse(fertig, t), 0)).toBeCloseTo(150, 9);
      expect(vorher).toBeLessThan(150);
      const nachtraege = ereignisEintraege(fertig).filter((e) => e.nachtrag && e.katalogNr === "L11" && e.text);
      expect(nachtraege[0]!.text![0]).toMatch(/Für euch sind das [0-9]+(,[0-9]{1,2})? C\./);
    }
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

  it("Sticheln wirkt sofort und faellt bei einer Niederlage auf die Fuesse", () => {
    const gewaehlt = antworte(zustellen(spielstand(), "L19"), "L19", "sticheln").gameState;
    expect(moral(gewaehlt, brief(gewaehlt, "mensch", "L19"))).toEqual([2]);
    const nach = (mensch: number, ki: number) => {
      const gs = ereignisseNachSpieltag(ergebnis(gewaehlt, mensch, ki), { saveId: SAVE, gewertet: 5, naechster: 6 });
      return ereignisEintraege(gs).find((e) => e.teamId === "mensch" && e.nachtrag)!;
    };
    expect(nach(1, 5).antwort!.wirkung).toEqual([expect.objectContaining({ art: "moral", punkte: -3 }), expect.objectContaining({ art: "fans", prozent: -1 })]);
    expect(nach(5, 1).antwort!.wirkung).toEqual([]);
  });

  it("Schweigen ist nicht umsonst", () => {
    const gs = antworte(zustellen(spielstand(), "L19"), "L19", "schweigen").gameState;
    expect(moral(gs, brief(gs, "mensch", "L19"))).toEqual([-1]);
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

  it("in etwa jedem dritten Spielstand ist am Geruecht nichts dran, und der Brief verraet es nicht", () => {
    const basis = mitTalent();
    const zweiter = { id: "blind", name: "Nino Nebel", rating: 40, traitsPositive: [], traitsNegative: [] };
    const gs = {
      ...basis,
      players: [...basis.players, zweiter],
      playerLifecycle: [...basis.playerLifecycle!, { ...basis.playerLifecycle![0]!, playerId: "blind" }],
      playerPotential: [...basis.playerPotential!, { playerId: "blind", hiddenPotentialScore: 20 }],
    } as unknown as GameState;
    const laeufe = Array.from({ length: 300 }, (_, i) => wunderkindDerSaison(gs, `stand-${i}|season-1`)!);
    const blind = laeufe.filter((l) => !l.echt);
    expect(blind.length).toBeGreaterThan(70);
    expect(blind.length).toBeLessThan(130);
    expect(blind.every((l) => l.player.id === "blind")).toBe(true);
    expect(laeufe.filter((l) => l.echt).every((l) => l.player.id === "talent")).toBe(true);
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

  it("alles eines Spieltags kommt in EINEM roten Brief, auch W09; Gelesen genuegt, Merken bleibt freiwillig", () => {
    const gs = ziehEreignisse(amTag(welt(ausblick), 2), { saveId: SAVE, spieltag: 2 });
    const eigene = ereignisEintraege(gs).filter((e) => e.teamId === "mensch" && e.platz === "welt");
    expect(eigene).toHaveLength(1);
    expect(eigene[0]).toMatchObject({ katalogNr: "WELT", pflicht: true, art: "schlagzeile" });
    expect(eigene[0]!.teile).toEqual(expect.arrayContaining(["W03", "W08", "W09", "W04"]));
    expect(eigene[0]!.optionen!.map((o) => o.label)).toEqual(["Alle drei merken", "Gelesen"]);
    const meldung = buildEreignisMeldungen({ saveId: SAVE, gameState: gs, teamId: "mensch", createdAt: "" })[0]!;
    expect(meldung.severity).toBe("critical");
    const gelesen = beantworteEreignis(gs, { eintragId: eigene[0]!.id, optionId: "kenntnis", von: "mensch", saveId: SAVE }).gameState;
    expect(gelesen.merkliste?.filter((m) => m.ownerId === "user_local") ?? []).toHaveLength(0);
  });

  it("W03 nur, wenn der Ausblick die Seite wechselt", () => {
    const teile = (s: GameState) => weltBriefFuer(s, ctx(s, "mensch", 2))!.teile;
    expect(teile(welt(ausblick))).toContain("W03");
    const gs = welt(ausblick);
    expect(weltBriefFuer(gs, ctx(gs, "mensch", 2))!.brief.text.join(" ")).toContain("rund 10 % mehr Einnahmen als heute");
    expect(teile(welt({ ...ausblick, seasonEconomyFactors: [{ seasonId: "season-2", horizonIndex: 2, factor: 0.8 }] }))).not.toContain("W03");
  });

  it("W08 nennt die Meister der Vorsaison, nicht die von frueher", () => {
    const gs = welt();
    expect(weltBriefFuer(gs, ctx(gs, "mensch", 2))!.brief.text.join(" ")).toContain(`in ${gebietName(AUSLAND.kontinent)} holte der Klub`);
    const alt = welt({}, "season-3");
    expect(weltBriefFuer(alt, ctx(alt, "mensch", 2))?.teile ?? []).not.toContain("W08");
  });

  it("W09 merkt genau drei Spieler, ausgewaehlt nach dem, was der Klub sieht; die KI laesst es", () => {
    const gs = ziehEreignisse(amTag(welt(), 2), { saveId: SAVE, spieltag: 2 });
    const eigener = ereignisEintraege(gs).find((e) => e.teamId === "mensch" && e.platz === "welt")!;
    expect(eigener.text!.join(" ")).toContain("am meisten wert sein");
    const gemerkt = beantworteEreignis(gs, { eintragId: eigener.id, optionId: "merken", von: "mensch", saveId: SAVE }).gameState;
    // Delegierte Manager merken von selbst, ihre Eintraege liegen auf ihrer eigenen Liste.
    expect(gemerkt.merkliste!.filter((m) => m.ownerId === "user_local")).toHaveLength(3);
    expect(ereignisEintraege(gs).find((e) => e.teamId === "ki" && e.platz === "welt")!.antwort!.optionId).toBe("kenntnis");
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

describe("Welt-Meldungen Teil 2", () => {
  const ZWEITER = KLUBS.find((k) => k.kontinent !== AUSLAND.kontinent)!;
  const welt = (extra: Record<string, unknown> = {}, oben: Record<string, unknown> = {}): GameState => {
    const basis = spielstand();
    return {
      ...basis,
      season: { ...basis.season, id: "season-2" },
      schattenWelt: {
        teams: [
          { id: AUSLAND.id, k: AUSLAND.kontinent, liga: AUSLAND.ligaStufe, kasse: 100, spieler: [1, 2, 3, 4].map((i) => ({ p: `aus-p${i}` })) },
          { id: ZWEITER.id, k: ZWEITER.kontinent, liga: ZWEITER.ligaStufe, kasse: 10, spieler: [] },
        ],
      },
      seasonState: { ...basis.seasonState, seasonId: "season-2", ereignisse: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" }, ...extra },
      ...oben,
    } as unknown as GameState;
  };
  const brief2 = (gs: GameState, tag = 2, teamId = "mensch") => weltBriefFuer(gs, ctx(gs, teamId, tag));
  const textVon = (gs: GameState, tag = 2) => brief2(gs, tag)!.brief.text.join(" ");
  const wechsel = (von: string, zu: string, playerId = "aus-p4") => ({ angebote: [{ id: "a1", seasonId: "season-2", status: "ausgefuehrt", verkaeuferTeamId: von, kaeuferTeamId: zu, playerId }] });

  it("W07 meldet Wechsel ueber die Grenze, aber keine innerhalb unserer Liga", () => {
    expect(textVon(welt(wechsel("ki", AUSLAND.id)))).toContain(`Auslandsstar 4 wechselt vom Klub Klub ki zum Klub ${AUSLAND.name}.`);
    expect(brief2(welt(wechsel("ki", "mensch")))!.teile).not.toContain("W07");
  });

  it("W10 nur beim Klub mit alten Freunden, die Moral +2 bekommen", () => {
    const beziehungen = { spielerBeziehungen: { version: 1, von: { "mensch-p1": { "aus-p4": { laufend: 40, narbe: 0 } } } } };
    const gs = welt({ ...wechsel(AUSLAND.id, "ki"), ...beziehungen });
    expect(brief2(gs)!.teile).toContain("W10");
    expect(brief2(gs, 2, "delegiert")!.teile).not.toContain("W10");
    const mitBrief = ziehEreignisse(amTag(gs, 2), { saveId: SAVE, spieltag: 2 });
    const eigener = ereignisEintraege(mitBrief).find((e) => e.teamId === "mensch" && e.platz === "welt" && e.pflicht)!;
    const gelesen = beantworteEreignis(mitBrief, { eintragId: eigener.id, optionId: eigener.standardOptionId!, von: "mensch", saveId: SAVE }).gameState;
    const wirkung = ereignisEintraege(gelesen).find((e) => e.id === eigener.id)!.antwort!.wirkung;
    expect(wirkung).toContainEqual(expect.objectContaining({ art: "moral", punkte: 2, spielerIds: ["mensch-p1"] }));
  });

  it("W11 nennt nur das Gebiet, nie Namen oder Zahlen, und nur bei auffaellig vielen Talenten", () => {
    const lauf = (playerId: string, entwicklung: string) => ({ playerId, alterBasis: 17, basisSaison: 2, leben: 2, entwicklung, verlauf: "regel", abbauStart: 30, abbauTempo: 0.05, karriereEnde: 36 });
    const viele = welt({}, { playerLifecycle: [1, 2, 3].map((i) => lauf(`aus-p${i}`, "wunder")) });
    const meldung = brief2(viele)!;
    expect(meldung.teile).toContain("W11");
    const text = meldung.brief.text.join(" ");
    expect(text).toContain(`das Gebiet ${gebietName(AUSLAND.kontinent)}`);
    expect(text).not.toContain("Auslandsstar");
    const wenige = welt({}, { playerLifecycle: [lauf("aus-p1", "wunder"), lauf("aus-p2", "normal")] });
    expect(brief2(wenige)!.teile).not.toContain("W11");
  });

  it("W13 ersetzt bei klarem Vorsprung den Konjunktur-Hinweis", () => {
    const boom = { seasonEconomyFactors: [{ seasonId: "season-2", horizonIndex: 0, factor: 1.1 }] };
    expect(brief2(welt(boom))!.teile).toContain("W13");
    expect(brief2(welt(boom))!.teile).not.toContain("W04");
    expect(brief2(welt())!.teile).not.toContain("W13");
    const gleich = welt(boom);
    gleich.schattenWelt!.teams[1]!.kasse = 95;
    expect(brief2(gleich)!.teile).toEqual(expect.arrayContaining(["W04"]));
    expect(brief2(gleich)!.teile).not.toContain("W13");
  });

  it("W14 nur bei einer langen Verletzung eines Auslandsstars", () => {
    const mit = (dauer: number) => {
      const gs = welt();
      gs.schattenWelt!.wertung = { version: 1, saison: 2, bisSpieltag: 5, tabelle: [], duelle: [], pp: [], verletzungen: [["aus-p4", 5, dauer, "Kreuzbandriss"]] } as never;
      return brief2(gs, 6);
    };
    expect(mit(5)!.brief.text.join(" ")).toContain("Auslandsstar 4");
    expect(mit(1)?.teile ?? []).not.toContain("W14");
  });

  it("W15 kommt, wenn ein frueherer Spieler im Ausland Meister wurde", () => {
    const gs = welt({}, { transferHistory: [{ playerId: "aus-p1", fromTeamId: "mensch", transferType: "sell" }] });
    gs.schattenWelt!.wertung = { version: 1, saison: 2, bisSpieltag: 0, tabelle: [], duelle: [], pp: [], vorsaison: { saison: 1, platz: KLUBS.map(() => 1) } } as never;
    expect(brief2(gs)!.teile).toContain("W15");
    expect(brief2(gs)!.brief.text.join(" ")).toContain("Auslandsstar 1, früher bei euch");
    expect(brief2(gs, 2, "ki")!.teile).not.toContain("W15");
  });

  it("W16 zeigt Raenge und Namen, keine Kontostaende", () => {
    const meldung = brief2(welt())!;
    expect(meldung.teile).toContain("W16");
    const text = meldung.brief.text.join(" ");
    expect(text).toContain("Ihr steht auf Platz");
    expect(text).not.toMatch(/[0-9] C\b/);
  });
});

describe("L03/L24 Die Besten der Halbserie", () => {
  const mitSpieltag = (): GameState => {
    const basis = spielstand();
    const leistung = (teamId: string, playerId: string, wert: number, rang: number) => ({
      id: `r1:${playerId}`, matchdayResultId: "r1", teamId, playerId, activePlayerId: null, disciplineId: "d", disciplineSide: "d1", slotIndex: rang - 1,
      baseValue: wert, finalPlayerScore: wert, scoreContribution: wert, rankInTeam: rang,
    });
    return {
      ...basis,
      disciplines: [{ id: "d", name: "Disziplin", category: "power" }],
      seasonState: {
        ...basis.seasonState,
        matchdayResults: [{ id: "r1", matchdayId: TAGE[0], seasonId: "season-1", status: "preview_applied" }],
        disciplineResults: ["mensch", "ki"].map((teamId) => ({ id: teamId, matchdayResultId: "r1", matchdayId: TAGE[0], disciplineId: "d", disciplineSide: "d1", teamId, totalScore: 100, teamPoints: 2, rank: 1 })),
        playerDisciplinePerformances: [...[1, 2, 3, 4].map((i) => leistung("mensch", `mensch-p${i}`, 60 - i, i)), ...[1, 2, 3, 4].map((i) => leistung("ki", `ki-p${i}`, 40 - i, i))],
      },
    } as unknown as GameState;
  };

  it("nach dem letzten Spieltag der Halbserie ein Bericht je Klub, Moral +3 nur fuer die eigenen Geehrten, nur einmal", () => {
    const lauf = (gs: GameState) => ereignisseNachSpieltag(amTag(gs, 10), { saveId: SAVE, gewertet: 10, naechster: 11 });
    const gs = lauf(mitSpieltag());
    const berichte = ereignisEintraege(gs).filter((e) => e.katalogNr === "L24");
    expect(berichte.map((e) => e.teamId).sort()).toEqual([...TEAMS].sort());
    const moralVon = (teamId: string) => berichte.find((e) => e.teamId === teamId)!.antwort!.wirkung.flatMap((f) => (f.art === "moral" ? [[f.punkte, f.spielerIds.length]] : []));
    const geehrt = moralVon("mensch")[0]!;
    expect(geehrt[0]).toBe(3);
    expect(geehrt[1]! + (moralVon("ki")[0]?.[1] ?? 0)).toBe(6);
    expect(moralVon("delegiert")).toEqual([]);
    expect(ereignisEintraege(lauf(gs)).filter((e) => e.katalogNr === "L24")).toHaveLength(3);
  });

  it("mitten in der Halbserie kommt nichts", () => {
    const gs = ereignisseNachSpieltag(amTag(mitSpieltag(), 5), { saveId: SAVE, gewertet: 5, naechster: 6 });
    expect(ereignisEintraege(gs).some((e) => e.katalogNr === "L24")).toBe(false);
  });
});
