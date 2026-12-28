/**
 * Großer Markt, „Seit der letzten Runde“ und „Deine eigenen Gebote“ (`lib/foundation/saison-woche/markt-feed.ts`): nur echte Bewegungen,
 * das Folgenreichste zuerst, höchstens fünf; nichts Verdecktes (Gebote anderer Menschen, Obergrenzen der KI, Marktwerte).
 */
import { describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { MARKT_FEED_ZEILEN, marktBewegungen, marktEigeneGebote } from "@/lib/foundation/saison-woche/markt-feed";

const TEAMS = [
  { teamId: "ICH", name: "Meine", humanControlled: true },
  { teamId: "MIT", name: "Mitspieler", humanControlled: true },
  { teamId: "P", name: "Pirate Crew" },
  { teamId: "Q", name: "Royal Court" },
  { teamId: "R", name: "Cold Steel" },
];

const PLAYERS = ["Along", "Drash", "Bone", "Selthar", "Vexon", "Kraken", "Armaruk"].map((name, i) => ({ id: `p${i + 1}`, name, gender: "m" }));

type Angebot = Record<string, unknown>;
const angebot = (id: string, kaeufer: string, verkaeufer: string, playerId: string, betrag: number, extra: Angebot = {}): Angebot => ({
  id,
  seasonId: "season-2",
  status: "offen",
  anbieterart: "ki",
  kaeuferTeamId: kaeufer,
  verkaeuferTeamId: verkaeufer,
  playerId,
  betrag,
  reserviert: betrag,
  ...extra,
});

function spiel({ angebote = [] as Angebot[], kiNachfassen = [] as unknown[], wechsel = {} as Record<string, unknown[]>, rosters = [] as unknown[] } = {}): GameState {
  return {
    season: { id: "season-2", name: "Season 2" },
    teams: TEAMS,
    players: PLAYERS,
    rosters,
    seasonState: {
      leagueByTeamId: { ICH: "1", MIT: "1", P: "1", Q: "2", R: "2" },
      teamControlSettings: {},
      angebote,
      kiNachfassen,
      kiMarktRunden: { seasonId: "season-2", erledigt: [], wechsel },
    },
  } as unknown as GameState;
}

const nachfass = (extra: Record<string, unknown>) => ({ seasonId: "season-2", abschnitt: "season-2:1:r2", kaeuferTeamId: "P", verkaeuferTeamId: "ICH", playerId: "p1", gebot: 10.5, zahlung: 99, grenze: 77.7, ...extra });

describe("Seit der letzten Runde", () => {
  it("zeigt Nachlegen und die Wechsel der letzten Runde, was mich angeht zuerst", () => {
    const gs = spiel({
      angebote: [angebot("a2", "P", "ICH", "p1", 11)],
      kiNachfassen: [nachfass({ id: "n1", art: "mehr_geld", neuesAngebotId: "a2" })],
      wechsel: { runde1: [{ playerId: "p2", vonTeamId: "Q", zuTeamId: "R", betrag: 7 }] },
    });
    expect(marktBewegungen(gs, "ICH", 2).map((z) => [z.text, z.folge])).toEqual([
      ["Pirate Crew legt bei Along nach: 11 C", "Vorher waren es 10,5 C."],
      ["Cold Steel holt Drash von Royal Court für 7 C", "Royal Court macht damit Kasse."],
    ]);
    // In der nächsten Runde ist der Wechsel von davor kein Neuigkeit mehr.
    expect(marktBewegungen(gs, "ICH", 3).some((z) => z.art === "wechsel")).toBe(false);
  });

  it("in der ersten Runde steht alles da, was schon passiert ist", () => {
    const gs = spiel({ wechsel: { abend: [{ playerId: "p2", vonTeamId: "Q", zuTeamId: "R", betrag: 7 }], auftakt: [{ playerId: "p4", vonTeamId: "R", zuTeamId: "P", betrag: 25 }] } });
    expect(marktBewegungen(gs, "ICH", 1).map((z) => z.playerId)).toEqual(["p4", "p2"]);
    expect(marktBewegungen(gs, "ICH", 1)[0]!.folge).toBe("Er spielt jetzt in deiner Liga.");
  });

  it("sagt, was ein Wechsel für mich heißt: Verkauf, eigenes Gebot, Mitbieter", () => {
    const gs = spiel({
      angebote: [
        angebot("m", "ICH", "Q", "p2", 6, { anbieterart: "mensch", status: "abgelehnt", grund: "ueberboten" }),
        angebot("x", "Q", "R", "p3", 6, { status: "abgelehnt", grund: "ueberboten" }),
      ],
      wechsel: {
        runde1: [
          { playerId: "p1", vonTeamId: "ICH", zuTeamId: "P", betrag: 11 },
          { playerId: "p2", vonTeamId: "Q", zuTeamId: "R", betrag: 7 },
          { playerId: "p3", vonTeamId: "R", zuTeamId: "P", betrag: 5 },
        ],
      },
    });
    const folgen = Object.fromEntries(marktBewegungen(gs, "ICH", 2).map((z) => [z.playerId, z.folge]));
    expect(folgen).toEqual({ p1: "Dein Verkauf ist durch.", p2: "Dein Gebot ist damit erledigt.", p3: "Auch Royal Court war dran." });
  });

  it("zeigt den Kampf um einen Spieler, aber keinen Preis fremder Gebote gegen meines", () => {
    const meiner = spiel({ angebote: [angebot("a", "P", "ICH", "p1", 11), angebot("b", "Q", "ICH", "p1", 12)] });
    expect(marktBewegungen(meiner, "ICH", 2)[0]).toMatchObject({ art: "kampf", text: "Pirate Crew und Royal Court wollen Along", folge: "Bis zu 12 C. Du entscheidest." });
    const ich = spiel({ angebote: [angebot("m", "ICH", "Q", "p3", 5, { anbieterart: "mensch" }), angebot("k", "R", "Q", "p3", 8)] });
    expect(marktBewegungen(ich, "ICH", 2)[0]).toMatchObject({ text: "Cold Steel ist auch an Bone dran", folge: "Du hast Konkurrenz." });
    expect(marktBewegungen(ich, "ICH", 2)[0]!.text).not.toContain("8");
  });

  it("zeigt Ausstiege", () => {
    const gs = spiel({ kiNachfassen: [nachfass({ id: "n2", art: "aufgegeben" })] });
    expect(marktBewegungen(gs, "ICH", 3)[0]).toMatchObject({ art: "ausgestiegen", text: "Pirate Crew ist bei Along raus" });
  });

  it("verrät weder Gebote anderer Menschen noch Obergrenzen der KI", () => {
    const gs = spiel({
      angebote: [angebot("f1", "MIT", "Q", "p3", 9, { anbieterart: "mensch" }), angebot("f2", "R", "Q", "p3", 8), angebot("f3", "P", "MIT", "p4", 20), angebot("f4", "Q", "MIT", "p4", 21)],
      kiNachfassen: [nachfass({ id: "n3", art: "aufgegeben", verkaeuferTeamId: "MIT", playerId: "p5" })],
    });
    expect(marktBewegungen(gs, "ICH", 2)).toEqual([]);
    const alles = JSON.stringify(marktBewegungen(spiel({ angebote: [angebot("a2", "P", "ICH", "p1", 11)], kiNachfassen: [nachfass({ id: "n1", art: "mehr_geld", neuesAngebotId: "a2" })] }), "ICH", 2));
    expect(alles).not.toMatch(/77|99/);
  });

  it("höchstens fünf, je Spieler eine Zeile", () => {
    const gs = spiel({ wechsel: { runde1: PLAYERS.map((p, i) => ({ playerId: p.id, vonTeamId: "Q", zuTeamId: "R", betrag: i + 1 })) } });
    const zeilen = marktBewegungen(gs, "ICH", 2);
    expect(zeilen).toHaveLength(MARKT_FEED_ZEILEN);
    expect(zeilen[0]!.playerId).toBe("p7");
  });
});

describe("Deine eigenen Gebote", () => {
  const mein = (id: string, verkaeufer: string, playerId: string, betrag: number, extra: Angebot = {}) => angebot(id, "ICH", verkaeufer, playerId, betrag, { anbieterart: "mensch", ...extra });

  it("sagt je Gebot den Stand, was auf mich wartet steht oben, Zurückgenommenes fehlt", () => {
    const gs = spiel({
      rosters: [{ playerId: "p4", teamId: "P" }],
      angebote: [
        mein("a", "Q", "p1", 5),
        mein("b", "R", "p3", 5, { status: "gegenforderung", gegenBetrag: 7 }),
        mein("c", "Q", "p4", 4, { status: "abgelehnt", grund: "zu_niedrig" }),
        mein("d", "Q", "p5", 3, { status: "zurueckgenommen" }),
        mein("e", "Q", "p6", 6, { status: "ausgefuehrt", preis: 6 }),
      ],
    });
    expect(marktEigeneGebote(gs, "ICH").map((g) => [g.stand, g.satz])).toEqual([
      ["gegenforderung", "Cold Steel will 7 C statt 5 C."],
      ["offen", "Dein Gebot über 5 C liegt bei Royal Court."],
      ["gewonnen", "Er ist da, für 6 C."],
      ["verloren", "Verloren: er ging an Pirate Crew."],
    ]);
    expect(marktEigeneGebote(gs, "MIT")).toEqual([]);
  });

  it("sagt der Klub nur ab, heißt der Stand „abgesagt“; ein Auslandsklub trägt seinen Namen", () => {
    const gs = spiel({ rosters: [{ playerId: "p1", teamId: "Q" }], angebote: [mein("a", "Q", "p1", 4, { status: "abgelehnt", grund: "zu_niedrig" })] });
    expect(marktEigeneGebote(gs, "ICH").map((g) => g.stand)).toEqual(["abgesagt"]);
    const ausland = spiel({ angebote: [mein("b", "AUR-1-02", "p1", 5, { status: "gegenforderung", gegenBetrag: 7 })] });
    expect(marktEigeneGebote(ausland, "ICH")[0]!.satz).not.toContain("von außen");
  });

  it("je Spieler nur das laufende Gebot", () => {
    const gs = spiel({ angebote: [mein("alt", "Q", "p1", 4, { status: "abgelehnt", grund: "zu_niedrig" }), mein("neu", "Q", "p1", 6)] });
    expect(marktEigeneGebote(gs, "ICH").map((g) => g.angebotId)).toEqual(["neu"]);
  });
});
