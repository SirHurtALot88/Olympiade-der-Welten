/**
 * DAS GESPRAECH (Lebendige Welt Schritt 5, Menschen-Teil "gespraech-zwei"): Vergleich und Stufen, Brief S91 samt Antworten,
 * Gebaeude-Versprechen mit Termin, Aufschub, Presse-Signal, Wechselwunsch, heimlicher Abschied und das Nachruesten.
 */
import "@/lib/morale/beschwerde-gehalt-server";
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { ereignisseNachSpieltag, stelleBriefZu } from "@/lib/ereignisse/takt";
import { abgangsZeichen, beschwerdenNachSpieltag, bitteUmAufschub, presseAnstoesse } from "@/lib/morale/beschwerde";
import { eigeneForderungVon, pruefeGehaltsFund } from "@/lib/morale/beschwerde-gehalt";
import { neidNachSpieltag, neidZeilen } from "@/lib/morale/neid";
import { beschwerdenIm } from "@/lib/morale/beschwerde-vergleich";
import { kiHaeltWort } from "@/lib/morale/versprechen-kern";
import { beschwerdeKiOption } from "@/lib/ereignisse/katalog-beschwerde";
import { menschenGespraech } from "@/lib/season/menschen/gespraech";
import { menschenTeilAktiv, ruesteMenschenTeileNach, stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";

const MD = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);
const stempel = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
const slot = (disciplineId: string, playerCount: number) => ({ disciplineId, displayName: disciplineId, playerCount });

type Opt = {
  /** Traits von p1. */
  traits?: string[];
  /** Feste Wesenswerte von p1. */
  wesen?: Record<string, number>;
  gehaelter?: number[];
  forderung?: number[];
  /** Spieltage mit Einsatz je Spieler (p1 bis p5). */
  einsaetze?: number[];
  kasse?: number;
  verletzt?: boolean;
  teile?: string[];
  moral?: number;
};

/** Ein Klub mit fuenf Spielern, p1 der staerkste. Ohne Abweichung beschwert sich niemand. */
function spielstand(opt: Opt = {}): GameState {
  const ids = ["p1", "p2", "p3", "p4", "p5"];
  const einsaetze = opt.einsaetze ?? [6, 6, 6, 6, 6];
  const gehaelter = opt.gehaelter ?? [4, 3, 3, 2, 2];
  // Was jeder bei einer Verlaengerung selbst wert ist: Vorgabe weit ueber dem Gehalt von p1, die anderen um ihr Gehalt.
  const forderung = opt.forderung ?? [12, ...gehaelter.slice(1)];
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: MD },
    matchdayState: { matchdayId: "md-7" },
    teams: [{ teamId: "M", name: "M", humanControlled: true, cash: opt.kasse ?? 100 }],
    players: ids.map((id, i) => ({
      id,
      name: id,
      rating: 90 - i * 15,
      marketValue: 50 - i * 10,
      traitsPositive: id === "p1" ? (opt.traits ?? []) : [],
      traitsNegative: [],
      disciplineRatings: {},
      subclasses: [],
      coreStats: { pow: 40, spe: 40, men: 40, soc: 40 },
      salaryDemand: forderung[i],
      displaySalary: forderung[i],
      ...(id === "p1" && opt.wesen ? { persoenlichkeit: opt.wesen } : {}),
    })),
    rosters: ids.map((playerId, i) => ({ id: playerId, teamId: "M", playerId, contractLength: 1, salary: gehaelter[i] })),
    playerMoraleState: ids.map((playerId) => ({ teamId: "M", playerId, morale: opt.moral ?? 60, lastUpdatedSeasonId: "season-1", reasons: [] })),
    disciplines: [],
    transferHistory: [],
    teamIdentities: [],
    contracts: [],
    seasonState: {
      seasonId: "season-1",
      ereignisse: stempel,
      menschenRegel: { ...stempel, teile: opt.teile ?? ["versprechen", "moral-verhalten", "gespraech-zwei", "gehalt-wert"] },
      teamControlSettings: { M: { controlMode: "manual", ownerId: "user_local" } },
      teamFacilities: { M: { facilities: { training_center: { level: 1, enabled: true, conditionPct: 100 } } } },
      playerAvailabilityState: opt.verletzt ? [{ teamId: "M", playerId: "p1", injuryStatus: "injured" }] : [],
      matchdayResults: MD.slice(0, 6).map((matchdayId) => ({ id: `r-${matchdayId}`, matchdayId, seasonId: "season-1" })),
      disciplineResults: [],
      playerDisciplinePerformances: ids.flatMap((playerId, i) =>
        Array.from({ length: einsaetze[i] }, (_, tag) => ({ id: `${playerId}-${tag}`, matchdayResultId: `r-${MD[tag]}`, playerId, teamId: "M", disciplineId: "sprint", scoreContribution: 10, finalScore: 10 })),
      ),
      disciplineSchedule: MD.map((matchdayId) => ({ seasonId: "season-1", matchdayId, discipline1: slot("sprint", 2), discipline2: slot("schach", 3) })),
    },
  } as unknown as GameState;
}

const ctx = (gs: GameState, spieltag = 7) => ({ gameState: gs, teamId: "M", saveId: "s", seasonId: "season-1", spieltag, halbserie: 1 as const });
const brief = (gs: GameState) => stelleBriefZu(gs, ctx(gs), "S91", "nachtrag", gs.teams[0]!);
const offen = (gs: GameState) => ereignisEintraege(gs).find((e) => e.katalogNr === "S91" && !e.antwort)!;
const antworte = (gs: GameState, optionId: string) => {
  const r = beantworteEreignis(gs, { eintragId: offen(gs).id, optionId, von: "mensch", saveId: "s" });
  if (!r.ok) throw new Error(r.fehler);
  return r.gameState;
};
const gehaltFall: Opt = { gehaelter: [4, 4, 4, 6, 2], wesen: { LOY: 40, FAI: 60, RAM: 80, AGG: 60 } };
const nachSpieltag = (gs: GameState, gewertet: number) => beschwerdenNachSpieltag(gs, { matchdayId: MD[gewertet - 1]!, gewertet, istKi: () => false });

describe("Vergleich und Stufen", () => {
  it("klar mehr Gehalt für einen Schwächeren ist ein Grund, gleiche Einsätze nicht", () => {
    expect(beschwerdenIm(spielstand(), "M", 6)).toEqual([]);
    const [f] = beschwerdenIm(spielstand(gehaltFall), "M", 6);
    expect(f).toMatchObject({ playerId: "p1", vergleichId: "p4", grund: "gehalt", stark: true, stufe: "gespraech", rang: 1, vergleichRang: 4 });
  });

  it("vier Einsätze weniger sind ein Grund, drei nicht", () => {
    expect(beschwerdenIm(spielstand({ einsaetze: [2, 6, 6, 5, 5] }), "M", 6)).toEqual([]);
    expect(beschwerdenIm(spielstand({ einsaetze: [2, 6, 6, 6, 5], wesen: { LOY: 60, RAM: 70 } }), "M", 6)[0]).toMatchObject({ grund: "einsaetze", stark: false });
  });

  it("verletzt, zu früh in der Saison oder ein ruhiger Spieler mit Kleinigkeit: keine Beschwerde", () => {
    expect(beschwerdenIm(spielstand({ ...gehaltFall, verletzt: true }), "M", 6)).toEqual([]);
    expect(beschwerdenIm(spielstand(gehaltFall), "M", 3)).toEqual([]);
    expect(beschwerdenIm(spielstand({ einsaetze: [2, 6, 6, 6, 5], wesen: { LOY: 60, RAM: 30, AGG: 30 } }), "M", 6)).toEqual([]);
  });
});

describe("Brief S91 und Antworten", () => {
  it("höchstens ein offenes Gespräch je Klub, derselbe Grund einmal je Halbserie", () => {
    const gs = brief(spielstand(gehaltFall))!;
    expect(offen(gs)).toMatchObject({ spielerId: "p1", beschwerde: { grund: "gehalt", stark: true } });
    expect(brief(gs)).toBeNull();
    expect(brief(antworte(gs, "lassen"))).toBeNull();
  });

  it("ohne den Teil kommt nichts", () => {
    expect(brief(spielstand({ ...gehaltFall, teile: ["versprechen"] }))).toBeNull();
  });

  it("Gehalt anpassen setzt das Gehalt des Verglichenen", () => {
    const gs = antworte(brief(spielstand(gehaltFall))!, "gehalt");
    expect(gs.rosters[0]).toMatchObject({ salary: 6, negotiatedAnnualSalary: 6 });
  });

  it("ohne Geld in der Kasse gibt es die Gehaltsantwort nicht", () => {
    expect(offen(brief(spielstand({ ...gehaltFall, kasse: 0 }))!).optionen!.map((o) => o.id)).not.toContain("gehalt");
  });

  it("Gebäude-Versprechen: Termin aus der Bauzeit, gehalten mit der Stufe, gebrochen ohne", () => {
    const gs = antworte(brief(spielstand(gehaltFall))!, "gebaeude");
    const zusage = ereignisEintraege(gs).find((e) => e.zusage)!.zusage!;
    expect(zusage).toMatchObject({ art: "gebaeude", beschwerde: true, status: "offen", gebaeude: { zielStufe: 2 } });
    const tage = zusage.gebaeude!.fristPos - (20 + 0);
    expect(tage).toBeGreaterThan(0);

    const gebaut = { ...gs, seasonState: { ...gs.seasonState, teamFacilities: { M: { facilities: { training_center: { level: 2 } } } } } } as unknown as GameState;
    const gehalten = ereignisseNachSpieltag(gebaut, { saveId: "s", gewertet: 7, naechster: null });
    expect(ereignisEintraege(gehalten).find((e) => e.zusage)!.zusage!.status).toBe("gehalten");

    const spaet = { ...gs, seasonState: { ...gs.seasonState, matchdayResults: [] }, season: { ...gs.season, id: "season-2" } } as GameState;
    const neueSaison = { ...spaet, seasonState: { ...spaet.seasonState, seasonId: "season-2" } } as GameState;
    const gebrochen = ereignisseNachSpieltag(neueSaison, { saveId: "s", gewertet: 1, naechster: null });
    expect(ereignisEintraege(gebrochen).find((e) => e.zusage)!.zusage!.status).toBe("gebrochen");
  });
});

describe("Aufschub", () => {
  const mitWort = (opt: Opt = {}) => {
    const gs = antworte(brief(spielstand({ ...gehaltFall, ...opt }))!, "gebaeude");
    return { gs, eintragId: ereignisEintraege(gs).find((e) => e.zusage)!.id };
  };

  it("geht einmal je Versprechen und schiebt den Termin", () => {
    const { gs, eintragId } = mitWort({ moral: 80 });
    const r = bitteUmAufschub(gs, { teamId: "M", eintragId });
    expect(r).toMatchObject({ ok: true, angenommen: true });
    const vorher = ereignisEintraege(gs).find((e) => e.id === eintragId)!.zusage!.gebaeude!.fristPos;
    expect(ereignisEintraege(r.gameState).find((e) => e.id === eintragId)!.zusage!.gebaeude!.fristPos).toBeGreaterThan(vorher);
    expect(bitteUmAufschub(r.gameState, { teamId: "M", eintragId }).ok).toBe(false);
  });

  it("mit leerer Kasse und schlechter Moral gibt es Ärger", () => {
    const { gs, eintragId } = mitWort({ moral: 40 });
    const arm = { ...gs, teams: [{ ...gs.teams[0]!, cash: 0 }] };
    const r = bitteUmAufschub(arm, { teamId: "M", eintragId });
    expect(r).toMatchObject({ ok: true, angenommen: false, satz: "„Kannst du überhaupt noch mein Gehalt zahlen?“" });
  });
});

describe("Folgen eines geplatzten Gesprächs", () => {
  it("laut und starker Grund: Presse-Signal; wenig Bindung: Wechselwunsch", () => {
    const vorher = brief(spielstand(gehaltFall))!;
    expect(presseAnstoesse(vorher)).toEqual([]);
    const gs = nachSpieltag(antworte(vorher, "nein"), 7);
    expect(presseAnstoesse(gs)).toMatchObject([{ teamId: "M", playerId: "p1" }]);
    expect(gs.seasonState.wechselWuensche).toMatchObject([{ playerId: "p1", beschwerde: "offen" }]);
  });

  it("wer weder treu noch fair ist, sagt nichts: erst Zeichen, dann der Wunsch", () => {
    let gs = spielstand({ ...gehaltFall, wesen: { LOY: 20, FAI: 20 } });
    expect(brief(gs)).toBeNull();
    for (let tag = 4; tag <= 6; tag += 1) gs = nachSpieltag(gs, tag);
    expect(gs.seasonState.wechselWuensche).toMatchObject([{ playerId: "p1", beschwerde: "heimlich", tief: 3, seit: null }]);
    // Etwa jeder zehnte Fall bleibt ohne Zeichen; dieser hier nicht.
    expect(abgangsZeichen(gs, "M", "p1").length).toBeGreaterThan(0);
    gs = nachSpieltag(gs, 7);
    expect(gs.seasonState.wechselWuensche![0]!.seit).toBe("season-1:md-7");
  });
});

describe("Nachbesserungen aus der Prüfung", () => {
  const schritt = (gs: GameState, tag: number) => menschenGespraech(gs, { saveId: "s", matchdayId: MD[tag - 1]!, gewertet: tag, naechster: tag + 1 } as never);
  const post = (gs: GameState) => ereignisEintraege(gs).filter((e) => e.art === "bericht");

  it("Gehalt anpassen senkt nie: nach einer Verlängerung ist die Antwort gesperrt", () => {
    const gs = brief(spielstand(gehaltFall))!;
    const verlaengert = { ...gs, rosters: gs.rosters.map((r) => (r.playerId === "p1" ? { ...r, salary: 9 } : r)) };
    const r = beantworteEreignis(verlaengert, { eintragId: offen(gs).id, optionId: "gehalt", von: "mensch", saveId: "s" });
    expect(r.ok).toBe(false);
    expect(r.gameState.rosters[0]!.salary).toBe(9);
  });

  it("gestaffelter Vertrag: das Durchschnittsgehalt wächst im selben Verhältnis", () => {
    const basis = spielstand(gehaltFall);
    const jahre = [{ yearIndex: 0, seasonOffset: 0, label: "1", salary: 4 }, { yearIndex: 1, seasonOffset: 1, label: "2", salary: 8 }];
    const gs = { ...basis, rosters: basis.rosters.map((r) => (r.playerId === "p1" ? { ...r, negotiatedAnnualSalary: 6, yearlySalarySchedule: jahre } : r)) } as GameState;
    expect(antworte(brief(gs)!, "gehalt").rosters[0]).toMatchObject({ salary: 6, negotiatedAnnualSalary: 9, yearlySalarySchedule: [{ salary: 6 }, { salary: 12 }] });
  });

  it("ein erledigter Wunsch kommt ohne neuen Anlass nicht zurück, und jeder offene Wunsch wird gemeldet", () => {
    let gs = schritt(antworte(brief(spielstand(gehaltFall))!, "nein"), 7);
    expect(post(gs).map((e) => e.titel)).toContain("p1 will weg");
    const zufrieden = {
      ...gs,
      rosters: gs.rosters.map((r) => (r.playerId === "p1" ? { ...r, salary: 6 } : r)),
      playerMoraleState: gs.playerMoraleState!.map((m) => ({ ...m, morale: 90 })),
    };
    gs = schritt(zufrieden, 8);
    expect(gs.seasonState.wechselWuensche).toEqual([]);
    expect(post(gs).map((e) => e.titel)).toContain("p1 bleibt doch");
    expect(gs.playerMoraleState![0]!.contractIntent).not.toBe("considering_exit");
    gs = schritt(gs, 9);
    expect(gs.seasonState.wechselWuensche).toEqual([]);
  });

  it("der heimliche Abschied zeigt Zeichen, aber keinen Klartext", () => {
    let gs = spielstand({ ...gehaltFall, wesen: { LOY: 20, FAI: 20 } });
    for (let tag = 4; tag <= 7; tag += 1) gs = schritt(gs, tag);
    expect(post(gs).map((e) => e.text?.[0])).toContain("p1 weicht dir aus.");
    expect(post(gs).every((e) => e.titel === "Aus der Kabine")).toBe(true);
  });

  it("auch ein angenommener Aufschub kostet etwas Moral", () => {
    const gs = antworte(brief(spielstand({ ...gehaltFall, moral: 80 }))!, "gebaeude");
    const eintragId = ereignisEintraege(gs).find((e) => e.zusage)!.id;
    const r = bitteUmAufschub(gs, { teamId: "M", eintragId });
    expect(r.gameState.playerMoraleState![0]!.morale).toBe(gs.playerMoraleState![0]!.morale - 2);
  });

  it("ein KI-Klub, der nicht Wort hält, sagt ehrlich Nein", () => {
    const gs = brief(spielstand(gehaltFall))!;
    const eintrag = offen(gs);
    let neins = 0;
    for (let i = 0; i < 30; i += 1) {
      const teamId = `K${i}`;
      const wahl = beschwerdeKiOption(gs, eintrag, { ...gs.teams[0]!, teamId, cash: 0 }, false);
      if (kiHaeltWort(gs, teamId, "p1")) expect(wahl).not.toBe("nein");
      else {
        expect(wahl).toBe("nein");
        neins += 1;
      }
    }
    expect(neins).toBeGreaterThan(0);
  });
});

describe("Nachrüsten", () => {
  it("ein heute angelegtes Spiel ohne den Teil bekommt ihn beim Saisonwechsel", () => {
    const basis = { scenarioMeta: { gameMode: "battle" }, season: { id: "season-1", matchdayIds: MD }, seasonState: { seasonId: "season-1", matchdayResults: [] } } as never as GameState;
    const heute = stempleMenschenRegelNeuesSpiel(basis, ["versprechen", "zwei-ja"]);
    expect(menschenTeilAktiv(heute, "gespraech-zwei")).toBe(false);
    const neueSaison = { ...heute, season: { ...heute.season, id: "season-2" }, seasonState: { ...heute.seasonState, seasonId: "season-2" } } as GameState;
    const { gameState, neu } = ruesteMenschenTeileNach(neueSaison);
    expect(neu).toContain("gespraech-zwei");
    expect(menschenTeilAktiv(gameState, "gespraech-zwei")).toBe(true);
  });
});

describe("Wann ein Gehalt eine Beschwerde ist (31.12.)", () => {
  const fund = (opt: Opt) => {
    const gs = spielstand({ ...gehaltFall, ...opt });
    return pruefeGehaltsFund(gs, "s", "M", beschwerdenIm(gs, "M", 6)[0]!);
  };

  it("verlangt nie mehr als die eigene Verlängerungs-Forderung und nie mehr als der Mitspieler hat", () => {
    const eigen = eigeneForderungVon(spielstand(gehaltFall), "s", "M", "p1")!;
    expect(fund({})!.wunsch).toBe(Math.min(6, Math.round(eigen * 100) / 100));
    const knapp = fund({ forderung: [6, 4, 4, 6, 2] });
    if (knapp) expect(knapp.wunsch).toBeLessThanOrEqual(eigeneForderungVon(spielstand({ ...gehaltFall, forderung: [6, 4, 4, 6, 2] }), "s", "M", "p1")! + 0.005);
  });

  it("wer schon fair verdient, beschwert sich nicht", () => {
    expect(fund({ forderung: [4, 4, 4, 6, 2] })).toBeNull();
  });

  it("ohne den Teil gilt der alte Vergleich", () => {
    expect(fund({ forderung: [4, 4, 4, 6, 2], teile: ["gespraech-zwei"] })).not.toBeNull();
  });

  it("auch ein klar Überbezahlter ist ein Anlass, die Höhe bleibt beim eigenen Wert", () => {
    const f = fund({ forderung: [12, 4, 4, 2, 2] })!;
    expect(f).toMatchObject({ vergleichId: "p4" });
    expect(f.wunsch).toBeLessThanOrEqual(6);
  });

  it("wer fair bezahlt ist, ist nur neidisch: höchstens zwei je Überbezahltem, mit Delle auf Zeit", () => {
    const gs = spielstand({ gehaelter: [4, 4, 4, 8, 2], forderung: [4, 4, 4, 3, 2] });
    const nach = neidNachSpieltag(gs, 4);
    const eintraege = nach.seasonState.neidStimmungen ?? [];
    expect(eintraege).toHaveLength(2);
    expect(eintraege.every((e) => e.vergleichId === "p4")).toBe(true);
    expect(neidNachSpieltag(nach, 12).seasonState.neidStimmungen).toHaveLength(2);
    const an = (tag: number) => ({ ...nach, matchdayState: { matchdayId: MD[tag - 1] } }) as GameState;
    expect(neidZeilen(an(5), eintraege[0]!.playerId, "M")).toHaveLength(1);
    expect(neidZeilen(an(9), eintraege[0]!.playerId, "M")).toHaveLength(0);
    expect(neidZeilen({ ...an(5), gamePhase: "season_end_management" } as GameState, eintraege[0]!.playerId, "M")).toHaveLength(0);
    const verkauft = { ...an(5), rosters: nach.rosters.filter((r) => r.playerId !== "p4") };
    expect(neidZeilen(verkauft, eintraege[0]!.playerId, "M")).toHaveLength(0);
    expect(neidNachSpieltag(gs, MD.length)).toBe(gs);
  });

  it("ohne den Teil gibt es keinen Neid", () => {
    const gs = spielstand({ gehaelter: [4, 4, 4, 8, 2], forderung: [4, 4, 4, 3, 2], teile: ["gespraech-zwei"] });
    expect(neidNachSpieltag(gs, 4)).toBe(gs);
  });
});
