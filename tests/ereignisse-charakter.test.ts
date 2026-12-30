import { describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";

// Fans zaehlen nur mit aktiver Arena (in neuen Spielen der Normalfall).
vi.mock("@/lib/arena/arena-regel", async (orig) => ({ ...(await orig<typeof import("@/lib/arena/arena-regel")>()), arenaAktiv: () => true }));
import { beantworteEreignis, wirkungFuer } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { haltungVon, MORAL, wichtigkeitVon } from "@/lib/ereignisse/charakter";
import { EREIGNIS_VORLAGEN } from "@/lib/ereignisse/katalog";
import { stelleBriefZu } from "@/lib/ereignisse/takt";
import { folgenMarkenVon } from "@/lib/ereignisse/texte";
import { buildMoralGekippt } from "@/lib/foundation/inbox-neue-meldungen";

const TAGE = Array.from({ length: 20 }, (_, i) => `season-1-md-${i + 1}`);

/** Zehn Spieler: p1 ist der staerkste (Star), p5 Stammspieler, p10 Ergaenzung. */
function spielstand(zuege: Record<string, string[]> = {}, controlMode: "manual" | "ai" = "manual"): GameState {
  const spieler = Array.from({ length: 10 }, (_, i) => `p${i + 1}`).map((id, i) => ({
    id, name: id.toUpperCase(), rating: 90 - i * 5, traitsPositive: zuege[id] ?? [], traitsNegative: [] as string[],
  }));
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: TAGE },
    matchdayState: { matchdayId: TAGE[4] },
    teams: [{ teamId: "t", name: "t", cash: 50, humanControlled: controlMode === "manual" }],
    players: spieler,
    rosters: spieler.map((p) => ({ teamId: "t", playerId: p.id, contractLength: 2 })),
    disciplines: [],
    playerMoraleState: spieler.map((p) => ({ playerId: p.id, teamId: "t", morale: 60 })),
    seasonState: {
      seasonId: "season-1",
      teamControlSettings: { t: { controlMode } },
      // p1 und p2 haben als einzige gespielt: "von der Bank" sind damit andere als die zwei Besten.
      lineupDrafts: [{ teamId: "t", seasonId: "season-1", matchdayId: TAGE[0], entries: [{ playerId: "p1", activePlayerId: "p1" }, { playerId: "p2", activePlayerId: "p2" }] }],
    },
  } as unknown as GameState;
}

const ctx = (gameState: GameState) => ({ gameState, teamId: "t", saveId: "s", seasonId: "season-1", spieltag: 5, halbserie: 1 as const });
const stadtfest = (gs: GameState) => EREIGNIS_VORLAGEN.L18.baue(ctx(gs))!;
const summe = (gs: GameState, id: string, art: "fans" | "moral") =>
  stadtfest(gs).optionen.find((o) => o.id === id)!.folgen.reduce((s, f) => s + (f.art === "fans" && art === "fans" ? f.prozent : f.art === "moral" && art === "moral" ? f.punkte : 0), 0);

describe("Ereignisse: Charakter und Wichtigkeit", () => {
  it("Wichtigkeit aus Kaderrang, ein gegebenes Rollen-Versprechen geht vor", () => {
    const gs = spielstand();
    expect(["p1", "p5", "p10"].map((id) => wichtigkeitVon(gs, "t", id))).toEqual(["star", "stamm", "ergaenzung"]);
    gs.rosters[9]!.rollenVersprechen = { rolle: "star", quote: 0.75, seasonId: "season-1", gegebenAm: null };
    expect(wichtigkeitVon(gs, "t", "p10")).toBe("star");
  });

  it("Haltung aus den Wesenszuegen, Gleichstand ist neutral", () => {
    const haltung = (positive: string[], negative: string[] = []) => haltungVon({ traitsPositive: positive, traitsNegative: negative }, "auftritt").haltung;
    expect(haltung(["FanFavorite"])).toBe("mag");
    expect(haltung([], ["Lazy"])).toBe("stoert");
    expect(haltung(["Eloquent"], ["Lazy"])).toBe("neutral");
    expect(haltung([])).toBe("neutral");
  });

  it("Stadtfest: die Besten bringen mehr Fans und leiden staerker, wenn sie keine Lust haben", () => {
    const gs = spielstand({ p1: ["Lazy"], p2: ["Timid"], p3: ["FanFavorite"], p10: ["FanFavorite"] });
    expect(summe(gs, "beste", "fans")).toBeGreaterThan(summe(gs, "zwei", "fans"));
    expect(summe(gs, "beste", "moral")).toBe(2 * MORAL.auftritt.stoert.star);
    // Wer solche Auftritte mag, gewinnt sogar etwas.
    expect(summe(gs, "zwei", "moral")).toBeGreaterThan(0);
    expect(folgenMarkenVon(stadtfest(gs).optionen.find((o) => o.id === "beste")!.folgen).map((m) => m.text)).toContain("P1 Moral −12: will den freien Tag");
  });

  it("gezeigt = gebucht: die Buchung schreibt genau die Folgen, die vorher am Brief stehen", () => {
    const basis = spielstand({ p1: ["Lazy"] });
    const gs = stelleBriefZu(basis, ctx(basis), "L18", "liga", basis.teams[0]!)!;
    const eintrag = ereignisEintraege(gs)[0]!;
    const gezeigt = wirkungFuer(gs, eintrag, eintrag.optionen!.find((o) => o.id === "beste")!);
    const nachher = beantworteEreignis(gs, { eintragId: eintrag.id, optionId: "beste", von: "mensch", saveId: "s" }).gameState;
    expect(ereignisEintraege(nachher)[0]!.antwort!.wirkung).toEqual(gezeigt);
    expect(nachher.playerMoraleState!.find((m) => m.playerId === "p1")!.morale).toBe(60 + MORAL.auftritt.stoert.star);
  });

  it("KI waehlt nach denselben Zahlen: Stars ohne Lust bleiben zu Hause, Stars mit Lust gehen hin", () => {
    const wahl = (zuege: Record<string, string[]>) => {
      const basis = spielstand(zuege, "ai");
      return ereignisEintraege(stelleBriefZu(basis, ctx(basis), "L18", "liga", basis.teams[0]!)!)[0]!.antwort!.optionId;
    };
    expect(wahl({ p1: ["FanFavorite"], p2: ["FanFavorite"] })).toBe("beste");
    expect(wahl({ p1: ["Lazy"], p2: ["Lazy"] })).toBe("stand");
  });

  it("Stadtfest: von der Bank und die zwei Besten sind nie dieselben", () => {
    const gs = spielstand();
    gs.seasonState.lineupDrafts = [];
    const [bank, beste] = ["zwei", "beste"].map((id) => stadtfest(gs).optionen.find((o) => o.id === id)!.folgen.flatMap((f) => (f.art === "moral" ? f.spielerIds : [])));
    expect(bank.filter((id) => beste.includes(id))).toEqual([]);
  });

  it("Moral gekippt nennt den Brief, wenn der Abfall daher kommt", () => {
    const basis = spielstand({ p1: ["Lazy"] });
    const gs = stelleBriefZu(basis, ctx(basis), "L18", "liga", basis.teams[0]!)!;
    const nach = beantworteEreignis(gs, { eintragId: ereignisEintraege(gs)[0]!.id, optionId: "beste", von: "mensch", saveId: "s" }).gameState;
    nach.playerMoraleState = nach.playerMoraleState!.map((m) => ({ ...m, vorher: { morale: 60, matchdayId: TAGE[3]! }, reasons: [] }));
    const meldungen = buildMoralGekippt({ saveId: "s", gameState: nach, team: nach.teams[0]!, roster: nach.rosters, playerById: new Map(nach.players.map((p) => [p.id, p])), createdAt: "x" } as unknown as Parameters<typeof buildMoralGekippt>[0]);
    expect(meldungen.find((m) => m.playerId === "p1")!.description).toContain("deine Antwort auf „Stadtfest am Wochenende“");
  });

  it("jede Vorlage sagt, welche Wesenszuege bei ihr zaehlen", () => {
    for (const v of Object.values(EREIGNIS_VORLAGEN)) expect(Array.isArray(v.charakter)).toBe(true);
    expect(Object.values(EREIGNIS_VORLAGEN).filter((v) => v.charakter.length).map((v) => v.nr).sort()).toEqual(["E05", "L18", "S03", "S16", "S37", "T05", "T32"]);
  });
});
