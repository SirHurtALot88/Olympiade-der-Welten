import { describe, expect, it } from "vitest";

import type { GameState, Player, ScoutAuftragBereich } from "@/lib/data/olyDataTypes";
import { advanceScoutIntelTick, refreshScoutPipeline } from "@/lib/scouting/facility-scout-pipeline-service";
import {
  beendeScoutAuftrag,
  fuehreScoutAuftraegeAus,
  legeScoutAuftragAn,
  lehneScoutFundAb,
  pausiereScoutAuftrag,
  scoutAuftraegeAktivFuer,
  scoutAuftragPlaetze,
  scoutAuftragStand,
  scoutSuchfeldGroesse,
  setzeScoutAutoWunschliste,
  sichtbarerBereich,
} from "@/lib/scouting/scout-auftraege";
import { SCOUT_AUFTRAG_STUFEN, SCOUT_KURZBERICHT_MAX, scoutAuftragGebuehr } from "@/lib/scouting/scout-auftrag-tabelle";
import { getEffectiveScoutingLevel, getPlayerScoutCertainty, getTeamScoutIntelRecords } from "@/lib/scouting/scouting-reveal-state";
import { buildKontoauszuege } from "@/lib/finance/kontoauszug";

const TEAM = "M-M";
const ANDERES = "K-1";
const DISZ = "disc-a";

function spieler(nr: number, wert: number, extra: Partial<Player> = {}): Player {
  return {
    id: `p-${nr}`,
    name: `Spieler ${nr}`,
    rating: wert,
    marketValue: 10 + nr,
    salaryDemand: 2 + (nr % 5),
    className: nr % 2 === 0 ? "Krieger" : "Magier",
    race: "Mensch",
    alignment: "neutral",
    gender: "n/a",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 40 + (nr % 30), spe: 50, men: 50, soc: 50 },
    preferredDisciplineIds: [],
    disciplineRatings: { [DISZ]: wert, "disc-b": 30 },
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
    flavorEn: "",
    flavorDe: "",
    ...extra,
  } as Player;
}

type Optionen = { buero?: number; cash?: number; nebelAus?: boolean; regel?: boolean | "alt"; werte?: number[] };

function spielstand(optionen: Optionen = {}): GameState {
  const werte = optionen.werte ?? Array.from({ length: 40 }, (_, i) => 30 + i);
  return {
    scenarioMeta: { gameMode: "battle", ...(optionen.nebelAus ? { scoutingNebelAus: true } : {}) },
    season: { id: "season-1", name: "S1", year: 1, currentMatchday: 1, matchdayIds: ["md-1", "md-2", "md-3", "md-4", "md-5", "md-6", "md-7", "md-8"] },
    seasonState: {
      seasonId: "season-1",
      schedule: [],
      standings: {},
      teamFacilities: {
        [TEAM]: { facilities: { scouting_office: { level: optionen.buero ?? 0, enabled: true } } },
        [ANDERES]: { facilities: { scouting_office: { level: 0, enabled: true } } },
      },
      ...(optionen.regel === false ? {} : { scoutAuftragRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: optionen.regel === "alt" ? "alt" : "neu" }] } }),
    },
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [
      { teamId: TEAM, name: "Mayhem", shortCode: TEAM, budget: 100, cash: optionen.cash ?? 50, identityId: TEAM, humanControlled: true, rosterLimit: 14 },
      { teamId: ANDERES, name: "Konkurrenz", shortCode: ANDERES, budget: 100, cash: 50, identityId: ANDERES, humanControlled: false, rosterLimit: 14 },
    ],
    teamIdentities: [],
    players: werte.map((wert, i) => spieler(i + 1, wert)),
    // p-1 im eigenen Kader, p-2 bei der Konkurrenz, alle anderen frei.
    rosters: [
      { teamId: TEAM, playerId: "p-1" },
      { teamId: ANDERES, playerId: "p-2" },
    ],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    logs: [],
    disciplines: [],
  } as unknown as GameState;
}

function lege(gs: GameState, bereich: ScoutAuftragBereich, extra: Partial<Parameters<typeof legeScoutAuftragAn>[2]> = {}, team = TEAM) {
  const r = legeScoutAuftragAn(gs, team, { bereich, ...extra });
  if (!r.ok) throw new Error(`Anlegen scheiterte: ${r.fehler}`);
  return { gs: r.gameState, id: r.auftragId, verdraengt: r.verdraengt };
}

const tag = (gs: GameState, nr: number, optionen = {}) => fuehreScoutAuftraegeAus(gs, { matchdayId: `md-${nr}`, jetzt: "2026-12-13T00:00:00.000Z", ...optionen });

describe("Scouting-Aufträge: Stempel", () => {
  it("ohne Stempel oder mit Rückweg „alt“ bleibt alles beim Alten", () => {
    for (const regel of [false, "alt"] as const) {
      const gs = spielstand({ regel });
      expect(scoutAuftraegeAktivFuer(gs)).toBe(false);
      expect(legeScoutAuftragAn(gs, TEAM, { bereich: { art: "offen" } })).toEqual({ ok: false, fehler: "regel_aus" });
      expect(tag(gs, 1)).toBe(gs);
    }
  });

  it("mit Stempel ersetzen die Aufträge die passiven Scouts", () => {
    const mit = refreshScoutPipeline(spielstand({ buero: 3 }), TEAM);
    expect(getTeamScoutIntelRecords(mit, TEAM).filter((r) => r.source === "passive_need")).toHaveLength(0);
    const ohne = refreshScoutPipeline(spielstand({ buero: 3, regel: "alt" }), TEAM);
    expect(getTeamScoutIntelRecords(ohne, TEAM).filter((r) => r.source === "passive_need").length).toBeGreaterThan(0);
  });
});

describe("Scouting-Aufträge: Plätze und Überschreiben", () => {
  it("auch ohne Office gibt es einen Platz, mehr mit höherer Stufe", () => {
    expect(scoutAuftragPlaetze(spielstand({ buero: 0 }), TEAM)).toBe(1);
    expect(scoutAuftragPlaetze(spielstand({ buero: 5 }), TEAM)).toBe(SCOUT_AUFTRAG_STUFEN[5]!.plaetze);
    const plaetze = SCOUT_AUFTRAG_STUFEN.map((s) => s.plaetze);
    expect([...plaetze].sort((a, b) => a - b)).toEqual(plaetze);
  });

  it("ist der Platz voll, scheitert ein Auftrag der Automatik, einer des Menschen verdrängt den der KI", () => {
    const { gs } = lege(spielstand(), { art: "offen" }, { quelle: "chefscout" });
    expect(legeScoutAuftragAn(gs, TEAM, { quelle: "chefscout", bereich: { art: "offen" } })).toEqual({ ok: false, fehler: "keine_plaetze" });
    const mensch = lege(gs, { art: "klasse", className: "Krieger" });
    expect(mensch.verdraengt).toBeDefined();
    const stand = scoutAuftragStand(mensch.gs, TEAM);
    expect(stand.auftraege).toHaveLength(1);
    expect(stand.auftraege[0]!.quelle).toBe("mensch");
    // Aufträge des Menschen fasst die Automatik nie an.
    expect(legeScoutAuftragAn(mensch.gs, TEAM, { quelle: "chefscout", bereich: { art: "offen" } })).toEqual({ ok: false, fehler: "keine_plaetze" });
    expect(legeScoutAuftragAn(mensch.gs, TEAM, { bereich: { art: "offen" } })).toEqual({ ok: false, fehler: "keine_plaetze" });
  });

  it("lehnt ungültige Eingaben ab", () => {
    const gs = spielstand({ buero: 5 });
    const fehler = (e: Parameters<typeof legeScoutAuftragAn>[2]) => {
      const r = legeScoutAuftragAn(gs, TEAM, e);
      return r.ok ? null : r.fehler;
    };
    expect(fehler({ bereich: { art: "achse", achse: "pow", ab: 140 } })).toBe("ungueltiger_bereich");
    expect(fehler({ bereich: { art: "offen" }, staerken: [{ art: "achse", achse: "pow", ab: 50 }, { art: "achse", achse: "spe", ab: 50 }, { art: "achse", achse: "men", ab: 50 }] })).toBe("zu_viele_staerken");
    expect(fehler({ bereich: { art: "offen" }, filter: { marktwertVon: 30, marktwertBis: 10 } })).toBe("ungueltiger_filter");
    expect(fehler({ bereich: { art: "offen" }, staerken: [{ art: "disziplin", disziplinId: "", stufe: "stark" }] })).toBe("ungueltige_staerke");
  });
});

describe("Scouting-Aufträge: Suchfeld", () => {
  const gs = spielstand({ buero: 5 });

  it("nur freie Spieler, außer der Schalter erlaubt andere Teams; der eigene Kader fehlt immer", () => {
    expect(scoutSuchfeldGroesse(gs, TEAM, { bereich: { art: "offen" } })).toBe(38);
    expect(scoutSuchfeldGroesse(gs, TEAM, { bereich: { art: "offen" }, filter: { auchAndereTeams: true } })).toBe(39);
  });

  it("Marktwert und Gehalt sind immer scharf", () => {
    // Marktwert 10 + Nummer: 15..24 = Spieler 5..14, davon ohne p-1/p-2.
    expect(scoutSuchfeldGroesse(gs, TEAM, { bereich: { art: "offen" }, filter: { marktwertVon: 15, marktwertBis: 24 } })).toBe(10);
    const billig = scoutSuchfeldGroesse(gs, TEAM, { bereich: { art: "offen" }, filter: { gehaltBis: 3 } });
    expect(billig).toBeGreaterThan(0);
    expect(billig).toBeLessThan(38);
  });

  it("zählt Klasse und Achse, aber nie verdeckte Stärken (sonst verriete die Vorschau Werte)", () => {
    const krieger = scoutSuchfeldGroesse(gs, TEAM, { bereich: { art: "klasse", className: "Krieger" } });
    expect(krieger).toBeGreaterThan(0);
    expect(krieger).toBeLessThan(38);
    const offen = scoutSuchfeldGroesse(gs, TEAM, { bereich: { art: "offen" } });
    expect(scoutSuchfeldGroesse(gs, TEAM, { bereich: { art: "offen" }, staerken: [{ art: "disziplin", disziplinId: DISZ, stufe: "spitze" }] })).toBe(offen);
    expect(scoutSuchfeldGroesse(gs, TEAM, { bereich: { art: "disziplin", disziplinId: DISZ, stufe: "spitze" } })).toBe(offen);
    expect(scoutSuchfeldGroesse(gs, TEAM, { bereich: { art: "achse", achse: "pow", ab: 60 } })).toBeLessThan(offen);
  });
});

describe("Scouting-Aufträge: Sichtung und Fund", () => {
  it("sichtet je Spieltag so viele Spieler wie das Tempo, mit +25 Sicherheit und Quelle Auftrag", () => {
    const { gs, id } = lege(spielstand({ buero: 0, nebelAus: true }), { art: "disziplin", disziplinId: DISZ, stufe: "solide" });
    const nach = tag(gs, 1);
    const stand = scoutAuftragStand(nach, TEAM);
    const auftrag = stand.auftraege.find((a) => a.id === id)!;
    expect(auftrag.gesichtet).toHaveLength(SCOUT_AUFTRAG_STUFEN[0]!.tempo);
    // Ohne Nebel ist die Reihenfolge der wahre Wert: Spieler mit Wert 69 (p-40) zuerst.
    expect(auftrag.gesichtet[0]).toBe("p-40");
    expect(auftrag.funde.map((f) => f.playerId)).toEqual(["p-40"]);
    const record = getTeamScoutIntelRecords(nach, TEAM).find((r) => r.playerId === "p-40")!;
    expect(record).toMatchObject({ source: "auftrag", auftragId: id, certainty: 25 });
  });

  it("derselbe Spielstand gibt dieselbe Reihenfolge (kein Zufall)", () => {
    const start = lege(spielstand({ buero: 3 }), { art: "disziplin", disziplinId: DISZ, stufe: "solide" }).gs;
    const a = tag(tag(start, 1), 2);
    const b = tag(tag(start, 1), 2);
    expect(scoutAuftragStand(a, TEAM).auftraege[0]!.gesichtet).toEqual(scoutAuftragStand(b, TEAM).auftraege[0]!.gesichtet);
  });

  it("entscheidet nach dem gezeigten Bereich, nicht nach dem wahren Wert", () => {
    // Büro 0 + 25 Sicherheit = Stufe 1: der Bereich ist 5 breit. Wahr 54 zeigt „50–54“ (knapp daneben bei Ziel 55), wahr 56 zeigt „55–59“.
    expect(sichtbarerBereich(54, 1, false)).toEqual({ von: 50, bis: 54, exakt: false });
    expect(sichtbarerBereich(56, 1, false)).toEqual({ von: 55, bis: 59, exakt: false });
    expect(sichtbarerBereich(54, 0, false)).toEqual({ von: 50, bis: 59, exakt: false });
    expect(sichtbarerBereich(54, 5, false)).toEqual({ von: 54, bis: 54, exakt: true });
    expect(sichtbarerBereich(54, 0, true)).toEqual({ von: 54, bis: 54, exakt: true });
    const werte = [54, 56, 40, 30];
    const start = lege(spielstand({ buero: 5, werte: [20, 20, ...werte] }), { art: "disziplin", disziplinId: DISZ, stufe: "solide" }).gs;
    // Büro 5 = Stufe 5 nach der Sichtung: ab jetzt exakt. 54 liegt knapp unter 55, 56 darüber.
    let nach = start;
    for (let nr = 1; nr <= 2; nr += 1) nach = tag(nach, nr);
    const auftrag = scoutAuftragStand(nach, TEAM).auftraege[0]!;
    expect(auftrag.funde.map((f) => f.playerId)).toEqual(["p-4"]);
    expect(auftrag.knappDaneben.map((f) => f.playerId)).toEqual(["p-3"]);
    // Wer 15 Punkte unter dem Ziel liegt, wird still verworfen.
    expect(auftrag.gesichtet).toContain("p-5");
    expect([...auftrag.funde, ...auftrag.knappDaneben].map((f) => f.playerId)).not.toContain("p-5");
  });

  it("derselbe Spieltag bucht nur einmal", () => {
    const start = lege(spielstand({ buero: 3 }), { art: "offen" }).gs;
    const einmal = tag(start, 1);
    expect(tag(einmal, 1)).toBe(einmal);
    expect(scoutAuftragStand(einmal, TEAM).auftraege[0]!.gesichtet.length).toBe(SCOUT_AUFTRAG_STUFEN[3]!.tempo);
  });

  it("Funde reifen je Spieltag bis 50, nie darüber", () => {
    const start = lege(spielstand({ buero: 1, nebelAus: true }), { art: "disziplin", disziplinId: DISZ, stufe: "solide" }).gs;
    let nach = tag(start, 1);
    const gewinn = SCOUT_AUFTRAG_STUFEN[1]!.reifenJeSpieltag;
    const sicherheit = () => getTeamScoutIntelRecords(nach, TEAM).find((r) => r.playerId === "p-40")?.certainty;
    expect(sicherheit()).toBe(25);
    nach = tag(nach, 2);
    expect(sicherheit()).toBe(25 + gewinn);
    for (let nr = 3; nr <= 8; nr += 1) nach = tag(nach, nr);
    expect(sicherheit()).toBe(50);
  });

  it("die Fundliste hält höchstens 10, der Überschuss rutscht geparkt ins Archiv", () => {
    // Büro 5: Tempo 3 je Auftrag, 8 Spieltage = 24 Sichtungen, alle sind Funde (öffentliche Suche ohne verdecktes Ziel).
    let gs = lege(spielstand({ buero: 5 }), { art: "offen" }).gs;
    for (let nr = 1; nr <= 8; nr += 1) gs = tag(gs, nr);
    const auftrag = scoutAuftragStand(gs, TEAM).auftraege[0]!;
    expect(auftrag.gesichtet).toHaveLength(24);
    expect(auftrag.funde).toHaveLength(10);
    const aufträge = getTeamScoutIntelRecords(gs, TEAM).filter((r) => r.source === "auftrag");
    expect(aufträge.filter((r) => r.parked)).toHaveLength(14);
  });

  it("„Passt nicht“ nimmt den Fund aus der Liste, das Wissen bleibt, und der Scout zeigt ihn nie wieder", () => {
    const start = lege(spielstand({ buero: 0, nebelAus: true }), { art: "disziplin", disziplinId: DISZ, stufe: "solide" });
    let gs = tag(start.gs, 1);
    const r = lehneScoutFundAb(gs, TEAM, start.id, "p-40");
    if (!r.ok) throw new Error(r.fehler);
    gs = r.gameState;
    expect(scoutAuftragStand(gs, TEAM).auftraege[0]!.funde).toHaveLength(0);
    expect(getTeamScoutIntelRecords(gs, TEAM).find((x) => x.playerId === "p-40")?.certainty).toBe(25);
    gs = tag(gs, 2);
    expect(scoutAuftragStand(gs, TEAM).auftraege[0]!.funde.map((f) => f.playerId)).not.toContain("p-40");
  });

  it("neue Saison: kein Neustart, Funde und „Passt nicht“ bleiben, vergessene Spieler werden wieder gesichtet", () => {
    const start = lege(spielstand({ buero: 3, nebelAus: true }), { art: "disziplin", disziplinId: DISZ, stufe: "solide" });
    let gs = tag(start.gs, 1);
    const r = lehneScoutFundAb(gs, TEAM, start.id, scoutAuftragStand(gs, TEAM).auftraege[0]!.funde[0]!.playerId);
    if (!r.ok) throw new Error(r.fehler);
    gs = r.gameState;
    const abgelehnt = scoutAuftragStand(gs, TEAM).auftraege[0]!.abgelehnt;
    gs = { ...gs, season: { ...gs.season, id: "season-2" }, seasonState: { ...gs.seasonState, seasonId: "season-2", scoutAuftragRegel: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] } } };
    const neu = tag(gs, 1);
    const auftrag = scoutAuftragStand(neu, TEAM).auftraege[0]!;
    expect(auftrag.saisonId).toBe("season-2");
    expect(auftrag.abgelehnt).toEqual(abgelehnt);
    // Die Funde reifen weiter (sie bleiben gesichtet), dazu kommen die neu gesichteten.
    expect(auftrag.gesichtet.length).toBeGreaterThan(SCOUT_AUFTRAG_STUFEN[3]!.tempo);
    expect(auftrag.funde.length).toBeGreaterThan(0);
    expect(auftrag.funde.map((f) => f.playerId)).not.toContain(abgelehnt[0]);
  });
});

describe("Scouting-Aufträge: Kosten", () => {
  it("der Preis sinkt mit der Stufe, der erste Auftrag ist gratis", () => {
    const preise = SCOUT_AUFTRAG_STUFEN.slice(1).map((_, i) => scoutAuftragGebuehr(i + 1, 1));
    expect(preise.every((p) => p > 0)).toBe(true);
    expect([...preise].sort((a, b) => b - a)).toEqual(preise);
    expect(scoutAuftragGebuehr(0, 0)).toBe(0);
    expect(scoutAuftragGebuehr(0, 1)).toBe(0);
  });

  it("ein einziger Auftrag kostet nie etwas, auch bei leerer Kasse", () => {
    const gs = lege(spielstand({ buero: 0, cash: 0 }), { art: "offen" }).gs;
    const nach = tag(gs, 1);
    expect(nach.teams.find((t) => t.teamId === TEAM)!.cash).toBe(0);
    expect(scoutAuftragStand(nach, TEAM).gebuehren).toHaveLength(0);
    expect(scoutAuftragStand(nach, TEAM).auftraege[0]!.gesichtet).toHaveLength(1);
  });

  it("der zweite Auftrag kostet die Gebühr der Stufe und wird gebucht", () => {
    let gs = spielstand({ buero: 1, cash: 10 });
    gs = lege(gs, { art: "offen" }).gs;
    gs = lege(gs, { art: "klasse", className: "Krieger" }).gs;
    const nach = tag(gs, 1);
    expect(nach.teams.find((t) => t.teamId === TEAM)!.cash).toBe(9.8);
    expect(scoutAuftragStand(nach, TEAM).gebuehren).toEqual([expect.objectContaining({ betrag: 0.2, auftraege: 1, seasonId: "season-1" })]);
    expect(nach.teams.find((t) => t.teamId === ANDERES)!.cash).toBe(50);
  });

  it("die Gebühr steht im Kontoauszug des Teams (gezeigt = gebucht)", () => {
    let gs = spielstand({ buero: 1, cash: 10 });
    gs = lege(gs, { art: "offen" }).gs;
    gs = lege(gs, { art: "klasse", className: "Krieger" }).gs;
    const nach = tag(gs, 1);
    const zeilen = buildKontoauszuege(nach).get(TEAM)!.zeilen.filter((z) => z.art === "scouting_auftrag_spieltag");
    expect(zeilen).toHaveLength(1);
    expect(zeilen[0]).toMatchObject({ betrag: -0.2, phase: "saison", matchdayId: "md-1" });
    expect(buildKontoauszuege(nach).get(ANDERES)?.zeilen.some((z) => z.art === "scouting_auftrag_spieltag") ?? false).toBe(false);
  });

  it("Rundungsreste gehen in den nächsten Spieltag: fünf Spieltage kosten genau fünfmal die Gebühr", () => {
    let gs = spielstand({ buero: 2, cash: 10 });
    gs = lege(gs, { art: "offen" }).gs;
    gs = lege(gs, { art: "klasse", className: "Krieger" }).gs;
    for (let nr = 1; nr <= 5; nr += 1) gs = tag(gs, nr);
    const gebucht = scoutAuftragStand(gs, TEAM).gebuehren.reduce((summe, g) => summe + g.betrag, 0);
    expect(Math.round(gebucht * 100) / 100).toBe(0.8);
    expect(gs.teams.find((t) => t.teamId === TEAM)!.cash).toBe(Math.round((10 - gebucht) * 10) / 10);
  });

  it("reicht die Kasse nicht, ruht der bezahlte Auftrag, der erste läuft weiter", () => {
    let gs = spielstand({ buero: 1, cash: 0 });
    const erster = lege(gs, { art: "offen" });
    gs = lege(erster.gs, { art: "klasse", className: "Krieger" }).gs;
    const nach = tag(gs, 1);
    const [a, b] = scoutAuftragStand(nach, TEAM).auftraege;
    expect(a!.gesichtet).toHaveLength(1);
    expect(b!.gesichtet).toHaveLength(0);
    expect(b!.letzterLauf).toEqual({ schluessel: "season-1:md-1", ruhte: true });
    expect(nach.teams.find((t) => t.teamId === TEAM)!.cash).toBe(0);
  });

  it("ein pausierter oder beendeter Auftrag kostet nichts", () => {
    let gs = spielstand({ buero: 1, cash: 10 });
    gs = lege(gs, { art: "offen" }).gs;
    const zweiter = lege(gs, { art: "klasse", className: "Krieger" });
    const pause = pausiereScoutAuftrag(zweiter.gs, TEAM, zweiter.id, true);
    if (!pause.ok) throw new Error(pause.fehler);
    expect(tag(pause.gameState, 1).teams.find((t) => t.teamId === TEAM)!.cash).toBe(10);
    const ende = beendeScoutAuftrag(zweiter.gs, TEAM, zweiter.id);
    if (!ende.ok) throw new Error(ende.fehler);
    expect(tag(ende.gameState, 1).teams.find((t) => t.teamId === TEAM)!.cash).toBe(10);
  });
});

describe("Scouting-Aufträge: Anbindung an den Spieltag und Mehrspieler", () => {
  it("der Spieltags-Tick lässt die Aufträge laufen, auch ohne Office, und der Refresh behält die Funde", () => {
    // Die Auto-Wunschliste (PR 3) legt den Fund sonst selbst auf die Wunschliste; dieser Fall prüft den reinen Kern.
    const start = setzeScoutAutoWunschliste(lege(spielstand({ buero: 0 }), { art: "offen" }).gs, TEAM, false);
    // Die Aufträge laufen seit PR 3 nicht mehr im Scouting-Dienst (Browser-Bundle), sondern im Spieltagsabschluss: `tag` ist dieser Aufruf.
    const nach = tag(start, 1);
    expect(scoutAuftragStand(nach, TEAM).auftraege[0]!.gesichtet).toHaveLength(1);
    const gefunden = scoutAuftragStand(nach, TEAM).auftraege[0]!.funde[0]!.playerId;
    const refresh = refreshScoutPipeline(nach, TEAM);
    expect(getTeamScoutIntelRecords(refresh, TEAM).find((r) => r.playerId === gefunden)?.source).toBe("auftrag");
    // Der Tick der Wunschliste lässt die Funde der Aufträge in Ruhe (sie reifen im Auftrag).
    const wieder = advanceScoutIntelTick({ gameState: refresh, phase: "matchday", matchdayId: "md-1" });
    expect(wieder).toBeDefined();
    expect(getTeamScoutIntelRecords(wieder, TEAM).find((r) => r.playerId === gefunden)?.certainty).toBe(25);
  });

  it("die Vorsaison-Phase (preseason) lässt keinen Auftrag laufen", () => {
    const start = lege(spielstand({ buero: 3 }), { art: "offen" }).gs;
    const nach = advanceScoutIntelTick({ gameState: start, phase: "preseason" });
    expect(scoutAuftragStand(nach, TEAM).auftraege[0]!.gesichtet).toHaveLength(0);
  });

  it("Aufträge liegen je Team getrennt; ein Team ohne Auftrag bleibt unberührt", () => {
    let gs = spielstand({ buero: 3 });
    gs = lege(gs, { art: "offen" }).gs;
    gs = lege(gs, { art: "klasse", className: "Magier" }, {}, ANDERES).gs;
    const nach = tag(gs, 1);
    expect(scoutAuftragStand(nach, TEAM).auftraege[0]!.bereich).toEqual({ art: "offen" });
    expect(scoutAuftragStand(nach, ANDERES).auftraege[0]!.bereich).toEqual({ art: "klasse", className: "Magier" });
    expect(getTeamScoutIntelRecords(nach, TEAM).every((r) => r.teamId === TEAM)).toBe(true);
    expect(getTeamScoutIntelRecords(nach, ANDERES).every((r) => r.teamId === ANDERES)).toBe(true);
    // Kein Exklusivrecht: beide dürfen denselben Spieler finden, der Fund reserviert nichts.
    expect(nach.rosters).toEqual(gs.rosters);
    // Nur teamIds mit Auftrag laufen, ein Team ohne Auftrag-Stand bekommt keinen.
    const nurEines = tag(gs, 1, { teamIds: [TEAM] });
    expect(scoutAuftragStand(nurEines, ANDERES).auftraege[0]!.gesichtet).toHaveLength(0);
  });

  it("beenden nimmt die Funde aus der Liste, das Wissen bleibt als Kurzbericht", () => {
    const start = lege(spielstand({ buero: 3, nebelAus: true }), { art: "disziplin", disziplinId: DISZ, stufe: "solide" });
    const nach = tag(start.gs, 1);
    expect(getTeamScoutIntelRecords(nach, TEAM).some((r) => r.source === "auftrag")).toBe(true);
    const ende = beendeScoutAuftrag(nach, TEAM, start.id);
    if (!ende.ok) throw new Error(ende.fehler);
    expect(getTeamScoutIntelRecords(ende.gameState, TEAM).some((r) => r.source === "auftrag")).toBe(true);
    expect(scoutAuftragStand(ende.gameState, TEAM).auftraege).toHaveLength(0);
  });
});

describe("Scouting-Aufträge: Wissen für alle Gesichteten (14.12.)", () => {
  // Büro 0, Ziel „stark“ (65): die Spieler 40 und 39 (Wert 69/68) passen, die niedrigeren nicht.
  const start = () => lege(spielstand({ buero: 5, nebelAus: true, werte: [90, 50, ...Array.from({ length: 38 }, (_, i) => 30 + i)] }), { art: "disziplin", disziplinId: DISZ, stufe: "stark" });

  it("auch wer nicht passt, bringt den Kurzbericht, mit Grund; er zählt nicht als Fund", () => {
    // Nur Spieler mit dem Wert 30 bis 40 im Suchfeld: keiner erreicht 65.
    const gs = lege(spielstand({ buero: 0, nebelAus: true, werte: [90, 50, 30, 31, 32, 33] }), { art: "disziplin", disziplinId: DISZ, stufe: "stark" }).gs;
    const nach = tag(gs, 1);
    const auftrag = scoutAuftragStand(nach, TEAM).auftraege[0]!;
    expect(auftrag.gesichtet).toHaveLength(1);
    expect(auftrag.funde).toHaveLength(0);
    const record = getTeamScoutIntelRecords(nach, TEAM).find((r) => r.playerId === auftrag.gesichtet[0])!;
    expect(record).toMatchObject({ source: "auftrag", certainty: 25 });
    expect(record.grund).toBe(`disziplin:${DISZ}:65`);
  });

  it("das Wissen gilt für jeden Auftrag: der Spieler bleibt gesichtet und wird nicht voll ausgescoutet", () => {
    const gs = lege(spielstand({ buero: 0, nebelAus: true, werte: [90, 50, 30, 31, 32, 33] }), { art: "disziplin", disziplinId: DISZ, stufe: "stark" }).gs;
    let nach = tag(gs, 1);
    nach = tag(nach, 2);
    nach = tag(nach, 3);
    const records = getTeamScoutIntelRecords(nach, TEAM).filter((r) => r.source === "auftrag");
    expect(records).toHaveLength(3);
    expect(records.every((r) => r.certainty === 25)).toBe(true);
  });

  it("das Wissen verblasst stufenweise und fällt nach etwa einer Saison ganz weg", () => {
    const gs = lege(spielstand({ buero: 0, nebelAus: true, werte: [90, 50, 30, 31, 32, 33] }), { art: "disziplin", disziplinId: DISZ, stufe: "stark" }).gs;
    const nach = tag(gs, 1);
    const playerId = scoutAuftragStand(nach, TEAM).auftraege[0]!.gesichtet[0]!;
    const frisch = getPlayerScoutCertainty(nach, TEAM, playerId);
    expect(frisch).toBe(25);
    // 8 Spieltage je Saison, ein Schritt je 0,8 Saisons (6,4 Spieltage): nach 7 Spieltagen ist die Stufe weg.
    const spaeter = { ...nach, season: { ...nach.season, currentMatchday: 8 } };
    expect(getPlayerScoutCertainty(spaeter, TEAM, playerId)).toBe(0);
    // In der nächsten Saison zählt der Record weiter (nicht mehr ohne Stempel): mit Büro 3 bleibt dann nur das Büro.
    const naechste = { ...nach, season: { ...nach.season, id: "season-2", year: 2 }, seasonState: { ...nach.seasonState, seasonId: "season-2", scoutAuftragRegel: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" as const }] } } };
    expect(getPlayerScoutCertainty(naechste, TEAM, playerId)).toBe(0);
    expect(getTeamScoutIntelRecords(naechste, TEAM)).toHaveLength(0);
  });

  it("mit höherer Sicherheit verblasst es langsamer und bleibt über die Saisongrenze sichtbar", () => {
    const { gs } = start();
    let nach = gs;
    for (let nr = 1; nr <= 3; nr += 1) nach = tag(nach, nr);
    const fund = scoutAuftragStand(nach, TEAM).auftraege[0]!.funde[0]!.playerId;
    const vorher = getPlayerScoutCertainty(nach, TEAM, fund);
    expect(vorher).toBeGreaterThanOrEqual(25);
    const naechste = { ...nach, season: { ...nach.season, id: "season-2", year: 2, currentMatchday: 1 }, seasonState: { ...nach.seasonState, seasonId: "season-2", scoutAuftragRegel: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" as const }] } } };
    const danach = getPlayerScoutCertainty(naechste, TEAM, fund);
    expect(danach).toBeLessThan(vorher);
    expect(danach).toBeGreaterThanOrEqual(0);
  });

  it("die Obergrenze hält die Kurzberichte klein, ein ganz verblasster Record fällt weg", () => {
    let gs = lege(spielstand({ buero: 5, nebelAus: true, werte: [90, 50, ...Array.from({ length: 200 }, () => 30)] }), { art: "disziplin", disziplinId: DISZ, stufe: "spitze" }).gs;
    for (let nr = 1; nr <= 8; nr += 1) gs = tag(gs, nr);
    const kurz = getTeamScoutIntelRecords(gs, TEAM).filter((r) => r.source === "auftrag");
    expect(kurz.length).toBeGreaterThan(0);
    expect(kurz.length).toBeLessThanOrEqual(SCOUT_KURZBERICHT_MAX);
  });

  it("verkaufte eigene Spieler kennt man zunächst zu 100 %, dann verschwimmt es", () => {
    const gs = spielstand({ buero: 0 });
    const verkauft: GameState = {
      ...gs,
      rosters: gs.rosters.filter((r) => r.playerId !== "p-1"),
      transferHistory: [{ id: "t1", playerId: "p-1", seasonId: "season-1", matchdayId: "md-2", seasonLabel: "S1", transferType: "sell", fromTeamId: TEAM, toTeamId: ANDERES, fee: 5, salary: 1, marketValue: 5, remainingContractLength: 2, happenedAt: "2026-12-13T00:00:00.000Z" }],
    };
    expect(getEffectiveScoutingLevel(verkauft, TEAM, "p-1")).toBe(5);
    expect(getEffectiveScoutingLevel(verkauft, TEAM, "p-3")).toBe(0);
    const spaeter = { ...verkauft, season: { ...verkauft.season, id: "season-2", year: 2, currentMatchday: 1 }, seasonState: { ...verkauft.seasonState, scoutAuftragRegel: { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" as const }] } } };
    expect(getEffectiveScoutingLevel(spaeter, TEAM, "p-1")).toBeLessThan(5);
    expect(getEffectiveScoutingLevel(spaeter, TEAM, "p-1")).toBeGreaterThan(0);
    const viel = { ...verkauft, season: { ...verkauft.season, id: "season-6", year: 6 } };
    expect(getEffectiveScoutingLevel(viel, TEAM, "p-1")).toBe(0);
    // Rückweg: ohne Stempel „neu“ gilt das alte Verhalten.
    const alt = spielstand({ buero: 0, regel: "alt" });
    expect(getEffectiveScoutingLevel({ ...alt, rosters: [], transferHistory: verkauft.transferHistory }, TEAM, "p-1")).toBe(0);
  });
});
