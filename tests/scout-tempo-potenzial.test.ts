import { describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { legeScoutAuftragAn, fuehreScoutAuftraegeAus, scoutAuftragStand } from "@/lib/scouting/scout-auftraege";
import { baueScoutAuftraegeAnsicht } from "@/lib/scouting/scout-auftraege-ansicht";
import { SCOUT_AUFTRAG_STUFEN, SCOUT_SICHT_SICHERHEIT_SCHNELL, SCOUT_TEMPO_NEU, SCOUT_TEMPO_SCHNELL, SCOUT_VORSCHAU_SPIELTAGE, scoutAuftragStufe } from "@/lib/scouting/scout-auftrag-tabelle";
import { potenzialBreite, potenzialSpanne, potenzialText, scoutPotenzialFuer, SCOUT_POTENZIAL_REST } from "@/lib/scouting/scout-potenzial";

const TEAM = "M-M";

function spieler(nr: number): Player {
  return {
    id: `p-${nr}`, name: `Spieler ${nr}`, rating: 30 + nr, marketValue: 10 + nr, salaryDemand: 3, className: "Krieger", race: "Mensch",
    alignment: "neutral", gender: "n/a", subclasses: [], traitsPositive: [], traitsNegative: [],
    coreStats: { pow: 40 + (nr % 30), spe: 50, men: 50, soc: 50 }, preferredDisciplineIds: [], disciplineRatings: {},
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 }, flavorEn: "", flavorDe: "",
  } as unknown as Player;
}

function spielstand(tempo: "alt" | "neu" | "schnell" | false, buero = 0): GameState {
  const stempel = (format: string) => ({ seasonId: "season-1", wechsel: [{ ab: null, format }] });
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "S1", year: 1, currentMatchday: 1, matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1", schedule: [], standings: {},
      teamFacilities: { [TEAM]: { facilities: { scouting_office: { level: buero, enabled: true } } } },
      scoutAuftragRegel: stempel("neu"),
      ...(tempo === false ? {} : { scoutTempo: stempel(tempo) }),
    },
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [{ teamId: TEAM, name: "Mayhem", shortCode: TEAM, budget: 100, cash: 50, identityId: TEAM, humanControlled: true, rosterLimit: 14 }],
    teamIdentities: [],
    players: Array.from({ length: 40 }, (_, i) => spieler(i + 1)),
    rosters: [{ teamId: TEAM, playerId: "p-1" }],
    playerPotential: Array.from({ length: 40 }, (_, i) => ({ playerId: `p-${i + 1}`, hiddenPotentialScore: 40 + i })),
    contracts: [], transferListings: [], transferHistory: [], logs: [], disciplines: [],
  } as unknown as GameState;
}

const gesichtet = (gs: GameState) => {
  const r = legeScoutAuftragAn(gs, TEAM, { bereich: { art: "offen" } });
  if (!r.ok) throw new Error(r.fehler);
  const nach = fuehreScoutAuftraegeAus(r.gameState, { matchdayId: "md-1", jetzt: "2026-12-18T00:00:00.000Z" });
  return scoutAuftragStand(nach, TEAM).auftraege[0]!.gesichtet.length;
};

describe("Scout-Tempo (Stempel scoutTempo)", () => {
  it("Tabelle: neues Tempo ist je Stufe höher als das alte und steigt mit dem Office", () => {
    SCOUT_AUFTRAG_STUFEN.forEach((s, i) => expect(SCOUT_TEMPO_NEU[i]!).toBeGreaterThan(s.tempo));
    expect([...SCOUT_TEMPO_NEU].sort((a, b) => a - b)).toEqual([...SCOUT_TEMPO_NEU]);
    expect(scoutAuftragStufe(0, true).tempo).toBe(SCOUT_TEMPO_NEU[0]);
    expect(scoutAuftragStufe(0).tempo).toBe(SCOUT_AUFTRAG_STUFEN[0]!.tempo);
  });
  it("ohne Stempel und mit Rückweg „alt“ sichtet ein Auftrag wie bisher, mit „neu“ mehr", () => {
    expect(gesichtet(spielstand(false))).toBe(SCOUT_AUFTRAG_STUFEN[0]!.tempo);
    expect(gesichtet(spielstand("alt"))).toBe(SCOUT_AUFTRAG_STUFEN[0]!.tempo);
    expect(gesichtet(spielstand("neu"))).toBe(SCOUT_TEMPO_NEU[0]);
    expect(gesichtet(spielstand("neu", 3))).toBe(SCOUT_TEMPO_NEU[3]);
  });
  it("„schnell“ (19.12.): ohne Office 4 Spieler je Spieltag, je Stufe einer mehr, Sichtung gibt 40 Sicherheit", () => {
    expect([...SCOUT_TEMPO_SCHNELL]).toEqual([4, 5, 6, 7, 8, 9]);
    SCOUT_TEMPO_SCHNELL.forEach((t, i) => expect(t).toBeGreaterThan(SCOUT_TEMPO_NEU[i]! - 1));
    expect(scoutAuftragStufe(0, "schnell").sichtSicherheit).toBe(SCOUT_SICHT_SICHERHEIT_SCHNELL);
    expect(scoutAuftragStufe(0, "neu").sichtSicherheit).toBe(25);
    expect(scoutAuftragStufe(0).sichtSicherheit).toBe(25);
    expect(gesichtet(spielstand("schnell"))).toBe(4);
    expect(gesichtet(spielstand("schnell", 3))).toBe(7);
  });
  it("„schnell“: in 5 Spieltagen sind 20 Spieler gesichtet und jeder hat den 40er-Kurzbericht", () => {
    const r = legeScoutAuftragAn(spielstand("schnell"), TEAM, { bereich: { art: "offen" } });
    if (!r.ok) throw new Error(r.fehler);
    let gs = r.gameState;
    for (let tag = 1; tag <= SCOUT_VORSCHAU_SPIELTAGE; tag += 1) gs = fuehreScoutAuftraegeAus(gs, { matchdayId: `md-${tag}`, jetzt: `2026-12-18T00:00:0${tag}.000Z` });
    expect(scoutAuftragStand(gs, TEAM).auftraege[0]!.gesichtet).toHaveLength(4 * SCOUT_VORSCHAU_SPIELTAGE);
    const records = gs.seasonState.scoutIntelByTeamId?.[TEAM] ?? [];
    expect(records.filter((x) => x.source === "auftrag").every((x) => x.certainty >= SCOUT_SICHT_SICHERHEIT_SCHNELL)).toBe(true);
  });
  it("die Seite zeigt dasselbe Tempo, das gebucht wird (gezeigt = gebucht)", () => {
    expect(baueScoutAuftraegeAnsicht(spielstand("schnell", 2), TEAM).tempo).toBe(SCOUT_TEMPO_SCHNELL[2]);
    expect(baueScoutAuftraegeAnsicht(spielstand("neu", 2), TEAM).tempo).toBe(SCOUT_TEMPO_NEU[2]);
    expect(baueScoutAuftraegeAnsicht(spielstand("alt", 2), TEAM).tempo).toBe(SCOUT_AUFTRAG_STUFEN[2]!.tempo);
  });
});

describe("Scout-Potenzial als Spanne (gekoppelt ans Wissen in %)", () => {
  it("Breite: etwa 30 bis 25 %, 20 bei 50 %, 10 bei 75 %, danach nie unter der Restspanne (Chris, 21.12.)", () => {
    expect(potenzialBreite(0)).toBe(30);
    expect(potenzialBreite(25)).toBe(30);
    expect(potenzialBreite(50)).toBe(20);
    expect(potenzialBreite(75)).toBe(10);
    expect(potenzialBreite(94)).toBe(SCOUT_POTENZIAL_REST);
    expect(potenzialBreite(95)).toBe(SCOUT_POTENZIAL_REST);
    expect(potenzialBreite(100)).toBe(SCOUT_POTENZIAL_REST);
    expect(SCOUT_POTENZIAL_REST).toBeGreaterThan(1);
    let letzte = 99;
    for (let p = 0; p <= 100; p += 1) { expect(potenzialBreite(p)).toBeLessThanOrEqual(letzte); letzte = potenzialBreite(p); }
  });
  it("ohne Restspanne (eigener Kader) gilt die alte Rechnung: genau ab 95 %", () => {
    expect(potenzialBreite(94, 0)).toBeGreaterThan(1);
    expect(potenzialBreite(95, 0)).toBe(1);
    expect(potenzialSpanne(72, 95, 0.4, false, 0, 0)).toEqual({ von: 72, bis: 72, exakt: true });
  });
  it("Restspanne: auch bei vollem Wissen eine Spanne, der wahre Wert liegt drin, nie in der Mitte festgelegt", () => {
    const mitten = new Set<number>();
    for (const wahr of [1, 5, 33, 50, 77, 95, 99]) {
      for (const anteil of [0, 0.3, 0.7, 0.99]) {
        for (const p of [90, 95, 100]) {
          const sp = potenzialSpanne(wahr, p, anteil, false);
          expect(sp.exakt).toBe(false);
          expect(sp.bis - sp.von + 1).toBe(SCOUT_POTENZIAL_REST);
          expect(sp.von).toBeLessThanOrEqual(wahr);
          expect(sp.bis).toBeGreaterThanOrEqual(wahr);
        }
      }
    }
    for (const anteil of [0, 0.25, 0.5, 0.75, 0.99]) { const sp = potenzialSpanne(60, 100, anteil, false); mitten.add((sp.von + sp.bis) / 2); }
    expect(mitten.size).toBeGreaterThan(1);
    // Nebel aus (Spielstand-Einstellung) bleibt genau.
    expect(potenzialSpanne(72, 100, 0.4, true).exakt).toBe(true);
  });
  it("der wahre Wert liegt immer drin, die Breite folgt dem Wissen", () => {
    for (const wahr of [1, 5, 33, 50, 77, 95, 99]) {
      for (const anteil of [0, 0.3, 0.7, 0.99]) {
        for (const p of [0, 25, 40, 50, 60, 75, 90]) {
          const sp = potenzialSpanne(wahr, p, anteil, false);
          expect(sp.von).toBeLessThanOrEqual(wahr);
          expect(sp.bis).toBeGreaterThanOrEqual(wahr);
          expect(sp.bis - sp.von + 1).toBe(potenzialBreite(p));
          expect(sp.von).toBeGreaterThanOrEqual(1);
          expect(sp.bis).toBeLessThanOrEqual(100);
        }
      }
    }
    expect(potenzialSpanne(72, 0, 0.4, true).exakt).toBe(true);
  });
  it("Nebel: die Mitte verrät den Wert nicht, und die engere Spanne liegt in der weiteren", () => {
    const mitten = new Set<number>();
    for (const anteil of [0, 0.25, 0.5, 0.75, 0.99]) {
      const sp = potenzialSpanne(60, 10, anteil, false);
      mitten.add((sp.von + sp.bis) / 2);
      const eng = potenzialSpanne(60, 60, anteil, false);
      expect(eng.von).toBeGreaterThanOrEqual(sp.von);
      expect(eng.bis).toBeLessThanOrEqual(sp.bis);
    }
    expect(mitten.size).toBeGreaterThan(1);
  });
  it("gleiche Spanne bei jedem Ansehen; eigener Kader behält die Restspanne; Talent nur bei klarem Abstand", () => {
    const gs = spielstand("neu");
    const fremd = gs.players.find((p) => p.id === "p-30")!;
    expect(scoutPotenzialFuer(gs, TEAM, fremd, 25)).toEqual(scoutPotenzialFuer(gs, TEAM, fremd, 25));
    const eigen = scoutPotenzialFuer(gs, TEAM, gs.players.find((p) => p.id === "p-1")!, 0)!;
    // PM-Entscheid 21.12.: auch der eigene Kader sieht nie ganz genau (Restspanne bleibt)
    expect(eigen.exakt).toBe(false);
    // wahres Potenzial 40 liegt unter der Stärke heute (49): gezeigt wird nie weniger als heute
    expect(eigen.von).toBeGreaterThanOrEqual(eigen.heute);
    expect(eigen.bis).toBeGreaterThan(eigen.von);
    const sp = scoutPotenzialFuer(gs, TEAM, fremd, 25)!;
    expect(sp.talent).toBe(sp.von >= sp.heuteBis + 10);
    expect(scoutPotenzialFuer({ ...gs, playerPotential: [] } as GameState, TEAM, fremd, 25)).toBeNull();
  });
  it("Untergrenze (Chris, 18.12.): die Spanne liegt nie unter der Stärke heute, bleibt aber eine Spanne und enthält den wahren Wert", () => {
    for (const wahr of [10, 30, 45, 60, 85]) {
      for (const heuteBis of [0, 20, 44, 59, 70]) {
        for (const wissen of [0, 25, 50, 75]) {
          for (const anteil of [0, 0.5, 0.99]) {
            const sp = potenzialSpanne(wahr, wissen, anteil, false, heuteBis);
            expect(sp.von).toBeGreaterThanOrEqual(heuteBis);
            expect(sp.bis).toBeGreaterThan(sp.von);
            expect(sp.bis).toBeGreaterThanOrEqual(Math.min(wahr, 99));
          }
        }
      }
    }
    expect(potenzialSpanne(72, 95, 0.4, false, 80, 0)).toEqual({ von: 80, bis: 80, exakt: true });
    expect(potenzialSpanne(40, 0, 0.4, true, 49)).toEqual({ von: 49, bis: 49, exakt: true });
    // mit Restspanne: Untergrenze nie unter heute, trotzdem eine Spanne
    const rest = potenzialSpanne(72, 95, 0.4, false, 80);
    expect(rest.exakt).toBe(false);
    expect(rest.von).toBeGreaterThanOrEqual(80);
    expect(rest.bis).toBeGreaterThan(rest.von);
  });
  it("die gezeigte Stärke heute geht als Spanne in die Untergrenze ein", () => {
    const gs = spielstand("neu");
    const fremd = gs.players.find((p) => p.id === "p-30")!;
    const mit = scoutPotenzialFuer(gs, TEAM, fremd, 25, { von: 70, bis: 79 })!;
    expect(mit.heuteVon).toBe(70);
    expect(mit.heuteBis).toBe(79);
    expect(mit.von).toBeGreaterThanOrEqual(79);
  });
});
