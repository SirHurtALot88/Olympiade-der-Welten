/**
 * Fehler aus dem Probespiel (27.12.): Handschlag gilt, KI-Käufer hält den Platz, Meldung bei geplatztem Wechsel, „Geholt“ in der
 * Winterpause, Vermittlergebühr in „Kasse danach“, Handgeld bei „Zu haben“, Auslandsklub mit Namen.
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { buildZusageGeplatztMeldungen } from "@/lib/foundation/inbox-neue-meldungen";
import { winterpauseBrett } from "@/lib/foundation/saison-woche/winterpause-brett";
import { baueAngestossen } from "@/lib/foundation/start-kalender/angestossen";
import { verkaufsFolgen } from "@/lib/market/abschluss-profil";
import { vereinsName } from "@/lib/market/ausland-direktkauf";
import { handschlagFuer, meldeGeplatzteEinigungen } from "@/lib/market/handschlag";
import { kaderMitZusagen } from "@/lib/market/kauf-zusage";
import { vermittlerGebuehrVon } from "@/lib/market/vermittler-gebuehr";
import { zuHabenEintraege, zuHabenLage, zuHabenVorauswahl } from "@/lib/market/zu-haben-eintraege";

const neu = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
const angebot = (id: string, kaeufer: string, verkaeufer: string, playerId: string, status = "angenommen", extra: Record<string, unknown> = {}) =>
  ({ id, seasonId: "season-1", anbieterart: "mensch", kaeuferTeamId: kaeufer, verkaeuferTeamId: verkaeufer, playerId, activePlayerId: `r-${playerId}`, betrag: 10, status, reserviert: 10, gestelltAm: "md-1", ...extra });

/** M ist ein Mensch, K und V führt die KI. */
function stand(angebote: unknown[], stempel = true): GameState {
  const team = (teamId: string, mensch: boolean) => ({ teamId, name: `Team ${teamId}`, cash: 50, humanControlled: mensch });
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1"], currentMatchday: 1 },
    matchdayState: { matchdayId: "md-1", status: "planning" },
    teams: [team("M", true), team("K", false), team("V", false)],
    rosters: [{ id: "r-p1", teamId: "V", playerId: "p1", contractLength: 3, salary: 2 }],
    players: [{ id: "p1", name: "Arlo", marketValue: 10 }],
    teamIdentities: [],
    transferHistory: [],
    logs: [],
    seasonState: { seasonId: "season-1", angebote, ...(stempel ? { vermittlerBieter: neu } : {}) },
  } as unknown as GameState;
}

describe("A: ein Handschlag gilt", () => {
  it("die Einigung bindet den KI-Verkäufer, aber nur in Spielen mit Stempel", () => {
    expect(handschlagFuer(stand([angebot("a1", "M", "V", "p1")]), "p1")?.id).toBe("a1");
    expect(handschlagFuer(stand([angebot("a1", "M", "V", "p1")], false), "p1")).toBeNull();
    expect(handschlagFuer(stand([angebot("a1", "M", "V", "p1", "offen")]), "p1")).toBeNull();
    expect(handschlagFuer(stand([angebot("a1", "K", "M", "p1")]), "p1")).toBeNull();
  });

  it("platzt sie doch, steht Name und Grund beim Menschen im Postfach, genau einmal", () => {
    const vorher = stand([angebot("a1", "M", "V", "p1")]);
    const nachher = stand([angebot("a1", "M", "V", "p1", "gescheitert", { grund: "schon_verkauft" })]);
    const gemeldet = meldeGeplatzteEinigungen(vorher, nachher);
    expect(gemeldet.logs).toHaveLength(1);
    expect(gemeldet.logs![0]!.message).toContain("Arlo");
    expect(meldeGeplatzteEinigungen(vorher, gemeldet)).toBe(gemeldet);
    expect(buildZusageGeplatztMeldungen({ saveId: "s", gameState: gemeldet, team: gemeldet.teams[0]!, roster: [], playerById: new Map(), controlMode: "manual", createdAt: "" })).toHaveLength(1);
  });
});

describe("B: KI-Käufer und Kaderplatz", () => {
  it("die angenommene Einigung zählt beim nächsten Kauf mit, ohne Stempel nicht", () => {
    expect(kaderMitZusagen(stand([angebot("a1", "K", "V", "p1")]), "K", 11, "p2", false)).toBe(12);
    expect(kaderMitZusagen(stand([angebot("a1", "K", "V", "p1")], false), "K", 11, "p2", false)).toBe(11);
    expect(kaderMitZusagen(stand([angebot("a1", "K", "V", "p1")]), "K", 11, "p2", false, { ohneHandschlaege: true })).toBe(11);
  });

  it("scheitert der Kauf am vollen Kader, erfährt es der Verkäufer mit Grund", () => {
    const vorher = stand([angebot("a1", "K", "M", "p1", "angenommen", { vermittler: true })]);
    const nachher = stand([angebot("a1", "K", "M", "p1", "gescheitert", { vermittler: true, grund: "kader_voll" })]);
    const text = meldeGeplatzteEinigungen(vorher, nachher).logs![0]!.message;
    expect(text).toContain("kein Kaderplatz");
    expect(text).toContain("Der Vermittler sucht weiter.");
  });
});

describe("C: Winterpause", () => {
  it("ein selbst gekaufter Spieler ist geholt, nicht vom Tisch", () => {
    const basis = stand([]);
    const gs = {
      ...basis,
      rosters: [{ id: "r-p1", teamId: "M", playerId: "p1", contractLength: 3, salary: 2 }],
      disciplines: [],
      seasonState: { ...basis.seasonState, standings: {}, matchdayResults: [], winterpause: { seasonId: "season-1", teams: { M: [{ playerId: "p1", art: "kauf", wochen: {} }] } } },
    } as unknown as GameState;
    const stande = winterpauseBrett(gs, "M", 2).bahnen.filter((b) => b.playerId === "p1").map((b) => b.stand);
    expect(stande).toHaveLength(1);
    expect(stande[0]).toMatchObject({ typ: "erledigt", titel: "Geholt" });
  });
});

describe("E: Vermittlergebühr", () => {
  const gs = (mitRegel: boolean) => ({ ...stand([]), seasonState: { seasonId: "season-1", ...(mitRegel ? { verkaufsWege: neu, normalPreis: neu } : {}) } }) as unknown as GameState;

  it("nur mit Vermittler und Regel, und „Kasse danach“ zieht sie ab", () => {
    const gebuehr = vermittlerGebuehrVon(gs(true), { betrag: 100, vermittler: true });
    expect(gebuehr).toBeCloseTo(8, 2);
    expect(vermittlerGebuehrVon(gs(true), { betrag: 100 })).toBe(0);
    expect(vermittlerGebuehrVon(gs(false), { betrag: 100, vermittler: true })).toBe(0);
    const ohne = verkaufsFolgen(gs(true), "V", "p1", "K", 100).kasseDanach!;
    expect(verkaufsFolgen(gs(true), "V", "p1", "K", 100, gebuehr).kasseDanach).toBeCloseTo(ohne - 8, 2);
  });
});

describe("F: Zu haben nennt das Handgeld", () => {
  it("Ablöse plus Handgeld entscheiden über „kannst du zahlen“", () => {
    const basis = createFreshSeasonOneGameState();
    const [ich, klub] = basis.teams.map((t) => t.teamId) as [string, string];
    const spieler = basis.players.find((p) => !basis.rosters.some((r) => r.playerId === p.id))!;
    const gs = { ...basis, teams: basis.teams.map((t) => ({ ...t, cash: 20 })) } as GameState;
    const item = {
      playerId: spieler.id,
      salary: 1,
      marketValue: 10,
      handgeldRichtwert: { betrag: 12 },
      transferliste: { teamId: klub, teamName: "Klub", quelle: "ki", marktwert: 10, restSaisons: 2 },
    };
    const roh = [{ item, preis: 10, spruenge: [{ disziplinId: "tdm", vorher: 10, nachher: 4 }], gewinn: 6, eigenes: true, weg: false }] as unknown as ReturnType<typeof zuHabenVorauswahl>;
    const lage = { ...zuHabenLage(gs, ich), frei: 20, platz: 3 };
    const [eintrag] = zuHabenEintraege(gs, ich, roh, [], lage, 1);
    expect(eintrag!.handgeld).toBe(12);
    expect(eintrag!.wahl.bezahlbar).toBe(false);
    expect(eintrag!.fehlt).toBe(2);
  });
});

describe("G: Auslandsklubs haben Namen", () => {
  it("„Was du angestoßen hast“ nennt den Klub, nicht „Ein Klub“", () => {
    const gs = { ...stand([angebot("a1", "M", "AUR-1-08", "p1")]), seasonState: { seasonId: "season-1", angebote: [angebot("a1", "M", "AUR-1-08", "p1")] } } as unknown as GameState;
    const name = vereinsName(gs, "AUR-1-08");
    expect(name).not.toBe("AUR-1-08");
    expect(baueAngestossen(gs, "M").find((z) => z.id === "angebot:a1")!.text).toContain(name);
  });
});
