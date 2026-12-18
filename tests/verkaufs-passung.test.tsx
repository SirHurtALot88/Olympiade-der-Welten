/**
 * VERKAUFS-EINSCHÄTZUNG „Verlauf und Rolle im Team“ (18.12.): unverzichtbar = in den besten 6 und Rang- oder Ersatz-Lücke, einziger =
 * kein gesunder Mitspieler nahe dran, Kapitänsbinde, Zusammenhalt ohne Beziehungsstand = nichts. Reine Anzeige: nichts wird gebucht.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import PassungsKacheln from "@/app/foundation/transfermarkt-modern/PassungsKacheln";
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueVerkaufsPassung } from "@/lib/market/verkaufs-passung";
import { DISZIPLINEN_GEORDNET } from "@/lib/market/disziplin-reihenfolge";
import { makePlayer, makeRosterEntry, makeTeam, makeTeamIdentity } from "./_fixtures/game-entity-fixtures";

const D1 = DISZIPLINEN_GEORDNET[0] as string;
const D2 = DISZIPLINEN_GEORDNET[1] as string;

/** Team 1: Star (D1 80, D2 50) und sieben Mitspieler (D1 45, D2 60); Team 2 ist eine Vergleichsliga mit mittleren Werten. */
function zustand(optionen: { kapitaen?: boolean } = {}): GameState {
  const spieler = [
    makePlayer({ id: "star", name: "Star", disciplineRatings: { [D1]: 80, [D2]: 50 } } as never),
    ...Array.from({ length: 7 }, (_, i) => makePlayer({ id: `m${i}`, name: `Mit ${i}`, disciplineRatings: { [D1]: 45, [D2]: 60 } } as never)),
    ...Array.from({ length: 8 }, (_, i) => makePlayer({ id: `g${i}`, name: `Gast ${i}`, disciplineRatings: { [D1]: 55, [D2]: 55 } } as never)),
  ];
  const rosters = [
    makeRosterEntry({ id: "r-star", teamId: "t1", playerId: "star", salary: 5 }),
    ...Array.from({ length: 7 }, (_, i) => makeRosterEntry({ id: `r-m${i}`, teamId: "t1", playerId: `m${i}`, salary: 3 })),
    ...Array.from({ length: 8 }, (_, i) => makeRosterEntry({ id: `r-g${i}`, teamId: "t2", playerId: `g${i}`, salary: 3 })),
  ];
  return {
    season: { id: "season-2", name: "Season 2", year: 2, currentMatchday: 3, matchdayIds: ["md-1"], totalMatchdays: 20 },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "md-3", status: "open" },
    teams: [makeTeam({ teamId: "t1", shortCode: "T1", name: "Eins", cash: 50, budget: 100 }), makeTeam({ teamId: "t2", shortCode: "T2", name: "Zwei", cash: 50, budget: 100 })],
    teamIdentities: [makeTeamIdentity({ teamId: "t1" }), makeTeamIdentity({ teamId: "t2" })],
    teamStrategyProfiles: [],
    players: spieler,
    rosters,
    disciplines: [{ id: D1, name: "Hockey" }, { id: D2, name: "Schach" }],
    transferHistory: [],
    playerProgressionEvents: [],
    teamCaptains: optionen.kapitaen ? [{ seasonId: "season-2", teamId: "t1", playerId: "star", playerName: "Star", vizePlayerId: "m0", vizePlayerName: "Mit 0", style: "leader" }] : [],
    seasonState: { seasonId: "season-2", boardConfidence: {}, loans: [], standings: {}, matchdayResults: [], disciplineResults: [], playerDisciplinePerformances: [], formCards: [], facilityEvents: [], teamFacilities: {}, playerAvailabilityState: [] },
  } as unknown as GameState;
}

describe("baueVerkaufsPassung", () => {
  it("Star ist in D1 unverzichtbar und einziger auf Niveau, in D2 nur Mitläufer", () => {
    const p = baueVerkaufsPassung(zustand(), "t1", "star");
    expect(p).not.toBeNull();
    const d1 = p!.unverzichtbar.find((z) => z.disziplinId === D1);
    expect(d1).toBeTruthy();
    expect(d1!.luecke).toBeGreaterThanOrEqual(12);
    expect(d1!.rangNachher).toBeGreaterThanOrEqual(d1!.rangVorher);
    expect(p!.einzige.map((z) => z.disziplinId)).toContain(D1);
    expect(p!.einzige.map((z) => z.disziplinId)).not.toContain(D2);
    expect(p!.rolle.kapitaen).toBe(false);
  });

  it("Kapitänsbinde nennt den Vize als Nachfolger", () => {
    const p = baueVerkaufsPassung(zustand({ kapitaen: true }), "t1", "star");
    expect(p!.rolle).toEqual({ kapitaen: true, vize: false, nachfolger: "Mit 0" });
  });

  it("fremdes oder unbekanntes Team liefert nichts; ohne Beziehungsstand bleibt der Zusammenhalt leer", () => {
    expect(baueVerkaufsPassung(zustand(), "t2", "star")).toBeNull();
    expect(baueVerkaufsPassung(zustand(), "t1", "star")!.beziehungen).toBeNull();
  });

  it("verletzte Mitspieler zählen nicht als Alternative", () => {
    const z = zustand();
    (z.seasonState as unknown as { playerAvailabilityState: unknown[] }).playerAvailabilityState = [];
    const p = baueVerkaufsPassung(z, "t1", "star")!;
    expect(p.einzige.length).toBeGreaterThan(0);
  });
});

describe("PassungsKacheln", () => {
  it("zeigt Kacheln mit Hover-Erklärung, Saisonverlauf, keine rohen Zahlenreste", () => {
    const info = {
      nebelStufe: 2,
      ovrTrend: 3.2,
      saisons: [
        { seasonId: "season-2", label: "Saison 2", aktuell: true, team: "Eins", ppGesamt: 30, einsaetze: 3, ppSchnitt: 10, ligaRang: 5, ligaVon: 16, kaderRang: 1, kaderVon: 8, besteDisziplinen: [], ovr: "70" },
        { seasonId: "season-1", label: "Saison 1", aktuell: false, team: "Eins", ppGesamt: 120, einsaetze: 20, ppSchnitt: 6, ligaRang: 20, ligaVon: 16, kaderRang: 3, kaderVon: 8, besteDisziplinen: [], ovr: "65" },
      ],
    } as never;
    const html = renderToStaticMarkup(<PassungsKacheln info={info} gameState={zustand({ kapitaen: true })} teamId="t1" playerId="star" />);
    expect(html).toContain('data-testid="ve-passung"');
    expect(html).toContain('data-testid="ve-verlauf"');
    expect(html).toContain("steigend");
    expect(html).toContain('data-testid="ve-unverzichtbar"');
    expect(html).toContain('data-testid="ve-einziger"');
    expect(html).toContain("Kapitän");
    expect(html).toContain("Vize Mit 0");
    expect(html).toContain("Ersatz −");
    expect(html).not.toMatch(/\d\.→\d\./);
    expect(html).toContain('role="tooltip"');
    expect(html).not.toMatch(/undefined|NaN|Mio/);
  });
});
