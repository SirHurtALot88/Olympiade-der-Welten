import { describe, expect, it } from "vitest";
import { leseTeam } from "@/lib/ausruestung/ausruestung-lager";
import { bucheAwardTruhen, bucheRuhmFuerSpieltag, buchePlatzierungsGold, platzierungsGutscheine, zerlegeRuhmSeite } from "@/lib/ausruestung/ausruestung-ruhm";
import { kiWahlTruhe, kiAusruestungsRunde } from "@/lib/ausruestung/ausruestung-ki";
import { oeffneKiste, truhenStatus } from "@/lib/ausruestung/ausruestung-truhen";
import { wendeAusruestungAktionAn } from "@/lib/ausruestung/ausruestung-aktionen";
import { ruhmRegel2Aktiv, ruhmRegelFuer } from "@/lib/resolve/ruhm-regel";
import type { DisciplineResultRecord, GameState } from "@/lib/data/olyDataTypes";
import { IDS, mitSpieltag, spielstand } from "./ausruestung-hilfe";

const REGEL = { besitz: true, wirkung: "keine", schmiede: 0, effekte: "aus", ruhm2: true } as const;
const ALT = { ...REGEL, ruhm2: false };

function mitTeam(g: GameState, teamId: string, patch: Record<string, unknown>): GameState {
  const a = g.ausruestung ?? { version: 1, saat: "t", spieltage: 5, teams: {}, gebucht: {}, platzierungGebucht: {} };
  const alt = a.teams[teamId] ?? { ruhm: 0, teile: 0, lager: [], gutscheine: { holz: 0, eisen: 0, gold: 0 }, offeneKiste: null, kisten: 0, letztesRuhmGold: null, verlauf: [] };
  return { ...g, ausruestung: { ...a, teams: { ...a.teams, [teamId]: { ...alt, ...patch } } } } as GameState;
}

describe("Ruhm-Regel 2: Quellen", () => {
  it("Antritt 3 auch bei null Punkten, einmal je Spieltag (nicht je Seite)", () => {
    const g = mitSpieltag(spielstand({ ruhm2: true }), IDS[0]!, { "T-K2": [0, 0], "T-H1": [2, 1] });
    const n = bucheRuhmFuerSpieltag(g, `mr-${IDS[0]}`, {});
    expect(leseTeam(n, "T-K2").ruhm).toBe(3);
    expect(leseTeam(n, "T-H1").ruhm).toBe(3 + 3);
    expect(leseTeam(n, "T-H1").ruhmHerkunft).toEqual({ antritt: 3, punkte: 3, favorit: 0 });
    expect(bucheRuhmFuerSpieltag(n, `mr-${IDS[0]}`, {})).toBe(n);
  });
  it("alte Regel: kein Antritt", () => {
    const g = mitSpieltag(spielstand(), IDS[0]!, { "T-K2": [0, 0] });
    expect(bucheRuhmFuerSpieltag(g, `mr-${IDS[0]}`, {}).ausruestung!.teams["T-K2"]).toBeUndefined();
  });
  it("Favorit: Sieg gegen Erwartungsrang mindestens 4 besser, nur bei Sieg", () => {
    const z = (id: string, tp: number, opp: string) =>
      ({ id, matchdayResultId: "m", teamId: id, disciplineId: "hockey", disciplineSide: "d1", rank: 1, teamPoints: tp, opponentTeamId: opp }) as unknown as DisciplineResultRecord;
    const zeilen = [z("A", 2, "B"), z("B", 0, "A")];
    expect(zerlegeRuhmSeite(zeilen, "d1", "A", true, { A: 10, B: 6 }).favorit).toBe(1);
    expect(zerlegeRuhmSeite(zeilen, "d1", "A", true, { A: 10, B: 7 }).favorit).toBe(0);
    expect(zerlegeRuhmSeite(zeilen, "d1", "B", true, { A: 10, B: 6 }).favorit).toBe(0);
    expect(zerlegeRuhmSeite(zeilen, "d1", "A", false, { A: 10, B: 6 }).favorit).toBe(0);
  });
  it("Pod: bessere Platzierung gegen Favorit zaehlt", () => {
    const z = (id: string, platz: number) =>
      ({ id, matchdayResultId: "m", teamId: id, disciplineId: "tdm", disciplineSide: "d1", rank: platz, teamPoints: 1, miniDmPod: { podId: "p", platz } }) as unknown as DisciplineResultRecord;
    const zeilen = [z("A", 1), z("B", 2), z("C", 3)];
    expect(zerlegeRuhmSeite(zeilen, "d1", "A", true, { A: 12, B: 8, C: 12 }).favorit).toBe(1);
  });
});

describe("Ruhm-Regel 2: Truhen", () => {
  const reich = (extra = {}) => mitTeam(spielstand({ ruhm2: true }), "T-H1", { ruhm: 100, ...extra });
  it("keine Gold-Sperre", () => {
    const g = reich({ letztesRuhmGold: 5 });
    expect(truhenStatus(g, "T-H1", "gold", true).moeglich).toBe(true);
    expect(truhenStatus(g, "T-H1", "gold", false).moeglich).toBe(false);
    expect(oeffneKiste(g, "T-H1", "gold", REGEL).ok).toBe(true);
  });
  it("Aufwerten: 8 Teile Holz zu Eisen, 16 Eisen zu Gold; bezahlt wird die Ausgangstruhe", () => {
    expect(oeffneKiste(reich({ teile: 7 }), "T-H1", "holz", REGEL, true, { aufwerten: true }).ok).toBe(false);
    const r = oeffneKiste(reich({ teile: 8 }), "T-H1", "holz", REGEL, true, { aufwerten: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      const t = leseTeam(r.gameState, "T-H1");
      expect(t.ruhm).toBe(90);
      expect(t.teile).toBe(0);
      expect(t.offeneKiste?.truhe).toBe("eisen");
      expect(t.offeneKiste?.aufgewertetVon).toBe("holz");
    }
    const e = oeffneKiste(reich({ teile: 16 }), "T-H1", "eisen", REGEL, true, { aufwerten: true });
    expect(e.ok && leseTeam(e.gameState, "T-H1").offeneKiste?.truhe).toBe("gold");
    expect(oeffneKiste(reich({ teile: 99 }), "T-H1", "gold", REGEL, true, { aufwerten: true }).ok).toBe(false);
    expect(oeffneKiste(reich({ teile: 99 }), "T-H1", "holz", ALT, true, { aufwerten: true }).ok).toBe(false);
  });
  it("Gutschein wird aufgewertet", () => {
    const g = mitTeam(spielstand({ ruhm2: true }), "T-H1", { teile: 8, gutscheine: { holz: 1, eisen: 0, gold: 0 } });
    const r = oeffneKiste(g, "T-H1", "holz", REGEL, true, { aufwerten: true });
    expect(r.ok && leseTeam(r.gameState, "T-H1").gutscheine.holz).toBe(0);
  });
  it("Episches faellt nur in Regel 2", () => {
    let epische = 0;
    for (let i = 0; i < 60; i += 1) {
      const g = mitTeam(spielstand({ ruhm2: true }), `T-X${i}`, { ruhm: 100 });
      const r = oeffneKiste(g, `T-X${i}`, "gold", REGEL);
      if (r.ok) epische += leseTeam(r.gameState, `T-X${i}`).offeneKiste!.funde.filter((f) => f.art === "teil" && f.teil.seltenheit === "episch").length;
    }
    expect(epische).toBeGreaterThan(0);
    for (let i = 0; i < 60; i += 1) {
      const g = mitTeam(spielstand(), `T-X${i}`, { ruhm: 100 });
      const r = oeffneKiste(g, `T-X${i}`, "gold", ALT);
      if (r.ok) expect(leseTeam(r.gameState, `T-X${i}`).offeneKiste!.funde.some((f) => f.art === "teil" && f.teil.seltenheit === "episch")).toBe(false);
    }
  });
  it("Aktion kennt aufwerten", () => {
    const g = mitTeam(spielstand({ ruhm2: true }), "T-H1", { ruhm: 10, teile: 8 });
    const r = wendeAusruestungAktionAn(g, "T-H1", { aktion: "kiste_oeffnen", truhe: "holz", aufwerten: true }, {});
    expect(r.ok).toBe(true);
    expect(leseTeam(r.gameState, "T-H1").offeneKiste?.truhe).toBe("eisen");
  });
});

describe("Ruhm-Regel 2: Gutscheine je Liga", () => {
  function ligaSpiel() {
    let g = spielstand({ ruhm2: true });
    g = { ...g, seasonState: { ...g.seasonState, leagueByTeamId: { "T-H1": "liga1", "T-K1": "liga1", "T-H2": "liga2", "T-K2": "liga2" } } } as GameState;
    g = mitSpieltag(g, IDS[0]!, { "T-H1": [3, 3], "T-K1": [1, 1], "T-H2": [2, 2], "T-K2": [0, 0] });
    return mitSpieltag(g, IDS[1]!, { "T-H1": [3, 3], "T-K1": [1, 1], "T-H2": [2, 2], "T-K2": [0, 0] });
  }
  it("Platz 1 Gold, Platz 2 Eisen je Liga", () => {
    const l = platzierungsGutscheine(ligaSpiel(), { "T-H1": 1, "T-K1": 2, "T-H2": 1, "T-K2": 2 });
    expect(l.filter((x) => x.art === "gold").map((x) => x.teamId).sort()).toEqual(["T-H1", "T-H2"]);
    expect(l.filter((x) => x.art === "eisen").map((x) => x.teamId).sort()).toEqual(["T-K1", "T-K2"]);
  });
  it("Ueberflieger: groesstes Plus ohne Platz 1 bis 3, hoechstens drei, kein Doppel", () => {
    let g = spielstand({ ruhm2: true });
    const ids = Array.from({ length: 8 }, (_, i) => `L${i}`);
    g = { ...g, teams: ids.map((id) => ({ ...g.teams[0]!, teamId: id, humanControlled: false })) } as GameState;
    const punkte: Record<string, [number, number]> = {};
    ids.forEach((id, i) => (punkte[id] = [8 - i, 0]));
    g = mitSpieltag(g, IDS[0]!, punkte);
    const erw = { L0: 1, L1: 2, L2: 3, L3: 8, L4: 6, L5: 8, L6: 7, L7: 4 };
    const l = platzierungsGutscheine(g, erw);
    expect(l.filter((x) => x.grund === "ueberflieger").map((x) => x.teamId)).toEqual(["L3", "L5", "L4"]);
    expect(new Set(l.map((x) => x.teamId)).size).toBe(l.length);
  });
  it("Buchung zur Halbzeit einmal", () => {
    // Zwei von vier Spieltagen gebucht = Halbzeit.
    const halb = buchePlatzierungsGold(ligaSpiel(), {});
    expect(leseTeam(halb, "T-H1").gutscheine.gold).toBe(1);
    expect(leseTeam(halb, "T-H2").gutscheine.gold).toBe(1);
    expect(buchePlatzierungsGold(halb, {})).toBe(halb);
  });
  it("Award-Truhe: eine je Team, einmal je Saison", () => {
    let g = mitSpieltag(spielstand({ ruhm2: true }), IDS[0]!, { "T-H1": [1, 1] });
    g = { ...g, seasonState: { ...g.seasonState, awardsVergabe: { seasonId: "s1", spieler: [{ teamId: "T-H1" }, { teamId: "T-H1" }, { teamId: "T-K1" }], tage: {}, wirkung: {}, gebuchtAm: "" } } } as unknown as GameState;
    const n = bucheAwardTruhen(g, {});
    expect(leseTeam(n, "T-H1").gutscheine.eisen).toBe(1);
    expect(leseTeam(n, "T-K1").gutscheine.eisen).toBe(1);
    expect(bucheAwardTruhen(n, {})).toBe(n);
  });
});

describe("Ruhm-Regel 2: KI", () => {
  const w = (t: Record<string, unknown>, k = { risiko: 5, spieltageRest: 10 }) => kiWahlTruhe(mitTeam(spielstand({ ruhm2: true }), "T-K1", t), "T-K1", k);
  it("spart: bei 10 Ruhm mit vier Teilen im Lager keine Holztruhe", () => {
    const teil = (i: number) => ({ art: "teil", teil: { id: `x${i}`, familie: "helm", seltenheit: "standard", name: "x", affixe: [], herkunft: { quelle: "start" } } });
    expect(w({ ruhm: 10 })).toEqual({ art: "holz", aufwerten: false });
    expect(w({ ruhm: 10, lager: [0, 1, 2, 3].map(teil) })).toBeNull();
  });
  it("erreicht Eisen und Gold", () => {
    expect(w({ ruhm: 22 })).toEqual({ art: "eisen", aufwerten: false });
    expect(w({ ruhm: 46 })).toEqual({ art: "gold", aufwerten: false });
  });
  it("Mutige sparen auf Gold, wenn es erreichbar ist", () => {
    expect(w({ ruhm: 30 }, { risiko: 8, spieltageRest: 10 })).toBeNull();
    expect(w({ ruhm: 30 }, { risiko: 8, spieltageRest: 2 })).toEqual({ art: "eisen", aufwerten: false });
  });
  it("Gutschein zuerst, mit Teilen aufgewertet", () => {
    expect(w({ gutscheine: { holz: 1, eisen: 0, gold: 0 }, teile: 8 })).toEqual({ art: "holz", aufwerten: true });
    expect(w({ gutscheine: { holz: 1, eisen: 0, gold: 0 }, teile: 2 })).toEqual({ art: "holz", aufwerten: false });
  });
  it("Runde kommt an Eisen", () => {
    const n = kiAusruestungsRunde(mitTeam(spielstand({ ruhm2: true }), "T-K1", { ruhm: 22 }), "T-K1", REGEL);
    expect(leseTeam(n, "T-K1").kisten).toBe(1);
    expect(leseTeam(n, "T-K1").ruhm).toBe(2);
  });
});

describe("Ruhm-Regel 2: Stempel", () => {
  it("laufender Spielstand: gebuchter Spieltag alt, naechster neu; Notbremse alt", () => {
    const g = spielstand({ gebucht: [IDS[0]!] });
    const ohne = { ...g, seasonState: { ...g.seasonState, ruhmRegel: undefined } } as GameState;
    expect(ruhmRegelFuer(ohne, IDS[0]!, {})).toBe("alt");
    expect(ruhmRegelFuer(ohne, IDS[1]!, {})).toBe("neu");
    expect(ruhmRegel2Aktiv(ohne, null, {})).toBe(true);
    expect(ruhmRegel2Aktiv(ohne, null, { OLY_RUHM_REGEL: "aus-sofort" })).toBe(false);
  });
});
