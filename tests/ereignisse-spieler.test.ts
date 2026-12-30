import { describe, expect, it, vi } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";

// Fans zaehlen nur mit aktiver Arena (in neuen Spielen der Normalfall).
vi.mock("@/lib/arena/arena-regel", async (orig) => ({ ...(await orig<typeof import("@/lib/arena/arena-regel")>()), arenaAktiv: () => true }));
// Alter und uebliches Gehalt haengen an Lebenslauf und Marktwerten: hier zaehlen die Werte am Testspieler.
vi.mock("@/lib/alter/lebenslauf", async (orig) => ({
  ...(await orig<typeof import("@/lib/alter/lebenslauf")>()),
  alterVonSpieler: (gs: { players?: { id: string; age?: number }[] }, id: string) => gs.players?.find((p) => p.id === id)?.age ?? null,
}));
vi.mock("@/lib/contracts/normale-forderung", async (orig) => ({ ...(await orig<typeof import("@/lib/contracts/normale-forderung")>()), normaleGehaltsForderung: () => 5 }));
// Die Kaeufersuche braucht die ganze Schatten-Welt: hier reicht, dass ein Klub Interesse hat.
vi.mock("@/lib/schatten/auslands-angebote", async (orig) => ({
  ...(await orig<typeof import("@/lib/schatten/auslands-angebote")>()),
  sucheAuslandsKaeufer: (_gs: unknown, ziele: { playerId: string }[]) => new Map(ziele.map((z) => [z.playerId, [{ klubId: "x", name: "FC Ferne", preis: 1 }]])),
}));
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { buildKontoauszuege } from "@/lib/finance/kontoauszug";
import { ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { standDrin } from "@/lib/ereignisse/katalog-spieler";
import { EREIGNIS_VORLAGEN, type EreignisKontext, type EreignisNr } from "@/lib/ereignisse/katalog";
import { antwortRechtVon, ereignisseNachSpieltag, stelleBriefZu } from "@/lib/ereignisse/takt";
import { stelleHausregelUm } from "@/lib/ereignisse/karten-gespraech";
import { bucheKartenStrafen } from "@/lib/resolve/karten-strafe-buchung";
import type { KartenArt } from "@/lib/resolve/schiri-karten";
import { gmWert, spielerKandidaten, spielerKiOption } from "@/lib/ereignisse/takt-spieler";
import { folgenMarkenVon } from "@/lib/ereignisse/texte";
import type { EreignisEintrag, EreignisFolge } from "@/lib/ereignisse/typen";
import { saat } from "@/lib/ereignisse/helfer";
import { listenStimmungZeilen } from "@/lib/morale/listen-stimmung";
import { kapitaensWechselStatus } from "@/lib/morale/team-captain-service";
import { leiteTrainingsVorliebenAb } from "@/lib/training/trainings-vorlieben";

const TAGE = Array.from({ length: 20 }, (_, i) => `season-1-md-${i + 1}`);
const TEAM = "t";

type Zutaten = { zuege?: Record<string, string[]>; moral?: Record<string, number>; laufzeit?: number; controlMode?: "manual" | "ai"; spieltag?: number; gender?: string };

/** Acht Spieler: p1 ist der staerkste (Star), p8 Ergaenzung. Kapitaen ist p2. */
function spielstand(z: Zutaten = {}): GameState {
  const spieler = Array.from({ length: 8 }, (_, i) => `p${i + 1}`).map((id, i) => ({
    id,
    name: `Name${i + 1}`,
    gender: z.gender ?? "f",
    className: "Warrior",
    rating: 90 - i * 5,
    traitsPositive: z.zuege?.[id] ?? [],
    traitsNegative: [] as string[],
    disciplineRatings: {},
  }));
  const tag = z.spieltag ?? 6;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: TAGE },
    matchdayState: { matchdayId: TAGE[tag - 1] },
    teams: [
      { teamId: TEAM, name: "Die Testklubs", cash: 50, humanControlled: z.controlMode !== "ai" },
      { teamId: "g", name: "Gegnerklub", cash: 50, humanControlled: false },
    ],
    teamIdentities: [],
    players: spieler,
    rosters: spieler.map((p) => ({ id: `k-${p.id}`, teamId: TEAM, playerId: p.id, contractLength: z.laufzeit ?? 2 })),
    disciplines: [{ id: "basketball", name: "Basketball" }],
    playerMoraleState: spieler.map((p) => ({ playerId: p.id, teamId: TEAM, morale: z.moral?.[p.id] ?? 65 })),
    teamCaptains: [{ seasonId: "season-1", teamId: TEAM, playerId: "p2", playerName: "Name2", leadershipScore: 0 }],
    transferHistory: [],
    seasonState: {
      seasonId: "season-1",
      ereignisse: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      kapitaensProfil: { seasonId: "season-1", regel: "profil" },
      trainingsVorlieben: { seasonId: "season-1", regel: "v1" },
      spielerBeziehungen: { version: 1, von: {} },
      verhandlungRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] },
      transferlisteRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] },
      listenStimmung: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] },
      teamControlSettings: { [TEAM]: { controlMode: z.controlMode ?? "manual" }, g: { controlMode: "ai" } },
      lineupDrafts: [],
      matchdayResults: [],
      disciplineResults: [],
      playerDisciplinePerformances: [],
    },
  } as unknown as GameState;
}

const ctx = (gameState: GameState, spieltag = 6): EreignisKontext => ({ gameState, teamId: TEAM, saveId: "s", seasonId: "season-1", spieltag, halbserie: 1 });

const STRAFE = (gs: GameState): GameState => {
  gs.seasonState.kartenKonto = { version: 1, spieler: {}, sperren: [{ spielerId: "p1", grund: "rot", gebuchtSaisonId: "season-1", gebuchtMatchdayId: TAGE[4]!, sperreSaisonId: "season-1", sperreMatchdayId: TAGE[5]! }] };
  return gs;
};

function mitDisziplin(gs: GameState, spieltage: number[]): GameState {
  gs.seasonState.disciplineSchedule = spieltage.map((t) => ({ seasonId: "season-1", matchdayId: TAGE[t - 1]!, discipline1: { disciplineId: "basketball", displayName: "Basketball", playerCount: 3 }, discipline2: null })) as never;
  return gs;
}

/** Drei starke Einsaetze von p1. */
function lauf(gs: GameState, ratio = 1.4): GameState {
  gs.seasonState.matchdayResults = [2, 3, 5].map((t) => ({ id: `r${t}`, seasonId: "season-1", matchdayId: TAGE[t - 1], status: "preview_applied" })) as never;
  gs.seasonState.playerDisciplinePerformances = [2, 3, 5].map((t) => ({ teamId: TEAM, matchdayResultId: `r${t}`, disciplineSide: "d1", playerId: "p1", activePlayerId: "k-p1", baseValue: 50, finalPlayerScore: 50 * ratio })) as never;
  return gs;
}

const archiv = (saisons: number, zeilenJe: number, rang = 8) =>
  Array.from({ length: saisons }, (_, i) => ({
    seasonId: `alt-${i}`,
    finalStandings: [{ teamId: TEAM, rank: rang }],
    auftrittsSummen: [{ playerId: "p1", teamId: TEAM, auftritte: zeilenJe, punkte: 0 }],
  })) as never;

function verletzt(gs: GameState, bisTag: number): GameState {
  gs.seasonState.playerAvailabilityState = [{ playerId: "p1", teamId: TEAM, injuryStatus: "injured", injuryUntilMatchday: TAGE[bisTag - 1], fatigue: 0 }] as never;
  return gs;
}

function grosses(gs: GameState): GameState {
  gs.seasonState.schedule = [{ matchdayId: TAGE[5]!, homeTeamId: TEAM, awayTeamId: "g" }] as never;
  gs.seasonState.standings = { [TEAM]: { points: 9, rank: 2 }, g: { points: 8, rank: 3 } } as never;
  return gs;
}

const neuerSpieler = (gs: GameState): GameState => {
  gs.transferHistory = [{ playerId: "p1", toTeamId: TEAM, fromTeamId: "g", transferType: "buy", seasonId: "season-1" }] as never;
  return gs;
};

/** Saat, bei der der Familien-Bericht kommt. */
const FAMILIE = Array.from({ length: 200 }, (_, i) => `s${i}`).find((s) => saat(`${s}|season-1|${TEAM}|1|S33`) % 8 === 0)!;

/** Der Lieblings-Wunsch haengt an der Kennung: ein Spieler, fuer den Basketball eine Lieblingsdisziplin ist. */
function wunschStand(): GameState {
  const id = Array.from({ length: 200 }, (_, i) => `w${i}`).find((x) => leiteTrainingsVorliebenAb({ id: x, className: "Warrior" } as never, "season-1").lieblinge.includes("basketball" as never))!;
  const gs = spielstand();
  gs.players = [{ ...gs.players[0]!, id, name: "Wunsch" } as Player, ...gs.players.slice(1)];
  gs.rosters = gs.players.map((p) => ({ id: `k-${p.id}`, teamId: TEAM, playerId: p.id, contractLength: 2 })) as never;
  gs.playerMoraleState = gs.players.map((p) => ({ playerId: p.id, teamId: TEAM, morale: 65 })) as never;
  return mitDisziplin(gs, [2, 4, 7]);
}

function alterKlub(gs: GameState): GameState {
  gs.seasonState.schedule = [{ matchdayId: TAGE[5]!, homeTeamId: TEAM, awayTeamId: "g" }] as never;
  gs.transferHistory = [{ playerId: "p3", fromTeamId: "g", toTeamId: TEAM, transferType: "buy" }] as never;
  return gs;
}

function knappVerloren(gs: GameState): GameState {
  gs.seasonState.matchdayResults = [{ id: "r5", seasonId: "season-1", matchdayId: TAGE[4] }] as never;
  gs.seasonState.disciplineResults = [{ teamId: TEAM, matchdayResultId: "r5", disciplineSide: "d1", disciplineId: "basketball", duellSeiten: [95, 100] }] as never;
  gs.seasonState.playerDisciplinePerformances = ["p1", "p2", "p3"].map((id, i) => ({ teamId: TEAM, matchdayResultId: "r5", disciplineSide: "d1", playerId: id, activePlayerId: `k-${id}`, finalPlayerScore: i === 0 ? 40 : 100 })) as never;
  return gs;
}

const FAELLE: Record<string, () => GameState> = {
  S01: () => STRAFE(spielstand()),
  S05: () => spielstand({ zuege: { p1: ["ambitious"] } }),
  S06: () => spielstand({ moral: { p1: 20 } }),
  S07: () => spielstand({ zuege: { p1: ["loyal"] }, laufzeit: 1 }),
  S11: () => {
    const gs = spielstand();
    gs.seasonState.karriereBuch = { seasonId: "season-1", saison: 1, spieltag: 10, ausgefuehrt: false, wiedergeboren: false, entscheidungen: [{ playerId: "p1", teamId: TEAM, ende: true }] } as never;
    return gs;
  },
  S26: wunschStand,
  S34: () => alterKlub(spielstand()),
  S35: () => knappVerloren(spielstand()),
  S04: () => {
    const gs = lauf(spielstand({ zuege: { p1: ["mercenary"] } }));
    gs.rosters[0]!.salary = 2;
    return gs;
  },
  S08: () => lauf(spielstand()),
  S10: () => {
    const gs = lauf(spielstand());
    gs.seasonState.seasonSnapshots = archiv(1, 49);
    gs.seasonState.matchdayResults = [{ id: "r2", seasonId: "season-1", matchdayId: TAGE[4] }] as never;
    gs.seasonState.playerDisciplinePerformances = [{ teamId: TEAM, matchdayResultId: "r2", disciplineSide: "d1", playerId: "p1", baseValue: 50, finalPlayerScore: 50 }] as never;
    return gs;
  },
  S12: () => {
    const gs = spielstand();
    gs.rosters = gs.rosters.filter((r) => r.playerId !== "p1");
    gs.seasonState.seasonSnapshots = archiv(5, 10);
    return gs;
  },
  S15: () => {
    const gs = spielstand({ zuege: { p1: ["gambler"] } });
    gs.rosters[0]!.salary = 10;
    return gs;
  },
  S18: () => spielstand({ zuege: { p1: ["altruistic"] } }),
  S19: () => spielstand({ zuege: { p1: ["obsessive"] } }),
  S20: () => grosses(spielstand({ zuege: { p1: ["timid"] } })),
  S21: () => neuerSpieler(spielstand()),
  S27: () => {
    const gs = lauf(spielstand());
    gs.players = gs.players.map((p) => ({ ...p, age: p.id === "p1" ? 21 : 29 }) as never);
    return gs;
  },
  S28: () => {
    const gs = spielstand({ zuege: { p1: ["ambitious"] } });
    gs.schattenWelt = { teams: [] } as never;
    return gs;
  },
  S29: () => verletzt(spielstand(), 12),
  S30: () => {
    const gs = spielstand();
    gs.seasonState.injuryEvents = [{ eventId: "v", seasonId: "season-1", matchdayId: TAGE[0]!, teamId: TEAM, playerId: "p1", result: "injured", unavailableForMatchdays: 5 }] as never;
    gs.seasonState.lineupDrafts = [{ teamId: TEAM, seasonId: "season-1", matchdayId: TAGE[6]!, entries: [{ playerId: "p1", activePlayerId: "k-p1", disciplineSide: "d1" }] }] as never;
    return gs;
  },
  S31: () => spielstand({ zuege: { p1: ["fanfavorite"] } }),
  S33: () => {
    const gs = spielstand();
    gs.players = gs.players.map((p) => ({ ...p, age: 28 }) as never);
    return gs;
  },
};

/** S30 braucht fuenf Spieltage Pause, S33 seine Saat. */
const SPIELTAG: Record<string, number> = { S30: 8 };
const SAAT: Record<string, string> = { S33: FAMILIE };

const zustellen = (nr: EreignisNr, gs = FAELLE[nr]!(), spieltag = SPIELTAG[nr] ?? 6) => stelleBriefZu(gs, { ...ctx(gs, spieltag), saveId: SAAT[nr] ?? "s" }, nr, "spieler", gs.teams[0]!)!;
const brief = (gs: GameState) => ereignisEintraege(gs).find((e) => e.teamId === TEAM)!;
const kasse = (gs: GameState) => gs.teams[0]!.cash;
const moral = (gs: GameState, id: string) => gs.playerMoraleState!.find((m) => m.playerId === id)?.morale;
const folgen = (liste: EreignisFolge[], art: EreignisFolge["art"]) => liste.filter((f) => f.art === art);

describe.each(Object.keys(FAELLE) as EreignisNr[])("%s", (nr) => {
  it("loest aus und jede Antwort bucht genau, was an ihr steht", () => {
    const gs = zustellen(nr);
    expect(gs, `${nr} hat keinen Brief zugestellt`).not.toBeNull();
    const e = brief(gs);
    expect(e.katalogNr).toBe(nr);
    const bericht = EREIGNIS_VORLAGEN[nr].art === "bericht";
    expect(e.optionen!.length).toBeGreaterThanOrEqual(bericht ? 1 : 2);
    expect(e.optionen!.some((o) => o.id === e.standardOptionId)).toBe(true);
    for (const text of e.text!) expect(text).toMatch(/[.!?]$/);

    // Berichte bucht der Takt selbst: nichts zu waehlen, die Folgen stehen schon im Buch.
    if (bericht) {
      expect(e.antwort?.wirkung.length).toBeGreaterThan(0);
      return;
    }

    for (const option of e.optionen!) {
      const erg = beantworteEreignis(gs, { eintragId: e.id, optionId: option.id, von: "mensch", saveId: "s", spieltag: 6 });
      expect(erg.ok, `${nr}/${option.id}`).toBe(true);
      const nachher = erg.gameState;
      const wirkung = brief(nachher).antwort!.wirkung;
      // Die Kasse geht auf.
      const kosten = folgen(wirkung, "kasse").reduce((s, f) => s + (f as { betrag: number }).betrag, 0);
      expect(kasse(nachher)).toBeCloseTo(50 - kosten, 5);
      // Moral je Spieler wie angekuendigt.
      const je = new Map<string, number>();
      for (const f of wirkung) if (f.art === "moral") for (const id of f.spielerIds) je.set(id, (je.get(id) ?? 0) + f.punkte);
      for (const [id, punkte] of je) expect(moral(nachher, id)).toBeCloseTo((moral(gs, id) ?? 0) + punkte, 5);
      // Jede Folge hat einen Satz fuer das Schild, und ein zweiter Klick bucht nichts.
      expect(folgenMarkenVon(wirkung).every((m) => m.text.length > 0)).toBe(true);
      expect(beantworteEreignis(nachher, { eintragId: e.id, optionId: option.id, von: "mensch", saveId: "s", spieltag: 6 }).ok).toBe(false);
    }
  });

  it("ohne Anlass bleibt der Briefkasten leer", () => {
    const gs = spielstand();
    expect(EREIGNIS_VORLAGEN[nr].baue(ctx(gs))).toBeNull();
  });
});

describe("Spieler-Ereignisse: eigene Hebel", () => {
  const waehle = (nr: EreignisNr, optionId: string, gs = zustellen(nr)) => beantworteEreignis(gs, { eintragId: brief(gs).id, optionId, von: "mensch", saveId: "s", spieltag: 6 }).gameState;

  it("S01: Kosten an die Liga, Einspruch halbiert plus Gebuehr", () => {
    expect(kasse(waehle("S01", "uebernehmen"))).toBeCloseTo(48, 5);
    expect(kasse(waehle("S01", "einspruch"))).toBeCloseTo(48.7, 5);
  });

  it("S01: kommt mit Kartenstrafen nach Gehalt nicht mehr", () => {
    const gs = STRAFE(spielstand());
    gs.seasonState.kartenStrafen = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
    expect(zustellen("S01", gs)).toBeNull();
  });

  it("S05: die Binde wandert wirklich, die Beziehung leidet", () => {
    const gs = waehle("S05", "binde");
    expect(gs.teamCaptains!.find((c) => c.teamId === TEAM)!.playerId).toBe("p1");
    expect(gs.seasonState.spielerBeziehungen!.von.p1!.p2!.laufend).toBe(-10);
    expect(waehle("S05", "vize").teamCaptains!.find((c) => c.teamId === TEAM)!.vizePlayerId).toBe("p1");
  });

  it("S06: setzt auf die Transferliste, verkauft nichts und bucht keine zweite Reaktion", () => {
    const gs = waehle("S06", "liste");
    expect(gs.seasonState.transferliste!.map((e) => e.playerId)).toEqual(["p1"]);
    expect(listenStimmungZeilen(gs, "p1", TEAM)).toEqual([]);
    expect(gs.seasonState.listenStimmungen!.map((e) => [e.playerId, e.punkte])).toEqual([["p1", 0]]);
    expect(gs.rosters.some((r) => r.playerId === "p1")).toBe(true);
  });

  it("S06: ohne Transferliste gibt es die Antwort nicht, die KI listet nie", () => {
    const aus = FAELLE.S06!();
    delete aus.seasonState.transferlisteRegel;
    aus.seasonState.verhandlungRegel = { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] };
    expect(brief(zustellen("S06", aus)).optionen!.map((o) => o.id)).toEqual(["reden", "ablehnen"]);

    const ki = spielstand({ moral: { p1: 20 }, controlMode: "ai", zuege: { p1: ["mercenary"] } });
    const nachher = zustellen("S06", ki);
    expect(brief(nachher).antwort!.optionId).not.toBe("liste");
    expect(nachher.seasonState.transferliste ?? []).toEqual([]);
  });

  it("S05: der Preis des Wechsels steht als rote Folge dabei, gebucht wird er von der Kapitaensregel", () => {
    const stand = FAELLE.S05!();
    stand.seasonState.matchdayResults = [{ id: "r5", seasonId: "season-1", matchdayId: TAGE[4], status: "preview_applied" }] as never;
    expect(kapitaensWechselStatus(stand, TEAM).frei).toBe(false);
    const vorher = zustellen("S05", stand);
    const gs = waehle("S05", "binde", vorher);
    const marken = folgenMarkenVon(brief(gs).antwort!.wirkung).map((m) => `${m.ton}:${m.text}`);
    expect(marken).toContain("m:Name2 Moral −5 (bis Saisonende)");
    expect(marken).toContain("m:Name2 Moral −6 (Bonus der Binde entfällt)");
    expect(marken).toContain("p:Name1 Moral +6 (Bonus der Binde)");
    expect(marken).toContain("m:Kader Moral −3 (2 Spieltage)");
    // Der Brief bucht davon selbst nichts.
    expect(moral(gs, "p2")).toBe(moral(vorher, "p2"));
    expect(brief(vorher).optionen![0]!.detail).not.toContain("Moral");

    // Vor dem ersten Spieltag ist der Wechsel frei: dann steht auch kein Preis da.
    expect(folgenMarkenVon(brief(waehle("S05", "binde")).antwort!.wirkung).some((m) => m.text.startsWith("Kader Moral"))).toBe(false);
  });

  it("Zusage: gesperrt im Fenster gilt nicht als gebrochen, sonst schon", () => {
    const rechne = (gesperrt: boolean) => {
      const stand = FAELLE.S34!();
      if (gesperrt) stand.seasonState.kartenKonto = { version: 1, spieler: {}, sperren: [{ spielerId: "p3", grund: "rot", gebuchtSaisonId: "season-1", gebuchtMatchdayId: TAGE[4]!, sperreSaisonId: "season-1", sperreMatchdayId: TAGE[5]! }] };
      let gs = waehle("S34", "einsatz", zustellen("S34", stand));
      // Nach dem Spieltag ist die abgesessene Sperre aus dem Konto geraeumt.
      gs = { ...gs, seasonState: { ...gs.seasonState, kartenKonto: null } };
      return brief(ereignisseNachSpieltag(gs, { saveId: "s", gewertet: 6, naechster: null }));
    };
    expect(rechne(true).zusage!.status).toBe("entfallen");
    expect(rechne(false).zusage!.status).toBe("gebrochen");
  });

  it("S07: Versprechen wird in der neuen Saison abgerechnet, gehalten und gebrochen", () => {
    const beantwortet = waehle("S07", "zusagen");
    const neueSaison = (imKader: boolean): GameState => ({
      ...beantwortet,
      season: { ...beantwortet.season, id: "season-2", matchdayIds: TAGE },
      matchdayState: { ...beantwortet.matchdayState, matchdayId: TAGE[0]! },
      rosters: imKader ? beantwortet.rosters : beantwortet.rosters.filter((r) => r.playerId !== "p1"),
      seasonState: { ...beantwortet.seasonState, seasonId: "season-2", ereignisse: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } },
    }) as GameState;
    for (const [imKader, punkte] of [[true, 3], [false, -14]] as const) {
      const vorher = neueSaison(imKader);
      const nachher = ereignisseNachSpieltag(vorher, { saveId: "s", gewertet: 1, naechster: 2 });
      const nachtrag = ereignisEintraege(nachher).find((e) => e.id.endsWith(":nachtrag"))!;
      expect(moral(nachher, "p1")! - moral(vorher, "p1")!).toBeCloseTo(punkte, 5);
      expect(nachtrag.antwort!.wirkung.some((f) => f.art === "fans")).toBe(!imKader);
      // Nur einmal.
      expect(ereignisEintraege(ereignisseNachSpieltag(nachher, { saveId: "s", gewertet: 1, naechster: 2 })).filter((e) => e.id.endsWith(":nachtrag"))).toHaveLength(1);
    }
  });

  it("S26: nur der Einsatz in der gewuenschten Disziplin haelt die Zusage", () => {
    const zugesagt = waehle("S26", "zusagen", zustellen("S26"));
    const id = brief(zugesagt).spielerId!;
    const nach = (disziplinSeite: "d1" | "d2") => {
      let gs = zugesagt;
      gs = { ...gs, seasonState: { ...gs.seasonState, lineupDrafts: [{ teamId: TEAM, seasonId: "season-1", matchdayId: TAGE[6]!, entries: [{ playerId: id, activePlayerId: id, disciplineSide: disziplinSeite }] }] as never } };
      for (let t = 6; t <= 8; t += 1) gs = ereignisseNachSpieltag(gs, { saveId: "s", gewertet: t, naechster: null });
      return brief(gs).zusage!;
    };
    expect(nach("d1").status).toBe("gehalten");
    expect(nach("d2").status).toBe("gebrochen");
  });

  it("S34: die Zusage gilt genau fuer den Spieltag gegen den alten Klub", () => {
    const gs = waehle("S34", "einsatz");
    expect(brief(gs).zusage).toMatchObject({ abSpieltag: 6, bisSpieltag: 6, einsaetze: 1 });
    expect(brief(gs).fristSpieltage).toBe(1);
  });

  it("S11 kommt nur einmal je Spieler, S07 nie bei Spielern in der letzten Saison", () => {
    const gs = zustellen("S11");
    expect(EREIGNIS_VORLAGEN.S11.baue(ctx(gs))).toBeNull();
    const mitEnde = FAELLE.S07!();
    mitEnde.seasonState.karriereBuch = { seasonId: "season-1", entscheidungen: [{ playerId: "p1", teamId: TEAM, ende: true }] } as never;
    expect(EREIGNIS_VORLAGEN.S07.baue(ctx(mitEnde))).toBeNull();
  });

  it("Texte kommen ohne Fuerwort fuer den Spieler aus und sind fuer jedes Geschlecht gleich", () => {
    for (const [nr, fall] of Object.entries(FAELLE) as [EreignisNr, () => GameState][]) {
      const texte = (gender: string) => {
        const gs = fall();
        gs.players = gs.players.map((p) => ({ ...p, gender }));
        const b = EREIGNIS_VORLAGEN[nr].baue({ ...ctx(gs, SPIELTAG[nr] ?? 6), saveId: SAAT[nr] ?? "s" })!;
        return [b.titel, ...b.text, ...b.optionen.map((o) => `${o.label} ${o.detail}`)].join(" ");
      };
      expect(texte("m")).toBe(texte("f"));
      expect(texte("n")).toBe(texte("f"));
      expect(texte("m"), nr).not.toMatch(/\b(ihn|ihm|seine[mnr]?|ihre[mnr]?)\b/i);
    }
  });
});

describe("Spieler-Ereignisse: Zusagen mit Bedingung und Vorschuss", () => {
  const antworte = (nr: EreignisNr, optionId: string) => {
    const gs = zustellen(nr);
    return beantworteEreignis(gs, { eintragId: brief(gs).id, optionId, von: "mensch", saveId: "s", spieltag: 6 }).gameState;
  };
  const spieltag6 = (gs: GameState, aufgestellt: boolean, punkte = 0): GameState => ({
    ...gs,
    seasonState: {
      ...gs.seasonState,
      lineupDrafts: [{ teamId: TEAM, seasonId: "season-1", matchdayId: TAGE[5]!, entries: aufgestellt ? [{ playerId: "p1", activePlayerId: "k-p1", disciplineSide: "d1" }] : [] }],
      matchdayResults: [{ id: "r6", seasonId: "season-1", matchdayId: TAGE[5]! }],
      disciplineResults: [{ teamId: TEAM, matchdayResultId: "r6", disciplineSide: "d1", teamPoints: punkte }],
    } as never,
  });
  const abgerechnet = (gs: GameState) => {
    const vorher = moral(gs, "p1")!;
    const nachher = ereignisseNachSpieltag(gs, { saveId: "s", gewertet: 6, naechster: null });
    return { status: brief(nachher).zusage!.status, punkte: Math.round((moral(nachher, "p1")! - vorher) * 10) / 10 };
  };

  it("S20 schonen: ohne Einsatz gehalten, mit Einsatz gebrochen", () => {
    const gs = antworte("S20", "schonen");
    expect(abgerechnet(spieltag6(gs, false))).toEqual({ status: "gehalten", punkte: 0 });
    expect(abgerechnet(spieltag6(gs, true))).toEqual({ status: "gebrochen", punkte: -5 });
  });

  it("S20 ins kalte Wasser: die Moral haengt am Ausgang der Disziplin", () => {
    const gs = antworte("S20", "reinwerfen");
    expect(abgerechnet(spieltag6(gs, true, 2))).toEqual({ status: "gehalten", punkte: 6 });
    expect(abgerechnet(spieltag6(gs, true, 1))).toEqual({ status: "gehalten", punkte: -6 });
    expect(abgerechnet(spieltag6(gs, false))).toEqual({ status: "gebrochen", punkte: -4 });
  });

  it("S15: der Vorschuss kommt in fuenf Raten genau einmal zurueck, zum Saisonende auf einmal", () => {
    let gs = antworte("S15", "vorschuss");
    expect(kasse(gs)).toBeCloseTo(48, 5);
    for (const gewertet of [6, 6, 7]) gs = ereignisseNachSpieltag(gs, { saveId: "s", gewertet, naechster: null });
    expect(kasse(gs)).toBeCloseTo(48.8, 5);
    const neueSaison = { ...gs, season: { ...gs.season, id: "season-2" }, seasonState: { ...gs.seasonState, seasonId: "season-2", ereignisse: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } } as GameState;
    const nachher = ereignisseNachSpieltag(ereignisseNachSpieltag(neueSaison, { saveId: "s", gewertet: 1, naechster: null }), { saveId: "s", gewertet: 2, naechster: null });
    expect(kasse(nachher)).toBeCloseTo(50, 5);
  });
});

describe("Spieler-Ereignisse: Aufstellung mit Kaderplatz-Kennung", () => {
  it("S26: wer unter seiner Spieler-Kennung aufgestellt war, gilt als dabei (activePlayerId ist der Kaderplatz)", () => {
    const stand = wunschStand();
    const id = stand.players[0]!.id;
    stand.seasonState.lineupDrafts = [2, 4].map((t) => ({ teamId: TEAM, seasonId: "season-1", matchdayId: TAGE[t - 1], entries: [{ playerId: id, activePlayerId: `k-${id}`, disciplineSide: "d1" }] })) as never;
    expect(EREIGNIS_VORLAGEN.S26.baue(ctx(stand))).toBeNull();
    expect(standDrin(stand, TEAM, id, 2, "d1")).toBe(true);
  });
});

describe("Spieler-Ereignisse: keine Antwort ohne Preis", () => {
  const folgenVon = (nr: EreignisNr, optionId: string) => brief(zustellen(nr)).optionen!.find((o) => o.id === optionId)!.folgen;
  const moralZeilen = (liste: EreignisFolge[]) => liste.flatMap((f) => (f.art === "moral" ? [[f.wer, f.punkte]] : []));

  it("S19: beim Kapitaen trifft es den Verdraengten weniger, dafuer leidet der Draht zum Kapitaen", () => {
    const kapitaen = folgenVon("S19", "kapitaen");
    expect(kapitaen).not.toEqual(folgenVon("S19", "geben"));
    expect(moralZeilen(kapitaen).some(([, punkte]) => punkte === -1)).toBe(true);
    expect(kapitaen.flatMap((f) => (f.art === "beziehung" ? [f.paare[0]!.punkte] : []))).toEqual([-4]);
  });

  it("S20 und S21: wer zur Seite steht, gibt einen Punkt ab; S28: Reden bringt nichts ausser Ruhe", () => {
    expect(moralZeilen(folgenVon("S20", "kapitaen"))).toContainEqual(["Name2", -1]);
    expect(moralZeilen(folgenVon("S21", "freund")).some(([wer, punkte]) => wer !== "Name1" && punkte === -1)).toBe(true);
    expect(folgenVon("S28", "reden")).toEqual([]);
  });
});

describe("Spieler-Ereignisse: Takt und KI", () => {
  it("seltene Anlaesse gehen vor, T07 ist der Rueckfall, Reihenfolge je Team fest", () => {
    const liste = spielerKandidaten(ctx(spielstand()));
    expect(liste.slice(0, 3)).toEqual(["S11", "S01", "S34"]);
    expect(liste.at(-1)).toBe("T07");
    expect(spielerKandidaten(ctx(spielstand()))).toEqual(liste);
    expect(new Set(liste).size).toBe(liste.length);
  });

  it("KI waehlt nach dem Sportchef, verspricht nie etwas und delegierte Menschen zahlen nie", () => {
    const gs = zustellen("S01", STRAFE(spielstand({ controlMode: "ai" })));
    const e = brief(gs);
    expect(e.antwort?.von).toBe("ki");
    const offen = zustellen("S01");
    const eintrag = brief(offen) as EreignisEintrag;
    expect(spielerKiOption(offen, eintrag, offen.teams[0]!, true)).not.toBe("uebernehmen");
    const zusage = zustellen("S26");
    expect(spielerKiOption(zusage, brief(zusage), zusage.teams[0]!, false)).not.toBe("zusagen");
    expect(gmWert([{ art: "kasse", betrag: 1, an: "x" }], { finances: 10 })).toBeLessThan(gmWert([{ art: "kasse", betrag: 1, an: "x" }], { finances: 0 }));
  });

  it("gleicher Takt wie vorher: ein Spieler-Brief je Halbserie", () => {
    let gs = spielstand({ spieltag: 1, moral: { p1: 20 } });
    for (let t = 1; t <= 20; t += 1) {
      gs = { ...gs, matchdayState: { ...gs.matchdayState, matchdayId: TAGE[t - 1]! } };
      gs = ereignisseNachSpieltag(gs, { saveId: "s", gewertet: t, naechster: t < 20 ? t + 1 : null });
    }
    const spieler = ereignisEintraege(gs).filter((e) => e.teamId === TEAM && e.platz === "spieler");
    expect(spieler.length).toBeLessThanOrEqual(2);
    expect(mitEreignisBuch(gs, ereignisEintraege(gs))).toEqual(gs);
  });
});

describe("Karten-Gespraech (Schritt 2)", () => {
  /** p1 (Gehalt 20 C) hat am 5. Spieltag die Karte gesehen, die Strafe ist nach Hausregel gebucht. */
  function mitKarte(z: Zutaten = {}, art: KartenArt = "rot", spieler = ["p1"], hausregel: "klub" | "spieler" = "klub"): GameState {
    const gs = spielstand(z);
    gs.seasonState.kartenStrafen = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
    gs.seasonState.kartenStrafenStand = { hausregel: { [TEAM]: hausregel } };
    gs.rosters = gs.rosters.map((r) => ({ ...r, salary: 20 }));
    const karten = spieler.map((spielerId) => ({ art, spielerId, teamId: TEAM }));
    return bucheKartenStrafen(gs, TAGE[4]!, [{ disziplinId: "tdm", karten, kontoVorher: { version: 1, spieler: {} } as never }]);
  }
  const nach = (gs: GameState, naechster = 6) => ereignisseNachSpieltag(gs, { saveId: "s", gewertet: naechster - 1, naechster });
  const gespraeche = (gs: GameState) => ereignisEintraege(gs).filter((e) => e.teamId === TEAM && e.platz === "karte");
  const antworte = (gs: GameState, optionId: string) => beantworteEreignis(gs, { eintragId: gespraeche(gs)[0]!.id, optionId, von: "mensch", saveId: "s", spieltag: 6 }).gameState;

  it("kommt bei Rot, auch wenn der Spieler-Platz belegt ist, und ersetzt S01", () => {
    const gs = mitKarte();
    const belegt = mitEreignisBuch(gs, [{ id: "x", katalogNr: "S05", ebene: "spieler", absender: "kabine", art: "brief", pflicht: false, teamId: TEAM, seasonId: "season-1", spieltag: 5, matchdayId: TAGE[4]!, platz: "spieler", titel: "x", standardOptionId: null, fristSpieltage: null }]);
    expect(gespraeche(nach(belegt)).map((e) => [e.katalogNr, e.optionen!.map((o) => o.id)])).toEqual([["S01", ["passt", "ruegen", "selbst", "klubstrafe"]]]);
    // Zweimal gezogen: weiter nur ein Gespraech.
    expect(gespraeche(nach(nach(gs)))).toHaveLength(1);
  });

  it("Gelb erst ab der dritten Karte der Saison; ohne Stempel nie", () => {
    expect(gespraeche(nach(mitKarte({}, "gelb", ["p1", "p1"])))).toHaveLength(0);
    expect(gespraeche(nach(mitKarte({}, "gelb", ["p1", "p1", "p1"])))).toHaveLength(1);
    const ohne = mitKarte();
    delete ohne.seasonState.kartenStrafen;
    expect(gespraeche(nach(ohne))).toHaveLength(0);
  });

  it("die vier Antworten: wer zahlt, Moral, Liga-Topf, keine zweite Buchung", () => {
    const offen = nach(mitKarte({ zuege: { p1: ["diva"] } }));
    const vorher = kasse(offen)!;
    const summe = (gs: GameState) => gs.teams.reduce((s, t) => s + t.cash, 0);
    const stufen = { passt: [0, 6], ruegen: [0, -6], selbst: [2, -10], klubstrafe: [2, -18] } as const;
    for (const [id, [zurueck, punkte]] of Object.entries(stufen)) {
      const gs = antworte(offen, id);
      const topf = id === "klubstrafe" ? 2 / gs.teams.length : 0;
      // Einziges Team der Liga mit Anteil kann je nach Liga der Klub allein oder beide sein.
      expect(kasse(gs)! - vorher).toBeGreaterThanOrEqual(zurueck + topf - 0.001);
      expect(moral(gs, "p1")! - moral(offen, "p1")!).toBeCloseTo(punkte, 5);
      expect(summe(gs) - summe(offen)).toBeCloseTo(zurueck + (id === "klubstrafe" ? 2 : 0), 5);
      expect(gs.seasonState.kartenStrafenStand!.gespraeche).toEqual([{ s: "season-1", m: TAGE[4], t: TEAM, p: "p1", a: id, h: "stur" }]);
      const zweite = beantworteEreignis(gs, { eintragId: gespraeche(gs)[0]!.id, optionId: "selbst", von: "mensch", saveId: "s", spieltag: 6 });
      expect(zweite.ok).toBe(false);
    }
    expect(antworte(offen, "klubstrafe").seasonState.kartenStrafenStand!.strafen![0]).toMatchObject({ z: "spieler", k: 200, g: true });
  });

  it("Hausregel umstellen: offene Gespraeche wechseln Zahler und Standardantwort, beantwortete bleiben", () => {
    const offen = nach(mitKarte());
    const um = stelleHausregelUm(offen, TEAM, "spieler");
    expect(um.seasonState.kartenStrafenStand!.strafen![0]).toMatchObject({ z: "spieler" });
    expect(gespraeche(um)[0]!.standardOptionId).toBe("selbst");
    expect(kasse(um)! - kasse(offen)!).toBeCloseTo(2, 5);
    expect(kasse(stelleHausregelUm(um, TEAM, "klub"))).toBeCloseTo(kasse(offen)!, 5);
    const beantwortet = antworte(offen, "passt");
    expect(stelleHausregelUm(beantwortet, TEAM, "spieler").seasonState.kartenStrafenStand!.strafen).toEqual(beantwortet.seasonState.kartenStrafenStand!.strafen);
  });

  it("Kontoauszug zeigt, was wirklich gebucht wurde", () => {
    const offen = nach(mitKarte());
    for (const id of ["selbst", "klubstrafe"]) {
      const gs = antworte(offen, id);
      const zeilen = buildKontoauszuege(gs, "season-1").get(TEAM)!.zeilen.filter((z) => z.art.startsWith("strafe"));
      // Ausgang war 50 C vor der Karte: die Zeilen erklaeren die Kasse.
      expect(50 + zeilen.reduce((s, z) => s + z.betrag, 0)).toBeCloseTo(kasse(gs)!, 5);
    }
  });

  it("Gleiches Mass: faire Mitspieler verlieren 1 Moral", () => {
    const gs = antworte(nach(mitKarte({ zuege: { p3: ["fair"] } }, "rot", ["p1", "p4"])), "selbst");
    const zweite = gespraeche(gs).find((e) => !e.antwort)!;
    const fertig = beantworteEreignis(gs, { eintragId: zweite.id, optionId: "passt", von: "mensch", saveId: "s", spieltag: 6 }).gameState;
    expect(moral(fertig, "p3")! - moral(gs, "p3")!).toBeCloseTo(-1, 5);
    expect(moral(fertig, "p5")).toBe(moral(gs, "p5"));
  });

  it("KI und delegierte Manager antworten nach Manieren und Harmonie, bei gefaehrdetem Star milder", () => {
    const wahl = (manners: number, harmony: number, z: Zutaten = { controlMode: "ai" }) => {
      const gs = mitKarte(z);
      gs.teamIdentities = [{ teamId: TEAM, manners, harmony } as never];
      return gespraeche(nach(gs))[0]!.antwort;
    };
    expect([wahl(1, 3), wahl(1, 9), wahl(6, 5), wahl(9, 9)].map((a) => [a!.von, a!.optionId])).toEqual([["ki", "passt"], ["ki", "ruegen"], ["ki", "selbst"], ["ki", "selbst"]]);
    expect(wahl(6, 5, { controlMode: "ai", moral: { p1: 30 } })!.optionId).toBe("ruegen");
    const delegiert = mitKarte();
    delegiert.seasonState.teamControlSettings = { [TEAM]: { controlMode: "manual", delegation: { bereiche: { ereignisse: "ki" } } } } as never;
    expect(antwortRechtVon(delegiert, delegiert.teams[0]!)).toBe("delegiert");
    expect(gespraeche(nach(delegiert))[0]!.antwort?.von).toBe("ki");
  });

  it("Frist ohne Antwort: es bleibt beim Geld der Hausregel", () => {
    for (const [hausregel, standard] of [["klub", "passt"], ["spieler", "selbst"]] as const) {
      const offen = nach(mitKarte({}, "rot", ["p1"], hausregel));
      const gs = nach(nach(offen, 7), 8);
      expect(gespraeche(gs)[0]!.antwort).toMatchObject({ von: "frist", optionId: standard });
      expect(kasse(gs)).toBe(kasse(offen));
    }
  });
});
