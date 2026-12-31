/**
 * PRESSE P2 „Gerüchte“ (Menschen-Teil "presse-geruechte"): nur aus echtem Angebot oder Interesse, jedes dritte eine Ente mit
 * Richtigstellung, Merkliste eines Menschen nie, Wortwahl sagt / heißt es / gemunkelt, keine Summen.
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { geruechtSpieler, presseGeruechte, type PresseGeruecht } from "@/lib/morale/presse-geruechte";
import { menschenPresseGeruechte } from "@/lib/season/menschen/presse-geruechte";
import { MENSCHEN_NACHRUESTBAR, MENSCHEN_TEILE } from "@/lib/resolve/menschen-regel";
import { geruechtKandidaten } from "@/lib/zeitung/bausteine-geruechte";
import type { Lage } from "@/lib/zeitung/baustein";
import { klartext, klubSatz, spielerSatz } from "@/lib/zeitung/sprache";

const MD = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);
const KLUBS = ["M", "A", "B", "C", "D", "E"];
const stempel = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };

type Angebot = { kaeufer: string; spieler: string };

/** Sechs Klubs (M = Mensch), je drei Spieler mit auslaufendem Vertrag. */
function spielstand(opt: { angebote?: Angebot[]; teile?: string[]; merkliste?: string[] } = {}): GameState {
  const spieler = KLUBS.flatMap((t) => [1, 2, 3].map((i) => ({ t, id: `${t}-p${i}` })));
  return {
    season: { id: "season-1", matchdayIds: MD, currentMatchday: 7 },
    matchdayState: { matchdayId: "md-7" },
    teams: KLUBS.map((teamId) => ({ teamId, name: teamId, humanControlled: teamId === "M" })),
    players: spieler.map((s) => ({ id: s.id, name: s.id })),
    rosters: spieler.map((s) => ({ id: s.id, teamId: s.t, playerId: s.id, contractLength: 1, salary: 4 })),
    disciplines: [],
    transferHistory: [],
    seasonState: {
      seasonId: "season-1",
      menschenRegel: { ...stempel, teile: opt.teile ?? ["presse-geruechte"] },
      teamControlSettings: { M: { controlMode: "manual", ownerId: "user_local" } },
      matchdayResults: [],
      disciplineResults: [],
      playerDisciplinePerformances: [],
      transferWishlist: (opt.merkliste ?? []).map((playerId) => ({ seasonId: "season-1", teamId: "M", playerId })),
      angebote: (opt.angebote ?? []).map((a, i) => ({ id: `a${i}`, seasonId: "season-1", status: "offen", kaeuferTeamId: a.kaeufer, playerId: a.spieler, betrag: 33 })),
    },
  } as unknown as GameState;
}

const lauf = (gs: GameState, gewertet: number) => menschenPresseGeruechte(gs, { saveId: "s", matchdayId: MD[gewertet - 1]!, gewertet, naechster: gewertet + 1 });

function lage(gs: GameState, nr: number): Lage {
  const klubs = new Map(KLUBS.map((id) => [id, { ...klubSatz(id, id), id, name: id, mensch: id === "M", fans: 0, staerkeRang: null, bild: null }]));
  const spieler = (id: string) => ({ ...spielerSatz(id, id, "m"), id, name: id, klubId: id.slice(0, 1), klasse: "", bild: null, roh: {} });
  return { nr, saison: { gameState: gs, klubs, andere: new Map(), spieler } } as unknown as Lage;
}

const meldungen = (gs: GameState, nr: number) =>
  geruechtKandidaten(lage(gs, nr)).map((k) => {
    const inhalt = k.baue("D");
    return { z: k.z, text: [inhalt.titel, ...inhalt.text].map((t) => (typeof t === "string" ? t : klartext(t!))).join(" ") };
  });

describe("Presse P2 Gerüchte", () => {
  it("der Teil ist gebaut und nachrüstbar", () => {
    expect(MENSCHEN_TEILE).toContain("presse-geruechte");
    expect(MENSCHEN_NACHRUESTBAR).toContain("presse-geruechte");
  });

  it("ohne Teil passiert nichts", () => {
    const gs = spielstand({ teile: [], angebote: [{ kaeufer: "A", spieler: "M-p1" }] });
    expect(lauf(gs, 7)).toBe(gs);
  });

  it("die Merkliste eines Menschen wird nie zum Gerücht", () => {
    expect(presseGeruechte(lauf(spielstand({ merkliste: ["A-p1"] }), 7))).toHaveLength(0);
  });

  it("ein abgegebenes Angebot eines Menschen sickert durch, ohne Summe, höchstens eines je Spieltag", () => {
    const gs = lauf(lauf(spielstand({ angebote: [{ kaeufer: "M", spieler: "A-p1" }, { kaeufer: "M", spieler: "B-p1" }] }), 7), 7);
    const g = presseGeruechte(gs);
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ art: "angebot", zielTeamId: "M", spieltag: 7 });
    const [m] = meldungen(gs, 7);
    expect(m!.z).toBe("K17");
    expect(m!.text).toMatch(/sagt/);
    expect(m!.text).not.toMatch(/33|heißt es|[Gg]emunkelt/);
  });

  it("jedes dritte ist eine Ente, sie wird zwei Spieltage später einmal richtiggestellt", () => {
    let gs = spielstand({ angebote: [{ kaeufer: "M", spieler: "A-p1" }, { kaeufer: "A", spieler: "B-p1" }, { kaeufer: "B", spieler: "C-p1" }] });
    gs = lauf(lauf(lauf(gs, 7), 8), 9);
    const ente = presseGeruechte(gs)[2]!;
    expect(presseGeruechte(gs).map((g) => g.art)).toEqual(["angebot", "angebot", "ente"]);
    expect(ente.zielTeamId).not.toBe("M");
    expect(ente.kern).toBeDefined();
    expect(meldungen(gs, 9)[0]!.text).toMatch(/[Gg]emunkelt|im Visier|Wechselt/);
    gs = lauf(lauf(gs, 10), 11);
    expect(presseGeruechte(gs)[2]!.korrigiert).toBe(11);
    expect(meldungen(gs, 11).filter((m) => m.z === "K17k")).toHaveLength(1);
    gs = lauf(gs, 12);
    expect(presseGeruechte(gs)[2]!.korrigiert).toBe(11);
    expect(meldungen(gs, 12).filter((m) => m.z === "K17k")).toHaveLength(0);
  });

  it("„gemunkelt“ ist nicht immer falsch: das zweite Gerücht ist echtes Interesse im selben Ton", () => {
    const gs0 = spielstand({ angebote: [{ kaeufer: "M", spieler: "A-p1" }] });
    const gs = { ...gs0, seasonState: { ...gs0.seasonState, transferWishlist: [{ seasonId: "season-1", teamId: "C", playerId: "B-p1" }] } } as unknown as GameState;
    const nach = lauf(lauf(gs, 7), 8);
    expect(presseGeruechte(nach)[1]).toMatchObject({ art: "lose", zielTeamId: "C", playerId: "B-p1" });
    expect(meldungen(nach, 8)[0]!.text).toMatch(/[Gg]emunkelt|Wechselt|Thema/);
  });

  it("die Liga schaut drei Spieltage lang hin, nach einer Richtigstellung nicht mehr", () => {
    const eintrag = { id: "x", seasonId: "season-1", spieltag: 6, playerId: "A-p1", besitzerTeamId: "A", zielTeamId: "B", art: "wunsch" } as PresseGeruecht;
    const mit = (g: PresseGeruecht) => {
      const gs = spielstand();
      return { ...gs, seasonState: { ...gs.seasonState, presseGeruechte: [g] } };
    };
    expect(geruechtSpieler(mit(eintrag)).has("A-p1")).toBe(true);
    expect(geruechtSpieler(mit({ ...eintrag, spieltag: 2 })).size).toBe(0);
    expect(geruechtSpieler(mit({ ...eintrag, korrigiert: 7 })).size).toBe(0);
  });
});
