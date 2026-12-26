import { describe, expect, it } from "vitest";

import { entscheideKarriereEnden, weiterChance } from "@/lib/alter/karriere-ende";
import { karriereVorzeichenNachSpieltag, meldeKarriereEntscheidungen } from "@/lib/alter/karriere-vorzeichen";
import { grosseSaisonZugesagt, nachfolgerGesuchtFuer, vorzeichenDerSaison } from "@/lib/alter/karriere-vorzeichen-lesen";
import type { GameState, PlayerLifecycleRecord } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege, istOffen, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { buildEreignisMeldungen } from "@/lib/ereignisse/meldungen";
import { ereignisseNachSpieltag } from "@/lib/ereignisse/takt";
import { scoutAuftragStand } from "@/lib/scouting/scout-auftraege";

const TAGE = Array.from({ length: 20 }, (_, i) => `season-1-md-${i + 1}`);
const TEAMS = ["mensch", "delegiert", "ki"];
const kontext = { saveId: "s", matchdayId: TAGE[0]!, gewertet: 1, naechster: 2 };
const stempel = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };

/** Je Team: "alt" (35, macht noch lange weiter), "faellig" (36, Karriereende-Alter erreicht), "jung" (25). */
const ALTER = { alt: 35, faellig: 36, jung: 25 } as const;
const ENDE = { alt: 40, faellig: 36, jung: 34 } as const;
type Art = keyof typeof ALTER;
const ARTEN = Object.keys(ALTER) as Art[];

function spielstand(teile: string[] = ["karriere"], ende: Record<Art, number> = ENDE): GameState {
  const spieler = TEAMS.flatMap((t) =>
    ARTEN.map((art) => ({
      id: `${t}-${art}`,
      name: `${t} ${art}`,
      rating: art === "jung" ? 70 : 60,
      className: "Krieger",
      traitsPositive: [],
      traitsNegative: [],
      coreStats: { pow: 50, spe: 50, men: 50, soc: 50 },
      attributeSheetStats: {},
    })),
  );
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", matchdayIds: TAGE },
    matchdayState: { matchdayId: TAGE[1] },
    gamePhase: "season_active",
    teams: TEAMS.map((teamId) => ({ teamId, name: teamId, cash: 50, humanControlled: teamId !== "ki" })),
    players: spieler,
    rosters: spieler.map((p) => ({ id: `r-${p.id}`, teamId: p.id.split("-")[0], playerId: p.id, contractLength: 2, salary: 1 })),
    playerLifecycle: spieler.map((p) => {
      const art = p.id.split("-")[1] as Art;
      return { playerId: p.id, alterBasis: ALTER[art], basisSaison: 1, entwicklung: "normal", verlauf: "regel", abbauStart: 30, abbauTempo: 0.04, karriereEnde: ende[art], leben: 1 } as PlayerLifecycleRecord;
    }),
    playerMoraleState: spieler.map((p) => ({ playerId: p.id, teamId: p.id.split("-")[0], morale: 60 })),
    disciplines: [],
    seasonState: {
      seasonId: "season-1",
      menschenRegel: { ...stempel, teile },
      ereignisse: stempel,
      karriereEnde: stempel,
      alterRegel: stempel,
      scoutAuftragRegel: stempel,
      teamControlSettings: {
        mensch: { controlMode: "manual", ownerId: "user_local" },
        delegiert: { controlMode: "manual", ownerId: "ramona_local", delegation: { stufe: "halbautomatik" } },
        ki: { controlMode: "ai" },
      },
      matchdayResults: TAGE.slice(0, 1).map((matchdayId) => ({ id: matchdayId, seasonId: "season-1", matchdayId })),
      disciplineResults: [],
      lineupDrafts: [],
    },
  } as unknown as GameState;
}

const briefe = (gs: GameState, teamId: string) => ereignisEintraege(gs).filter((e) => e.katalogNr === "KV1" && e.teamId === teamId);
const zurMitte = (gs: GameState): GameState => ({
  ...gs,
  seasonState: { ...gs.seasonState, matchdayResults: TAGE.slice(0, 10).map((matchdayId) => ({ id: matchdayId, seasonId: "season-1", matchdayId })) as never },
});
const antworte = (gs: GameState, playerId: string, optionId: string) =>
  beantworteEreignis(gs, { eintragId: briefe(gs, "mensch").find((e) => e.spielerId === playerId)!.id, optionId, von: "mensch", saveId: "s" });

describe("Karriere-Vorzeichen: das Zeichen verraet nichts", () => {
  it("kommt ab 33 zu allen, auch zu denen, die noch lange weitermachen", () => {
    const gs = karriereVorzeichenNachSpieltag(spielstand(), kontext);
    expect(vorzeichenDerSaison(gs).map((v) => v.playerId).sort()).toEqual(TEAMS.flatMap((t) => [`${t}-alt`, `${t}-faellig`]).sort());
    expect(briefe(gs, "mensch").map((e) => e.titel).sort()).toEqual(["mensch alt denkt übers Karriereende nach", "mensch faellig denkt übers Karriereende nach"]);
  });

  it("haengt an keinem verdeckten Wert: mit vertauschten Karriereende-Altern ist alles Zeichen fuer Zeichen gleich", () => {
    const a = karriereVorzeichenNachSpieltag(spielstand(), kontext);
    const b = karriereVorzeichenNachSpieltag(spielstand(["karriere"], { alt: 36, faellig: 40, jung: 26 }), kontext);
    expect(b.seasonState.ereignisBuch).toEqual(a.seasonState.ereignisBuch);
    expect(b.seasonState.karriereVorzeichen).toEqual(a.seasonState.karriereVorzeichen);
  });

  it("einmal je Saison; ohne Teil dieselbe Referenz", () => {
    const gs = karriereVorzeichenNachSpieltag(spielstand(), kontext);
    expect(karriereVorzeichenNachSpieltag(gs, { ...kontext, gewertet: 2, naechster: 3 })).toBe(gs);
    const ohne = spielstand(["derby"]);
    expect(karriereVorzeichenNachSpieltag(ohne, kontext)).toBe(ohne);
    expect(meldeKarriereEntscheidungen(entscheideKarriereEnden("s", zurMitte(ohne))).seasonState.ereignisBuch).toBeUndefined();
  });
});

/** Kader mit vielen Aelteren: im Team "mensch" kommen drei weitere dazu. */
function mitVielenAelteren(ende: number): GameState {
  const gs = spielstand();
  const vorlage = gs.players[0]!;
  const ids = ["x1", "x2", "x3"].map((x) => `mensch-${x}`);
  return {
    ...gs,
    players: [...gs.players, ...ids.map((id, i) => ({ ...vorlage, id, name: id, rating: 30 - i }))],
    rosters: [...gs.rosters, ...ids.map((id) => ({ id: `r-${id}`, teamId: "mensch", playerId: id, contractLength: 2, salary: 1 }))],
    playerLifecycle: [...gs.playerLifecycle!, ...ids.map((id) => ({ ...gs.playerLifecycle![0]!, playerId: id, alterBasis: 34, karriereEnde: ende }))],
  } as unknown as GameState;
}

describe("Karriere-Vorzeichen: viele Aeltere", () => {
  it("hoechstens zwei Briefe, der Rest in einer Meldung, ohne Blick auf das Karriereende", () => {
    const a = karriereVorzeichenNachSpieltag(mitVielenAelteren(34), kontext);
    const eintraege = briefe(a, "mensch");
    expect(eintraege.filter((e) => e.art === "brief")).toHaveLength(2);
    const sammel = eintraege.filter((e) => e.art === "bericht");
    expect(sammel).toHaveLength(1);
    expect(sammel[0]!.knopf?.ansicht).toBe("scoutingCenterV2");
    expect(vorzeichenDerSaison(a).filter((v) => v.teamId === "mensch")).toHaveLength(5);
    const b = karriereVorzeichenNachSpieltag(mitVielenAelteren(45), kontext);
    expect(b.seasonState.ereignisBuch).toEqual(a.seasonState.ereignisBuch);
  });
});

describe("Karriere-Vorzeichen: die Wahl", () => {
  it("nach zwei Spieltagen ohne Antwort gilt Abwarten und der Brief ist erledigt", () => {
    let gs = karriereVorzeichenNachSpieltag(spielstand(), kontext);
    for (const gewertet of [2, 3]) gs = ereignisseNachSpieltag(gs, { saveId: "s", gewertet, naechster: gewertet + 1 });
    const meine = briefe(gs, "mensch");
    expect(meine.map((e) => [e.antwort?.optionId, e.antwort?.von])).toEqual([["abwarten", "frist"], ["abwarten", "frist"]]);
    const spaeter = { ...gs, matchdayState: { ...gs.matchdayState, matchdayId: TAGE[10]! } };
    const meldungen = buildEreignisMeldungen({ saveId: "s", gameState: spaeter, teamId: "mensch", createdAt: "" }).filter((m) => m.title.includes("Karriereende"));
    expect(meldungen.map((m) => m.status)).toEqual(["done", "done"]);
  });

  it("Mensch hat den Brief offen, delegiert wartet ab, KI waehlt sofort", () => {
    const gs = karriereVorzeichenNachSpieltag(spielstand(), kontext);
    expect(briefe(gs, "mensch").every((e) => istOffen(e) && e.optionen?.length === 3 && e.fristSpieltage === 2)).toBe(true);
    expect(briefe(gs, "delegiert").map((e) => e.antwort?.optionId)).toEqual(["abwarten", "abwarten"]);
    for (const e of briefe(gs, "ki")) {
      expect(e.antwort?.von).toBe("ki");
      expect(e.optionen).toBeUndefined();
    }
    expect(vorzeichenDerSaison(gs).filter((v) => v.teamId === "ki").every((v) => v.wahl)).toBe(true);
  });

  it("grosse Saison = Einsatz-Zusage; gebrochen zaehlt sie nicht mehr", () => {
    const gs = antworte(karriereVorzeichenNachSpieltag(spielstand(), kontext), "mensch-faellig", "letzte_saison").gameState;
    const brief = briefe(gs, "mensch").find((e) => e.spielerId === "mensch-faellig")!;
    expect(brief.zusage).toMatchObject({ einsaetze: 5, spieltage: 8, status: "offen" });
    expect(grosseSaisonZugesagt(gs, "mensch", "mensch-faellig")).toBe(true);
    const gebrochen = mitEreignisBuch(gs, ereignisEintraege(gs).map((e) => (e.id === brief.id ? { ...e, zusage: { ...e.zusage!, status: "gebrochen" as const } } : e)));
    expect(grosseSaisonZugesagt(gebrochen, "mensch", "mensch-faellig")).toBe(false);
    const basis = { zusatzJahre: 0, verlauf: "regel" as const, ehrgeiz: 50, professionalitaet: 50, verletzt: false, teamDrittel: null };
    expect(weiterChance({ ...basis, grosseSaison: true })).toBeCloseTo(weiterChance(basis) + 0.1, 5);
    const chance = (stand: GameState) => entscheideKarriereEnden("s", zurMitte(stand)).seasonState.karriereBuch!.entscheidungen.find((e) => e.playerId === "mensch-faellig")!.chance;
    expect(chance(gs)).toBeGreaterThan(chance(gebrochen));
  });

  it("Ersatz suchen legt ein Suchprofil an und die KI-Kaufplanung rechnet ohne den Spieler", () => {
    const gs = antworte(karriereVorzeichenNachSpieltag(spielstand(), kontext), "mensch-alt", "ersatz").gameState;
    expect(scoutAuftragStand(gs, "mensch").auftraege[0]?.filter.profil).toEqual({ klassen: ["Krieger"], alter: ["u21", "21-23", "24-27"] });
    expect([...nachfolgerGesuchtFuer(gs, "mensch")]).toEqual(["mensch-alt"]);
  });
});

describe("Karriere-Vorzeichen: Meldung zur Saisonmitte", () => {
  const mitte = meldeKarriereEntscheidungen(entscheideKarriereEnden("s", zurMitte(karriereVorzeichenNachSpieltag(spielstand(), kontext))));
  const meldung = (gs: GameState, teamId: string) => briefe(gs, teamId).find((e) => e.art === "bericht");

  it("eigene Klubs erfahren es, KI-Klubs nicht; zweimal aufgerufen aendert nichts", () => {
    expect(meldung(mitte, "mensch")?.spieltag).toBe(11);
    expect(meldung(mitte, "delegiert")).toBeDefined();
    expect(meldung(mitte, "ki")).toBeUndefined();
    expect(meldeKarriereEntscheidungen(mitte)).toBe(mitte);
  });

  it("„haengt dran“ und „noch nicht so weit“ klingen gleich, und wer ohne Vorzeichen weitermacht, kommt nicht vor", () => {
    const text = meldung(mitte, "mensch")!.text!.join(" ");
    const buch = mitte.seasonState.karriereBuch!;
    const gehtFaellig = buch.entscheidungen.find((e) => e.playerId === "mensch-faellig")!.ende;
    expect(text).toContain(gehtFaellig ? "mensch alt macht weiter." : "mensch alt und mensch faellig machen weiter.");
    expect(text).not.toContain("jung");
    const bericht = meldung(mitte, "mensch")!;
    expect(bericht.spielerId).toMatch(/^mensch-/);
    expect(bericht.text!.at(-1)).toContain("„");
    expect(Boolean(bericht.knopf)).toBe(gehtFaellig);
    expect(text).not.toMatch(/noch (ein|eine) (Jahr|Saison)|nächste Saison|%/);
  });
});
