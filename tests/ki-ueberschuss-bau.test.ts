/**
 * KI BAUT AUS DEM UEBERSCHUSS (21.12., Stempel `gebaeudeUeberschuss`): die Wahl der Stufe (`waehleUeberschussBau`).
 * Rest des Jahresbudgets (50 % des Ueberschusses), Drittel-Ausgleich der drei Arten, Einnahmegebaeude nur bis Stufe 3, nur mit Stempel.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const plan = vi.hoisted(() => ({ rows: [] as Array<Record<string, unknown>> }));
const geld = vi.hoisted(() => ({ kasse: 400, frei: 300, einnahmen: 100 }));
const kosten = vi.hoisted(() => ({ jeGebaeude: {} as Record<string, number>, nextLevel: 2 }));
const bauzeit = vi.hoisted(() => ({ passt: true, imBau: null as unknown }));
const arena = vi.hoisted(() => ({
  aktiv: true,
  erlaubt: true,
  schnitt: { n: 3, auslastung: { steh: 0.5, sitz: 0.95, loge: 0.5 } } as { n: number; auslastung: Record<string, number> } | null,
  schrittKosten: 6,
}));

vi.mock("@/lib/ai/ai-team-management-preview-service", () => ({ buildAiTeamManagementPreview: () => ({ buildingPlan: plan.rows }) }));
vi.mock("@/lib/arena/arena-ki-bewertung", () => ({ KI_MAX_SCHRITTE_JE_BEREICH_UND_SAISON: 6, freiesGeldNachRuecklage: () => geld.frei }));
vi.mock("@/lib/finance/gehalt-nach-einnahmen", () => ({ planbareEinnahmenFuer: () => geld.einnahmen }));
vi.mock("@/lib/finance/vorstand-baufreigabe-kassensturz", () => ({ kassensturzNachSpieltag: () => 5 }));
vi.mock("@/lib/facilities/specialist-wing-variant-choice", () => ({ chooseSpecialistWingVariantForTeam: () => "power_gym" }));
vi.mock("@/lib/facilities/facility-bauzeit", () => ({
  bauzeitAktiv: () => true,
  bauzeitFuerStufe: (s: number) => s,
  bauzeitPasstInSaison: () => bauzeit.passt,
  leseGebaeudeBau: () => bauzeit.imBau,
}));
vi.mock("@/lib/facilities/facility-upgrade-service", () => ({
  applyFacilityUpgrade: vi.fn(),
  previewFacilityUpgrade: (_save: unknown, _team: string, facilityId: string) => {
    const k = kosten.jeGebaeude[facilityId];
    return k == null
      ? { ok: false, confirmToken: null, upgradeCost: null, nextLevel: null }
      : { ok: true, confirmToken: `token-${facilityId}`, upgradeCost: k, nextLevel: kosten.nextLevel };
  },
}));
vi.mock("@/lib/arena/arena-regel", () => ({ arenaAktiv: () => arena.aktiv }));
vi.mock("@/lib/arena/arena-ausbau", () => ({ ausbauErlaubt: () => arena.erlaubt, bauArenaAus: vi.fn(), ausbauKosten: () => arena.schrittKosten }));
vi.mock("@/lib/arena/arena-modell", () => ({ maxSchritte: () => 15, schritteGebaut: () => 3 }));
vi.mock("@/lib/arena/arena-stand", () => ({
  holeArenaStand: () => ({ plaetze: { steh: 3000, sitz: 4000, loge: 0 }, ausbauSaison: { steh: 0, sitz: 0, loge: 0 } }),
  letzteDreiSchnitt: () => arena.schnitt,
}));
vi.mock("@/lib/persistence/persistence-service", () => ({ createPersistenceService: () => ({}) }));
vi.mock("@/lib/persistence/capture-batch-persistence", () => ({ createCaptureBatchPersistence: vi.fn() }));

import { ueberschussFuerTeam, ueberschussVerbaut, waehleUeberschussBau } from "@/lib/ai/ai-ueberschuss-bau-service";

const zeile = (buildingType: string, score: number, currentLevel = 1, action = "upgrade_existing") => ({ buildingType, score, currentLevel, action, cost: 0 });

function speicher(opts: { stempel?: boolean; arten?: boolean; zentraleStufe?: number; fanshopStufe?: number; events?: Array<Record<string, unknown>> } = {}) {
  const { stempel = true, arten = false, zentraleStufe = 0, fanshopStufe = 0, events = [] } = opts;
  return {
    saveId: "s1",
    status: "active",
    gameState: {
      season: { id: "season-2", matchdayIds: ["season-2-md-1"] },
      teams: [{ teamId: "K-1", cash: geld.kasse }],
      seasonState: {
        seasonId: "season-2",
        matchdayResults: [],
        gebaeudeUeberschuss: stempel ? { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } : undefined,
        // GEBAEUDE_ARTEN (21.12.): mit Stempel `gebaeudeArten` ist die Marketing-Zentrale die Art „Marketing und Sponsoren“.
        gebaeudeArten: arten ? { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } : undefined,
        teamFacilities: { "K-1": { facilities: { fan_shop: { level: fanshopStufe }, marketing_center: { level: zentraleStufe } } } },
        facilityEvents: events.map((e, i) => ({ eventId: `e${i}`, seasonId: "season-2", teamId: "K-1", cost: 0, ...e })),
      },
    },
  } as never;
}

beforeEach(() => {
  plan.rows = [zeile("training_center", 60), zeile("scouting_office", 50), zeile("analytics_room", 20), zeile("fan_shop", 90), zeile("arena_upgrade", 80)];
  // Kasse 400, Ruecklage 100 (Kasse - frei), Einnahmen 100: Ueberschuss = 400 - 250 - 5 = 145, Jahresbudget 72,5.
  geld.kasse = 400;
  geld.frei = 300;
  geld.einnahmen = 100;
  kosten.jeGebaeude = { fan_shop: 19, training_center: 25, scouting_office: 20, analytics_room: 10 };
  kosten.nextLevel = 2;
  bauzeit.passt = true;
  bauzeit.imBau = null;
  arena.aktiv = true;
  arena.erlaubt = true;
  arena.schnitt = { n: 3, auslastung: { steh: 0.5, sitz: 0.95, loge: 0.5 } };
  arena.schrittKosten = 6;
});

describe("ueberschussFuerTeam", () => {
  it("Kasse - 2,5 x Ruecklage - 5 % der Einnahmen", () => {
    expect(ueberschussFuerTeam(speicher().gameState, "K-1")).toBeCloseTo(145, 6);
    geld.kasse = 200;
    geld.frei = 100;
    expect(ueberschussFuerTeam(speicher().gameState, "K-1")).toBe(0);
  });
});

describe("waehleUeberschussBau", () => {
  it("ohne Stempel (alt) wird nichts gebaut", () => {
    expect(waehleUeberschussBau(speicher({ stempel: false }), "K-1")).toBeNull();
  });

  it("ohne Ueberschuss wird nichts gebaut", () => {
    geld.kasse = 200;
    geld.frei = 100;
    expect(waehleUeberschussBau(speicher(), "K-1")).toBeNull();
  });

  it("die erste Art ist der Fanshop (Gleichstand), mit Marke und Token", () => {
    const w = waehleUeberschussBau(speicher(), "K-1");
    expect(w).toMatchObject({ art: "fanshop", kind: "facility", facilityId: "fan_shop", kosten: 19, confirmToken: "token-fan_shop" });
  });

  it("Einnahmegebaeude zaehlen nur bis Stufe 3: ein Fanshop auf Stufe 3 wird nicht mehr ausgebaut, das Geld geht nach Marketing", () => {
    const w = waehleUeberschussBau(speicher({ fanshopStufe: 3 }), "K-1");
    expect(w).toMatchObject({ art: "marketing", facilityId: "training_center" });
  });

  it("Drittel-Ausgleich: war der Fanshop schon dran, kommt Marketing, danach das Stadion", () => {
    const nachFanshop = speicher({ events: [{ ausUeberschuss: "fanshop", cost: 5 }] });
    expect(waehleUeberschussBau(nachFanshop, "K-1")).toMatchObject({ art: "marketing", facilityId: "training_center" });
    const nachBeiden = speicher({
      events: [
        { ausUeberschuss: "fanshop", cost: 5 },
        { ausUeberschuss: "marketing", cost: 5 },
      ],
    });
    expect(waehleUeberschussBau(nachBeiden, "K-1")).toMatchObject({ art: "stadion", kind: "arena", bereich: "sitz", kosten: 6 });
  });

  it("Marketing nimmt das Gebaeude mit dem besten Bedarf, aber keinen Fanshop und keine alte Arena", () => {
    const w = waehleUeberschussBau(speicher({ events: [{ ausUeberschuss: "fanshop", cost: 5 }] }), "K-1");
    expect(w).toMatchObject({ facilityId: "training_center" });
    plan.rows = [zeile("fan_shop", 95), zeile("arena_upgrade", 90), zeile("analytics_room", 44)];
    expect(waehleUeberschussBau(speicher({ events: [{ ausUeberschuss: "fanshop", cost: 5 }] }), "K-1")?.art).not.toBe("marketing");
  });

  it("was nicht in den Rest des Jahresbudgets passt, wird uebersprungen (naechste Art); Rest = 50 % des Ueberschusses vor den Bauten minus Verbautes", () => {
    // 100 schon verbaut (Ueberschuss heute 145): Rest = 0,5 x 245 - 100 = 22,5. Fanshop (19) passt, Training (25) nicht.
    const w = waehleUeberschussBau(speicher({ events: [{ ausUeberschuss: "stadion", cost: 100 }] }), "K-1");
    expect(w).toMatchObject({ art: "fanshop", kosten: 19 });
    kosten.jeGebaeude.fan_shop = 23;
    const v = waehleUeberschussBau(speicher({ events: [{ ausUeberschuss: "stadion", cost: 100 }] }), "K-1");
    // Training (25) passt nicht mehr, das Scouting-Buero (20) schon.
    expect(v).toMatchObject({ art: "marketing", facilityId: "scouting_office" });
  });

  it("Stadion nur bei voller Auslastung (ab 80 %), sonst nichts", () => {
    arena.schnitt = { n: 3, auslastung: { steh: 0.6, sitz: 0.7, loge: 0 } };
    const nurStadion = speicher({
      fanshopStufe: 3,
      events: [
        { ausUeberschuss: "fanshop", cost: 5 },
        { ausUeberschuss: "marketing", cost: 5 },
      ],
    });
    kosten.jeGebaeude = {};
    expect(waehleUeberschussBau(nurStadion, "K-1")).toBeNull();
    arena.schnitt = { n: 3, auslastung: { steh: 0.9, sitz: 0.85, loge: 0 } };
    expect(waehleUeberschussBau(nurStadion, "K-1")).toMatchObject({ art: "stadion", bereich: "steh" });
  });

  it("ein Gebaeude im Bau und eine Bauzeit ueber das Saisonende hinaus werden uebersprungen", () => {
    bauzeit.imBau = { zielStufe: 2 };
    expect(waehleUeberschussBau(speicher(), "K-1")?.kind).not.toBe("facility");
    bauzeit.imBau = null;
    bauzeit.passt = false;
    expect(waehleUeberschussBau(speicher(), "K-1")?.kind).not.toBe("facility");
  });
});

describe("Marketing-Zentrale als Art Marketing (Stempel gebaeudeArten)", () => {
  const nachFanshop = [{ ausUeberschuss: "fanshop" as const, cost: 5 }];

  it("im neuen Regelstand baut die KI fuer Marketing die Zentrale, nicht das Bedarfs-Gebaeude", () => {
    kosten.jeGebaeude.marketing_center = 8;
    const w = waehleUeberschussBau(speicher({ arten: true, events: nachFanshop }), "K-1");
    expect(w).toMatchObject({ art: "marketing", kind: "facility", facilityId: "marketing_center", kosten: 8, confirmToken: "token-marketing_center" });
  });

  it("ohne Stempel gebaeudeArten bleibt es beim Bedarfs-Gebaeude", () => {
    kosten.jeGebaeude.marketing_center = 8;
    expect(waehleUeberschussBau(speicher({ events: nachFanshop }), "K-1")).toMatchObject({ art: "marketing", facilityId: "training_center" });
  });

  it("ist die Zentrale auf Stufe 5, geht das Marketing-Geld wieder an das beste Bedarfs-Gebaeude", () => {
    kosten.jeGebaeude.marketing_center = 8;
    const w = waehleUeberschussBau(speicher({ arten: true, zentraleStufe: 5, events: nachFanshop }), "K-1");
    expect(w).toMatchObject({ art: "marketing", facilityId: "training_center" });
  });

  it("die Zentrale zaehlt nie als Bedarfs-Gebaeude aus dem Plan (eigener Weg)", () => {
    kosten.jeGebaeude = { marketing_center: 8 };
    plan.rows = [zeile("marketing_center", 99)];
    // Marketing findet nichts (Zentrale fertig, Plan nur die Zentrale), das Geld geht ans Stadion.
    expect(waehleUeberschussBau(speicher({ arten: true, zentraleStufe: 5, events: nachFanshop }), "K-1")).toMatchObject({ art: "stadion" });
  });

  it("passt die naechste Stufe nicht in den Rest, probiert die Regel die naechste Art", () => {
    kosten.jeGebaeude.marketing_center = 90;
    const w = waehleUeberschussBau(speicher({ arten: true, events: nachFanshop }), "K-1");
    expect(w?.art === "marketing" && w.kind === "facility" ? w.facilityId : null).not.toBe("marketing_center");
  });
});

describe("ueberschussVerbaut", () => {
  it("zaehlt nur Ereignisse dieser Saison mit Marke, gesamt und je Art", () => {
    const sp = speicher({
      events: [
        { ausUeberschuss: "fanshop", cost: 5 },
        { ausUeberschuss: "stadion", cost: 7 },
        { cost: 99 },
        { ausUeberschuss: "marketing", cost: 4, seasonId: "season-1" },
      ],
    });
    expect(ueberschussVerbaut(sp.gameState, "K-1")).toEqual({ gesamt: 12, jeArt: { fanshop: 5, stadion: 7 } });
  });
});
