import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { entscheideKiReha, type KiRehaEingabe } from "@/lib/ai/ki-schonung-reha-regeln";
import { BAUZEIT_SPIELTAGE, bauPosition, bauzeitFuerStufe, bauzeitPasstInSaison, leseGebaeudeBau, schliesseBauzeitAb } from "@/lib/facilities/facility-bauzeit";
import { getFacilityLevel, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { applyFacilityUpgrade, previewFacilityUpgrade } from "@/lib/facilities/facility-upgrade-service";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { bauzeitWirktFuer, stempleBauzeitRegel } from "@/lib/resolve/bauzeit-regel";

const ENV = ["OLY_BAUZEIT", "NEXT_PUBLIC_OLY_BAUZEIT"] as const;
const gemerkt: Record<string, string | undefined> = {};
const TAGE = Array.from({ length: 20 }, (_, i) => `season-1-matchday-${i + 1}`);

function spielstand(opts?: { cash?: number; gewertet?: number; seasonNr?: number }): GameState {
  const nr = opts?.seasonNr ?? 1;
  const ids = TAGE.map((id) => id.replace("season-1", `season-${nr}`));
  const gewertet = ids.slice(0, opts?.gewertet ?? 0);
  return stempleBauzeitRegel({
    scenarioMeta: { gameMode: "battle" },
    season: { id: `season-${nr}`, name: `Season ${nr}`, year: nr, currentMatchday: (opts?.gewertet ?? 0) + 1, matchdayIds: ids },
    seasonState: {
      seasonId: `season-${nr}`,
      schedule: [],
      standings: {},
      matchdayResults: gewertet.map((matchdayId) => ({ id: `r-${matchdayId}`, seasonId: `season-${nr}`, matchdayId })),
      disciplineResults: [],
    },
    matchdayState: { matchdayId: ids[0], status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [{ teamId: "team-1", shortCode: "T-O", name: "Team One", budget: opts?.cash ?? 200, cash: opts?.cash ?? 200, identityId: "i1", humanControlled: true, rosterLimit: 12 }],
    teamIdentities: [],
    players: [],
    disciplines: [],
    rosters: [],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    logs: [],
  } as unknown as GameState);
}

function save(gs: GameState): PersistedSaveGame {
  return { saveId: "save-1", name: "t", status: "active", createdAt: "x", updatedAt: "x", gameState: gs } as PersistedSaveGame;
}

function baue(gs: GameState, facilityId: "training_center" | "recovery_center" | "fan_shop" | "scouting_office", variant?: string | null): { gs: GameState; ok: boolean; grund: string[] } {
  const quelle = save(gs);
  const vorschau = previewFacilityUpgrade(quelle, "team-1", facilityId, variant);
  let neu = gs;
  const persistence = {
    saveSingleplayerState: vi.fn((saveId: string, state: GameState) => {
      neu = state;
      return { ...quelle, saveId, gameState: state };
    }),
  } as unknown as PersistenceService;
  const r = applyFacilityUpgrade(quelle, "team-1", facilityId, vorschau.confirmToken, variant, persistence);
  return { gs: neu, ok: r.applied, grund: r.blockingReasons };
}

/** Bucht N Spieltage komplett (Ergebniszeilen) und laesst die Fertigstellung laufen. */
function buche(gs: GameState, anzahl: number): GameState {
  let g = gs;
  for (let i = 0; i < anzahl; i++) {
    const schon = (g.seasonState.matchdayResults ?? []).length;
    const id = g.season.matchdayIds[schon];
    g = { ...g, seasonState: { ...g.seasonState, matchdayResults: [...(g.seasonState.matchdayResults ?? []), { id: `r-${id}`, seasonId: g.season.id, matchdayId: id } as never] } };
    g = schliesseBauzeitAb(g, "2026-12-07T00:00:00.000Z");
  }
  return g;
}

describe("Bauzeit: Tabelle", () => {
  it("Stufe 1 bis 5 = 1, 2, 3, 5, 7 gebuchte Spieltage, je hoeher desto laenger", () => {
    expect([1, 2, 3, 4, 5].map(bauzeitFuerStufe)).toEqual([1, 2, 3, 5, 7]);
    expect(BAUZEIT_SPIELTAGE).toEqual({ 1: 1, 2: 2, 3: 3, 4: 5, 5: 7 });
    for (let s = 2; s <= 5; s++) expect(bauzeitFuerStufe(s)).toBeGreaterThan(bauzeitFuerStufe(s - 1));
    expect(bauzeitFuerStufe(0)).toBe(0);
  });
});

describe("Bauzeit: Bau, Wirkung und Fertigstellung", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("Vorschau zeigt Bauzeit und Fertigstellung; gebucht wird bei Baubeginn, die Stufe bleibt die alte", () => {
    const gs = spielstand({ gewertet: 4 });
    const vorschau = previewFacilityUpgrade(save(gs), "team-1", "training_center");
    expect(vorschau.ok).toBe(true);
    expect(vorschau.bauzeit).toMatchObject({ spieltage: 1, fertigAn: { saisonNr: 1, tag: 5 }, fertigAnText: "Spieltag 5" });

    const { gs: danach, ok } = baue(gs, "training_center");
    expect(ok).toBe(true);
    expect(danach.teams[0].cash).toBe(200 - (vorschau.upgradeCost ?? 0));
    expect(getFacilityLevel(getTeamFacilityState(danach, "team-1"), "training_center")).toBe(0);
    expect(danach.seasonState.gebaeudeBauten?.["team-1"]?.training_center).toMatchObject({ vonStufe: 0, zielStufe: 1, bauzeit: 1 });
    expect(danach.seasonState.facilityEvents?.[0]).toMatchObject({ source: "facility_build_started", cost: vorschau.upgradeCost, previousLevel: 0, nextLevel: 0 });
    expect(leseGebaeudeBau(danach, "team-1", "training_center")).toMatchObject({ noch: 1, fortschritt: 0 });
  });

  it("Fertig wird der Bau beim Buchen des Spieltags, an dem die Zeit ablaeuft; Wirkung erst danach", () => {
    let gs = baue(spielstand({ gewertet: 4 }), "training_center").gs;
    // Stufe 1: ein Spieltag. Davor noch keine neue Stufe.
    expect(getFacilityLevel(getTeamFacilityState(gs, "team-1"), "training_center")).toBe(0);
    expect(schliesseBauzeitAb(gs)).toBe(gs);
    gs = buche(gs, 1);
    expect(getFacilityLevel(getTeamFacilityState(gs, "team-1"), "training_center")).toBe(1);
    expect(gs.seasonState.gebaeudeBauten?.["team-1"]?.training_center).toBeUndefined();
    expect(gs.seasonState.facilityEvents?.[0]).toMatchObject({ source: "facility_build_completed", previousLevel: 0, nextLevel: 1, cost: 0 });
    expect(getTeamFacilityState(gs, "team-1").facilities.training_center?.conditionPct).toBe(100);
    // idempotent
    expect(schliesseBauzeitAb(gs)).toBe(gs);
  });

  it("Stufe 2 braucht zwei Spieltage, Stufe 3 drei", () => {
    // Stand: Stufe 1 gebaut (alt), dann Ausbau auf 2.
    let gs = spielstand({ gewertet: 2 });
    gs = {
      ...gs,
      seasonState: { ...gs.seasonState, teamFacilities: { "team-1": { facilities: { training_center: { level: 1, enabled: true, conditionPct: 100 } } } } },
    };
    const mitBau = baue(gs, "training_center");
    expect(mitBau.ok).toBe(true);
    expect(leseGebaeudeBau(mitBau.gs, "team-1", "training_center")).toMatchObject({ zielStufe: 2, bauzeit: 2, noch: 2, fertigAn: { saisonNr: 1, tag: 4 } });
    let g = buche(mitBau.gs, 1);
    expect(getFacilityLevel(getTeamFacilityState(g, "team-1"), "training_center")).toBe(1);
    expect(leseGebaeudeBau(g, "team-1", "training_center")).toMatchObject({ noch: 1, fortschritt: 0.5 });
    g = buche(g, 1);
    expect(getFacilityLevel(getTeamFacilityState(g, "team-1"), "training_center")).toBe(2);
  });

  it("je Gebaeude hoechstens ein Bau, verschiedene Gebaeude duerfen parallel bauen", () => {
    const erst = baue(spielstand({ gewertet: 1 }), "training_center");
    expect(erst.ok).toBe(true);
    const nochmal = previewFacilityUpgrade(save(erst.gs), "team-1", "training_center");
    expect(nochmal.ok).toBe(false);
    expect(nochmal.blockingReasons).toContain("facility_bau_laeuft");
    const rueck = previewFacilityUpgrade(save(erst.gs), "team-1", "training_center", null, "downgrade");
    expect(rueck.blockingReasons).toContain("facility_bau_laeuft");
    const parallel = baue(erst.gs, "recovery_center");
    expect(parallel.ok).toBe(true);
    expect(Object.keys(parallel.gs.seasonState.gebaeudeBauten?.["team-1"] ?? {}).sort()).toEqual(["recovery_center", "training_center"]);
  });

  it("der Bau laeuft ueber den Saisonwechsel weiter und zaehlt gebuchte Spieltage", () => {
    // Saison 1, 19 Spieltage gebucht, Ausbau auf Stufe 3 (3 Spieltage): fertig am Spieltag 2 der naechsten Saison.
    let gs = spielstand({ gewertet: 19 });
    gs = { ...gs, seasonState: { ...gs.seasonState, teamFacilities: { "team-1": { facilities: { fan_shop: { level: 2, enabled: true, conditionPct: 100 } } } } } };
    const mitBau = baue(gs, "fan_shop");
    expect(mitBau.ok).toBe(true);
    const bau = leseGebaeudeBau(mitBau.gs, "team-1", "fan_shop")!;
    expect(bau).toMatchObject({ bauzeit: 3, noch: 3, fertigAn: { saisonNr: 2, tag: 2 } });
    // Saisonwechsel: neue Saison, nichts gewertet, Bauten und Bestand bleiben (`seasonState` wird weitergereicht).
    const naechste = spielstand({ seasonNr: 2, gewertet: 0 });
    const g2: GameState = { ...naechste, seasonState: { ...naechste.seasonState, teamFacilities: mitBau.gs.seasonState.teamFacilities, gebaeudeBauten: mitBau.gs.seasonState.gebaeudeBauten } };
    expect(bauPosition(g2)).toBe(40);
    expect(leseGebaeudeBau(g2, "team-1", "fan_shop")).toMatchObject({ noch: 2, fertigAn: { saisonNr: 2, tag: 2 } });
    let g = buche(g2, 1);
    expect(getFacilityLevel(getTeamFacilityState(g, "team-1"), "fan_shop")).toBe(2);
    g = buche(g, 1);
    expect(getFacilityLevel(getTeamFacilityState(g, "team-1"), "fan_shop")).toBe(3);
  });

  it("ein Teil-Spieltag (Ergebnis ohne D2) zaehlt nicht, ein doppelt gebuchter Spieltag nicht doppelt", () => {
    const gs = baue(spielstand({ gewertet: 4 }), "training_center").gs;
    const ohneSchedule = schliesseBauzeitAb(gs);
    expect(ohneSchedule).toBe(gs);
    const einmal = buche(gs, 1);
    expect(getFacilityLevel(getTeamFacilityState(einmal, "team-1"), "training_center")).toBe(1);
    expect(schliesseBauzeitAb(einmal)).toBe(einmal);
  });
});

describe("Bauzeit: Stempel und Rueckweg", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("Stempel alt (laufender Spielstand vor der Regel): Ausbau sofort fertig wie bisher", () => {
    process.env.OLY_BAUZEIT = "alt";
    const gs = spielstand({ gewertet: 3 });
    expect(bauzeitWirktFuer(gs)).toBe(false);
    const vorschau = previewFacilityUpgrade(save(gs), "team-1", "training_center");
    expect(vorschau.bauzeit).toBeNull();
    const { gs: danach } = baue(gs, "training_center");
    expect(getFacilityLevel(getTeamFacilityState(danach, "team-1"), "training_center")).toBe(1);
    expect(danach.seasonState.gebaeudeBauten).toBeUndefined();
    expect(danach.seasonState.facilityEvents?.[0]).toMatchObject({ source: "manual_facility_upgrade" });
  });

  it("Rueckweg OLY_BAUZEIT=alt: ein laufender Bau wird beim naechsten Buchen fertig", () => {
    const mitBau = baue(spielstand({ gewertet: 0 }), "scouting_office").gs;
    // Stufe 1 braucht einen Spieltag; wir stellen den Rueckweg VOR dem Spieltag ein (Stempel schreibt den Wechsel ab dem naechsten Spieltag).
    process.env.OLY_BAUZEIT = "alt";
    const g = stempleBauzeitRegel(mitBau);
    const gebucht: GameState = { ...g, seasonState: { ...g.seasonState, matchdayResults: [{ id: "x", seasonId: "season-1", matchdayId: g.season.matchdayIds[0] } as never] } };
    const fertig = schliesseBauzeitAb(gebucht);
    expect(getFacilityLevel(getTeamFacilityState(fertig, "team-1"), "scouting_office")).toBe(1);
  });

  it("Notbremse aus-sofort: keine neue Bauzeit, laufende Bauten sind beim naechsten Buchen fertig", () => {
    const gs = spielstand({ gewertet: 0 });
    const mitBau = baue({ ...gs, seasonState: { ...gs.seasonState, teamFacilities: { "team-1": { facilities: { fan_shop: { level: 2, enabled: true, conditionPct: 100 } } } } } }, "fan_shop").gs;
    expect(leseGebaeudeBau(mitBau, "team-1", "fan_shop")).not.toBeNull();
    process.env.OLY_BAUZEIT = "aus-sofort";
    expect(bauzeitWirktFuer(mitBau)).toBe(false);
    expect(previewFacilityUpgrade(save(spielstand()), "team-1", "recovery_center").bauzeit).toBeNull();
    const fertig = schliesseBauzeitAb(mitBau);
    expect(getFacilityLevel(getTeamFacilityState(fertig, "team-1"), "fan_shop")).toBe(3);
    expect(fertig.seasonState.gebaeudeBauten).toEqual({});
  });
});

describe("Bauzeit: KI plant die Zeit ein", () => {
  const BASIS: KiRehaEingabe = {
    kaderGroesse: 6,
    spitzenbedarf: 8,
    fatigueAvg: 0,
    verletzungenDieseSaison: 0,
    verletzungenVorsaison: 0,
    aktuelleStufe: 0,
    finanzwert: 5,
    freiesGeldNachRuecklage: 50,
    naechsteStufeKosten: 8,
  };

  it("baut ohne Bauzeit-Angaben wie bisher", () => {
    expect(entscheideKiReha(BASIS).bauen).toBe(true);
  });

  it("baut nicht doppelt, solange ein Bau laeuft", () => {
    const e = entscheideKiReha({ ...BASIS, bauLaeuft: true });
    expect(e.bauen).toBe(false);
    expect(e.grund).toContain("bau_laeuft");
  });

  it("baut nicht, wenn der Bau erst nach dem Saisonende fertig wuerde", () => {
    const e = entscheideKiReha({ ...BASIS, bauzeitPasstInSaison: false });
    expect(e.bauen).toBe(false);
    expect(e.grund).toContain("bauzeit_zu_lang_fuer_saison");
    expect(entscheideKiReha({ ...BASIS, bauzeitPasstInSaison: true }).bauen).toBe(true);
  });

  it("bauzeitPasstInSaison: Preseason immer, Saisonmitte nur wenn vor dem letzten Spieltag fertig", () => {
    expect(bauzeitPasstInSaison(spielstand({ gewertet: 0 }), 7)).toBe(true);
    expect(bauzeitPasstInSaison(spielstand({ gewertet: 10 }), 7)).toBe(true);
    expect(bauzeitPasstInSaison(spielstand({ gewertet: 14 }), 7)).toBe(false);
    expect(bauzeitPasstInSaison(spielstand({ gewertet: 14 }), 5)).toBe(true);
    expect(bauzeitPasstInSaison(spielstand({ gewertet: 20 }), 7)).toBe(true);
  });
});
