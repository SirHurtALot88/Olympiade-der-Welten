import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege, offenePflichtBriefe } from "@/lib/ereignisse/buch";
import { ereignisseNachSpieltag, ziehEreignisse } from "@/lib/ereignisse/takt";
import { markenVorDerWahl } from "@/lib/ereignisse/vor-der-wahl";
import { calculatePlayerRecovery } from "@/lib/fatigue/fatigue-injury-service";
import { buildFormMoralMultipliers } from "@/lib/morale/form-moral-modifikator";
import { MENSCHEN_NACHRUESTBAR, MENSCHEN_TEILE } from "@/lib/resolve/menschen-regel";
import {
  erschoepfungDelta,
  schicksalAbgestellt,
  schicksalAnzeigen,
  schicksalEintraege,
  staerkeZiehen,
  type SchicksalArt,
  type SchicksalEreignis,
} from "@/lib/schicksal/schicksal-kern";
import { legeSchicksalAn, schicksalZiehung } from "@/lib/schicksal/schicksal-takt";
import { kaderVon, schicksalBrief, vorratsKosten } from "@/lib/schicksal/schicksal-briefe";

const TAGE = Array.from({ length: 20 }, (_, i) => `season-1-md-${i + 1}`);
const HEIM = "A-A";
const KI = "D-L";
const RASSEN = ["Divine", "Demon", "Construct", "Human", "Human", "Human", "Voidborn", "Elf", "Orc"];

function spielstand(extra: { spieltag?: number; rassen?: string[]; teile?: string[] } = {}): GameState {
  const spieltag = extra.spieltag ?? 5;
  const rassen = extra.rassen ?? RASSEN;
  const spieler = [HEIM, KI].flatMap((t) =>
    rassen.map((race, i) => ({
      id: `${t}-p${i}`,
      name: `${t} Spieler ${i}`,
      race,
      gender: i % 2 ? "f" : "m",
      rating: 90 - i,
      fatigue: 10,
      traitsPositive: [],
      traitsNegative: [],
      attributeSheetStats: { power: 90 - i, health: 50, determination: 50 },
    })),
  );
  return {
    scenarioMeta: { gameMode: "battle" },
    gamePhase: "season_active",
    season: { id: "season-1", matchdayIds: TAGE, currentMatchday: spieltag },
    matchdayState: { matchdayId: TAGE[spieltag - 1] },
    teams: [HEIM, KI].map((teamId) => ({ teamId, name: teamId, cash: 50, humanControlled: teamId === HEIM })),
    teamIdentities: [],
    players: spieler,
    rosters: spieler.map((p) => ({ teamId: p.id.slice(0, 3), playerId: p.id, contractLength: 2 })),
    playerMoraleState: spieler.map((p) => ({ playerId: p.id, teamId: p.id.slice(0, 3), morale: 60 })),
    playerFormState: spieler.map((p) => ({ playerId: p.id, teamId: p.id.slice(0, 3), form: 50 })),
    transferHistory: [],
    disciplines: [],
    seasonState: {
      seasonId: "season-1",
      teamControlSettings: { [HEIM]: { controlMode: "manual", ownerId: "user_local" }, [KI]: { controlMode: "ai" } },
      playerAvailabilityState: [],
      gebaeudeBauten: { [HEIM]: { training_center: { facilityId: "training_center", vonStufe: 0, zielStufe: 1, bauzeit: 4, startPos: 25, fertigPos: 29, kosten: 20, gestartetAm: "" } } },
      bauzeitRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      ereignisse: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      menschenRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile: extra.teile ?? ["schicksal"] },
    },
  } as unknown as GameState;
}

/** Legt ein Ereignis an und stellt die Briefe zu. */
function mit(art: SchicksalArt, extra?: Parameters<typeof spielstand>[0]) {
  const davor = spielstand(extra);
  const spieltag = davor.season.currentMatchday;
  const stand = ziehEreignisse(legeSchicksalAn(davor, { saveId: "s", spieltag, art }), { saveId: "s", spieltag });
  const e = schicksalEintraege(stand).at(-1)!;
  const brief = ereignisEintraege(stand).find((x) => x.teamId === HEIM && x.platz === "schicksal")!;
  return { stand, e, brief };
}
const antworte = (stand: GameState, brief: { id: string }, optionId: string) => {
  const r = beantworteEreignis(stand, { eintragId: brief.id, optionId, von: "mensch", saveId: "s" });
  expect(r.ok).toBe(true);
  return r.gameState;
};
const spieltagSetzen = (gs: GameState, nr: number): GameState => ({ ...gs, matchdayState: { ...gs.matchdayState, matchdayId: TAGE[nr - 1]! } });

describe("Takt", () => {
  it("trifft 0/1/2 je Saison rund 51/35/14 %", () => {
    const zahl = [0, 0, 0];
    const N = 20000;
    for (let s = 0; s < N; s += 1) {
      const bisher: Pick<SchicksalEreignis, "art" | "saisonNr" | "angekuendigt">[] = [];
      for (let tag = 2; tag <= 20; tag += 1) {
        const art = schicksalZiehung({ saveId: `spiel-${s}`, seasonId: "season-1", spieltag: tag, bisher });
        if (art) bisher.push({ art, saisonNr: 1, angekuendigt: tag });
      }
      zahl[bisher.length]! += 1;
    }
    const [null_, eins, zwei] = zahl.map((z) => (z / N) * 100);
    console.log("0/1/2:", null_!.toFixed(1), eins!.toFixed(1), zwei!.toFixed(1));
    expect(null_).toBeGreaterThan(48);
    expect(null_).toBeLessThan(55);
    expect(eins).toBeGreaterThan(32);
    expect(eins).toBeLessThan(39);
    expect(zwei).toBeGreaterThan(10);
    expect(zwei).toBeLessThan(16);
    expect(zahl[0]! + zahl[1]! + zahl[2]!).toBe(N);
  });

  it("nur Spieltag 3 bis 18, mit Abstand, dieselbe Art erst nach 3 Saisons", () => {
    for (let s = 0; s < 3000; s += 1) {
      const bisher: Pick<SchicksalEreignis, "art" | "saisonNr" | "angekuendigt">[] = [];
      for (let saison = 1; saison <= 5; saison += 1) {
        for (let tag = 2; tag <= 20; tag += 1) {
          const art = schicksalZiehung({ saveId: `x${s}`, seasonId: `season-${saison}`, spieltag: tag, bisher });
          if (!art) continue;
          expect(tag).toBeGreaterThanOrEqual(3);
          expect(tag).toBeLessThanOrEqual(18);
          for (const alt of bisher) {
            if (alt.art === art) expect(saison - alt.saisonNr).toBeGreaterThanOrEqual(3);
            if (alt.saisonNr === saison) expect(tag - alt.angekuendigt).toBeGreaterThanOrEqual(3);
          }
          bisher.push({ art, saisonNr: saison, angekuendigt: tag });
        }
      }
    }
  });

  it("verschieden hart hängt an einem Schalter", () => {
    const werte = new Set(Array.from({ length: 50 }, (_, i) => staerkeZiehen("s", "season-1", "drokon", `T${i}`, true)));
    expect([...werte].sort()).toEqual([0.5, 1, 1.5]);
    expect(staerkeZiehen("s", "season-1", "drokon", "T1", false)).toBe(1);
  });

  it("Teil ist gebaut und nachrüstbar; ohne Teil passiert nichts", () => {
    expect(MENSCHEN_TEILE).toContain("schicksal");
    expect(MENSCHEN_NACHRUESTBAR).toContain("schicksal");
    const ohne = spielstand({ teile: [] });
    let stand = ohne;
    for (let tag = 2; tag <= 20; tag += 1) stand = ziehEreignisse(stand, { saveId: "s", spieltag: tag });
    expect(schicksalEintraege(stand)).toHaveLength(0);
  });
});

describe("Briefe und Wirkung", () => {
  it("Pflicht für den Menschen, die KI hat sofort geantwortet, vor der Wahl keine Zahlen", () => {
    for (const art of ["finsternis", "missernte", "drokon", "bergrutsch"] as const) {
      const { stand, e, brief } = mit(art);
      expect(brief.pflicht).toBe(true);
      expect(brief.fristSpieltage).toBe(1);
      expect(offenePflichtBriefe(stand, [HEIM])).toHaveLength(1);
      expect(offenePflichtBriefe(stand, [KI]), art).toHaveLength(0);
      expect(e.wahl[KI]).toBeTruthy();
      expect(JSON.stringify([brief.titel, brief.text, brief.optionen!.map((o) => o.detail)])).not.toMatch(/Formkarte|Jahr|[+−]\s?\d|%/);
      for (const o of brief.optionen!) expect(JSON.stringify(markenVorDerWahl(o.folgen))).not.toMatch(/Form|Erschöpfung|Erholung|%/);
    }
  });

  it("Finsternis: erst am Folgetag, Göttliche verlieren, Nachtwesen gewinnen, Lichtwache halbiert", () => {
    const { stand, e, brief } = mit("finsternis");
    expect([e.von, e.bis]).toEqual([6, 6]);
    const basis = buildFormMoralMultipliers(stand, HEIM).get(`${HEIM}-p0`)!.modifierPct;
    const tag = spieltagSetzen(antworte(stand, brief, "lassen"), 6);
    const voll = buildFormMoralMultipliers(tag, HEIM);
    expect(voll.get(`${HEIM}-p0`)!.multiplier).toBeLessThan(1);
    expect(voll.get(`${HEIM}-p1`)!.multiplier).toBeGreaterThan(1);
    const wache = buildFormMoralMultipliers(spieltagSetzen(antworte(stand, brief, "wache"), 6), HEIM);
    expect(wache.get(`${HEIM}-p0`)!.multiplier).toBeGreaterThan(voll.get(`${HEIM}-p0`)!.multiplier);
    // Danach vorbei.
    expect(buildFormMoralMultipliers(spieltagSetzen(tag, 7), HEIM).get(`${HEIM}-p0`)!.modifierPct).toBe(basis);
  });

  it("ohne Wahl gilt die vorsichtige Antwort und nichts bleibt offen", () => {
    const { stand, e, brief } = mit("finsternis");
    expect(brief.standardOptionId).toBe("wache");
    const nach = ereignisseNachSpieltag(spieltagSetzen(stand, 5), { saveId: "s", gewertet: 5, naechster: 6 });
    expect(offenePflichtBriefe(nach, [HEIM])).toHaveLength(0);
    expect(schicksalEintraege(nach).find((x) => x.id === e.id)!.wahl[HEIM]).toBe("wache");
  });

  it("Missernte: Erholung sinkt nur im Fenster, Vorräte kosten 1 C und heben sie auf", () => {
    const { stand, brief } = mit("missernte");
    const normal = calculatePlayerRecovery(spieltagSetzen(stand, 12), HEIM, "mittel").normalRecovery;
    expect(calculatePlayerRecovery(stand, HEIM, "mittel").normalRecovery).toBeLessThan(normal);
    const gekauft = antworte(stand, brief, "zukaufen");
    expect(calculatePlayerRecovery(gekauft, HEIM, "mittel").normalRecovery).toBe(normal);
    expect(gekauft.teams.find((t) => t.teamId === HEIM)!.cash).toBeCloseTo(47.6, 5);
    expect(schicksalAnzeigen(stand, HEIM)[0]!.klein).toMatch(/Erholung −\d+ %/);
  });

  it("Drokon: Dämonen stärker und müder, der Torwächter fehlt nur im Fenster", () => {
    const { stand, e, brief } = mit("drokon");
    const wache = e.torwache[HEIM]!;
    const weg = antworte(stand, brief, "abstellen");
    expect(schicksalAbgestellt(weg, wache, HEIM, TAGE[4]!)).toBe(true);
    expect(schicksalAbgestellt(weg, wache, HEIM, TAGE[9]!)).toBe(false);
    expect(schicksalAbgestellt(stand, wache, HEIM, TAGE[4]!)).toBe(false);
    const daemon = { race: "Demon" };
    const zahm = schicksalEintraege(antworte(stand, brief, "zuegeln")).at(-1)!;
    const wild = schicksalEintraege(antworte(stand, brief, "laufen")).at(-1)!;
    expect(erschoepfungDelta(wild, HEIM, daemon)).toBe(2 * erschoepfungDelta(zahm, HEIM, daemon));
    const nach = ereignisseNachSpieltag(antworte(stand, brief, "laufen"), { saveId: "s", gewertet: 5, naechster: 6 });
    expect(nach.players.find((p) => p.id === `${HEIM}-p1`)!.fatigue).toBeGreaterThan(10);
    expect(nach.players.find((p) => p.id === `${HEIM}-p0`)!.fatigue).toBe(10);
    // Zweiter Lauf bucht nicht noch einmal.
    const nochmal = ereignisseNachSpieltag(nach, { saveId: "s", gewertet: 5, naechster: 6 });
    expect(nochmal.players.find((p) => p.id === `${HEIM}-p1`)!.fatigue).toBe(nach.players.find((p) => p.id === `${HEIM}-p1`)!.fatigue);
  });

  it("Bergrutsch: Bauten rutschen, der Räumtrupp holt sie zurück und kostet", () => {
    const { stand, e, brief } = mit("bergrutsch");
    const tage = e.bauten[HEIM]![0]!.tage;
    expect(stand.seasonState.gebaeudeBauten![HEIM]!.training_center!.fertigPos).toBe(29 + tage);
    const geraeumt = antworte(stand, brief, "raeumen");
    expect(geraeumt.seasonState.gebaeudeBauten![HEIM]!.training_center!.fertigPos).toBe(29);
    expect(geraeumt.teams.find((t) => t.teamId === HEIM)!.cash).toBeCloseTo(50 - e.bauten[HEIM]![0]!.kosten, 2);
  });

  it("ein Klub ohne Betroffene bekommt nur „Gelesen“", () => {
    const { brief } = mit("finsternis", { rassen: ["Human", "Human", "Elf", "Orc", "Human", "Human", "Human", "Human"] });
    expect(brief.optionen!.map((o) => o.id)).toEqual(["kenntnis"]);
  });
});

describe("Schicksalstage: Texte und Preise", () => {
  const brief = (art: SchicksalArt, stand: GameState) => {
    const an = legeSchicksalAn(stand, { saveId: "s", spieltag: 5, art });
    const e = schicksalEintraege(an)[0]!;
    return { an, e, brief: schicksalBrief(an, e, HEIM) };
  };

  it("nennt eine einzelne Goettliche 'sie' und mehrere 'sie werden'", () => {
    const eine = brief("finsternis", spielstand({ rassen: ["Human", "Divine", "Human"] })).brief;
    expect(eine.text!.join(" ")).toContain("sie wird an dem Tag");
    const zwei = brief("finsternis", spielstand({ rassen: ["Divine", "Divine", "Human"] })).brief;
    expect(zwei.text!.join(" ")).toContain("sie werden an dem Tag");
  });

  it("passt die Torwache zum Geschlecht an", () => {
    const { an, e, brief: b } = brief("drokon", spielstand());
    const wache = an.players.find((p) => p.id === e.torwache[HEIM])!;
    const wahl = b.optionen.find((o) => o.id === "abstellen")!;
    expect(wahl.detail.startsWith(wache.gender === "f" ? "Sie hält" : "Er hält")).toBe(true);
  });

  it("rechnet die Vorraete je essendem Spieler", () => {
    const stand = spielstand();
    expect(vorratsKosten(kaderVon(stand, HEIM))).toBeCloseTo(8 * 0.3, 5);
  });
});
