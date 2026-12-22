/**
 * KURZBELEG „KI baut alle Gebaeude nach Bedarf“ (Chris 21.12.: „die sollen alle benutzen und nicht nur 3“): vier Team-Profile, je fuenf Saisons mit drei Kassenstuerzen (Spieltag 5, 10, 15)
 * und gleichem Ueberschuss (Kasse 400, Ruecklage 100, Einnahmen 100: Ueberschuss 145, Jahresbudget 72,5 C, wie im Einzeltest). Die echte Wahl `waehleUeberschussBau` laeuft gegen die echten
 * Katalog-Kosten, die Plan-Werte je Profil sind fest (so wie der KI-Plan sie aus Verletzungen, Kadergroesse, Jugend und Zieldruck liefert), Stufen und Ereignisse wachsen von Saison zu Saison.
 * Kein Saisonlauf im Spiel; geprueft wird, WELCHE Gebaeude die Teams nach fuenf Saisons haben.
 */
import { describe, expect, it, vi } from "vitest";

const plan = vi.hoisted(() => ({ rows: [] as Array<Record<string, unknown>> }));
const geld = vi.hoisted(() => ({ kasse: 400, frei: 300, einnahmen: 100 }));
const welt = vi.hoisted(() => ({ stufen: {} as Record<string, number> }));

vi.mock("@/lib/ai/ai-team-management-preview-service", () => ({ buildAiTeamManagementPreview: () => ({ buildingPlan: plan.rows }) }));
vi.mock("@/lib/arena/arena-ki-bewertung", () => ({ KI_MAX_SCHRITTE_JE_BEREICH_UND_SAISON: 6, freiesGeldNachRuecklage: () => geld.frei }));
vi.mock("@/lib/finance/gehalt-nach-einnahmen", () => ({ planbareEinnahmenFuer: () => geld.einnahmen }));
vi.mock("@/lib/finance/vorstand-baufreigabe-kassensturz", () => ({ kassensturzNachSpieltag: () => 5 }));
vi.mock("@/lib/facilities/specialist-wing-variant-choice", () => ({ chooseSpecialistWingVariantForTeam: () => "power_gym" }));
vi.mock("@/lib/facilities/facility-bauzeit", () => ({ bauzeitAktiv: () => false, bauzeitFuerStufe: (s: number) => s, bauzeitPasstInSaison: () => true, leseGebaeudeBau: () => null }));
vi.mock("@/lib/facilities/facility-upgrade-service", async () => {
  const katalog = await import("@/lib/facilities/facility-catalog");
  return {
    applyFacilityUpgrade: vi.fn(),
    previewFacilityUpgrade: (_save: unknown, _team: string, facilityId: string) => {
      const naechste = (welt.stufen[facilityId] ?? 0) + 1;
      const def = katalog.getFacilityLevelDefinition(facilityId as never, naechste);
      return def ? { ok: true, confirmToken: `t-${facilityId}`, upgradeCost: def.upgradeCost, nextLevel: naechste } : { ok: false, confirmToken: null, upgradeCost: null, nextLevel: null };
    },
  };
});
// Arena: voll ausgelastet, ein Schritt kostet 6 C, je Saison höchstens 6 Schritte (wie in der KI-Regel der Arena).
const arena = vi.hoisted(() => ({ schritteDieSaison: 0, schritteGesamt: 0 }));
vi.mock("@/lib/arena/arena-regel", () => ({ arenaAktiv: () => true }));
vi.mock("@/lib/arena/arena-ausbau", () => ({ ausbauErlaubt: () => true, bauArenaAus: vi.fn(), ausbauKosten: () => 6 }));
vi.mock("@/lib/arena/arena-modell", () => ({ maxSchritte: () => 15, schritteGebaut: () => arena.schritteGesamt }));
vi.mock("@/lib/arena/arena-stand", () => ({
  holeArenaStand: () => ({ plaetze: { steh: 3000, sitz: 4000, loge: 0 }, ausbauSaison: { steh: arena.schritteDieSaison, sitz: arena.schritteDieSaison, loge: 0 } }),
  letzteDreiSchnitt: () => ({ n: 3, auslastung: { steh: 0.9, sitz: 0.9, loge: 0 } }),
}));
vi.mock("@/lib/persistence/persistence-service", () => ({ createPersistenceService: () => ({}) }));
vi.mock("@/lib/persistence/capture-batch-persistence", () => ({ createCaptureBatchPersistence: vi.fn() }));

import { waehleUeberschussBau } from "@/lib/ai/ai-ueberschuss-bau-service";
import { GEBAEUDE_UEBERSCHUSS } from "@/lib/resolve/gebaeude-ueberschuss";

type Zeile = { buildingType: string; score: number };
const BEDARFS_GEBAEUDE = ["recovery_center", "training_center", "academy", "scouting_office", "analytics_room", "specialist_wing"] as const;

/** Plan-Werte je Profil (Zahlen im Bereich, den der KI-Plan fuer diese Lagen liefert; Ertrags-Gebaeude stehen im Plan hoch, zaehlen hier aber ueber ihre eigenen Arten). */
const PROFILE: Record<string, Zeile[]> = {
  "viele Verletzte": [
    ["recovery_center", 70], ["training_center", 30], ["academy", 20], ["scouting_office", 25], ["analytics_room", 15], ["specialist_wing", 20], ["fan_shop", 90], ["arena_upgrade", 80],
  ].map(([buildingType, score]) => ({ buildingType: buildingType as string, score: score as number })),
  "junger Kader, Entwickler": [
    ["recovery_center", 15], ["training_center", 75], ["academy", 60], ["scouting_office", 30], ["analytics_room", 20], ["specialist_wing", 48], ["fan_shop", 90], ["arena_upgrade", 80],
  ].map(([buildingType, score]) => ({ buildingType: buildingType as string, score: score as number })),
  "viele Transfers, Zieldruck": [
    ["recovery_center", 20], ["training_center", 42], ["academy", 25], ["scouting_office", 65], ["analytics_room", 50], ["specialist_wing", 30], ["fan_shop", 90], ["arena_upgrade", 80],
  ].map(([buildingType, score]) => ({ buildingType: buildingType as string, score: score as number })),
  "ohne besonderen Bedarf": [
    ["recovery_center", 12], ["training_center", 28], ["academy", 20], ["scouting_office", 18], ["analytics_room", 10], ["specialist_wing", 14], ["fan_shop", 90], ["arena_upgrade", 80],
  ].map(([buildingType, score]) => ({ buildingType: buildingType as string, score: score as number })),
};

type Lauf = { stufen: Record<string, number>; ausgaben: Record<string, number>; bauten: number };

function fuenfSaisonen(profil: Zeile[]): Lauf {
  welt.stufen = {};
  arena.schritteGesamt = 0;
  const events: Array<Record<string, unknown>> = [];
  const ausgaben: Record<string, number> = { bedarf: 0, marketing: 0, stadion: 0, fanshop: 0 };
  let bauten = 0;
  for (let saison = 1; saison <= 5; saison += 1) {
    arena.schritteDieSaison = 0;
    for (let sturz = 1; sturz <= 3; sturz += 1) {
      for (let i = 0; i < GEBAEUDE_UEBERSCHUSS.maxBautenJeKassensturz; i += 1) {
        // Kasse zu Saisonbeginn immer wieder auf 400 (Ruecklage 100): der Ueberschuss ist je Saison gleich, was gebaut wurde, mindert ihn.
        const verbaut = events.filter((e) => e.seasonId === `season-${saison}`).reduce((s, e) => s + (e.cost as number), 0);
        geld.kasse = 400 - verbaut;
        geld.frei = geld.kasse - 100;
        plan.rows = profil.map((z) => ({ buildingType: z.buildingType, score: z.score, currentLevel: welt.stufen[z.buildingType] ?? 0, action: "skip", cost: 0 }));
        const save = {
          saveId: "s1",
          gameState: {
            season: { id: `season-${saison}`, matchdayIds: [] },
            teams: [{ teamId: "K-1", cash: geld.kasse }],
            seasonState: {
              seasonId: `season-${saison}`,
              matchdayResults: [],
              gebaeudeUeberschuss: { seasonId: `season-${saison}`, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
              gebaeudeArten: { seasonId: `season-${saison}`, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
              teamFacilities: { "K-1": { facilities: Object.fromEntries(Object.entries(welt.stufen).map(([k, v]) => [k, { level: v }])) } },
              facilityEvents: events,
            },
          },
        } as never;
        const w = waehleUeberschussBau(save, "K-1");
        if (!w) break;
        bauten += 1;
        ausgaben[w.art] += w.kosten;
        events.push({ eventId: `e${events.length}`, seasonId: `season-${saison}`, teamId: "K-1", cost: w.kosten, ausUeberschuss: w.art });
        if (w.kind === "facility") welt.stufen[w.facilityId] = (welt.stufen[w.facilityId] ?? 0) + 1;
        else {
          arena.schritteDieSaison += 1;
          arena.schritteGesamt += 1;
        }
      }
    }
  }
  return { stufen: { ...welt.stufen }, ausgaben, bauten };
}

describe("KI baut nach fuenf Saisons die Gebaeude, die das Team braucht", () => {
  const laeufe = Object.fromEntries(Object.entries(PROFILE).map(([name, plan_]) => [name, fuenfSaisonen(plan_)]));

  it("Verletzte: die Reha ist ausgebaut (mindestens Stufe 4), Gebaeude ohne Bedarf (Training 30) bleiben ungebaut", () => {
    const l = laeufe["viele Verletzte"]!;
    expect(l.stufen["recovery_center"]).toBeGreaterThanOrEqual(4);
    expect(l.stufen["training_center"] ?? 0).toBe(0);
  });

  it("junger Kader: Trainingszentrum und Akademie sind gebaut, der Spezialtrakt auch", () => {
    const l = laeufe["junger Kader, Entwickler"]!;
    expect(l.stufen["training_center"]).toBeGreaterThanOrEqual(2);
    expect(l.stufen["academy"]).toBeGreaterThanOrEqual(2);
    expect(l.stufen["specialist_wing"]).toBeGreaterThanOrEqual(1);
    expect(l.stufen["recovery_center"] ?? 0).toBe(0);
  });

  it("viele Transfers und Zieldruck: Scouting-Buero und Lagezentrum sind gebaut", () => {
    const l = laeufe["viele Transfers, Zieldruck"]!;
    expect(l.stufen["scouting_office"]).toBeGreaterThanOrEqual(3);
    expect(l.stufen["analytics_room"]).toBeGreaterThanOrEqual(1);
  });

  it("ohne Bedarf entsteht kein Bedarfs-Gebaeude: das Geld geht nur in Ertrags-Arten (Geldsenke bleibt)", () => {
    const l = laeufe["ohne besonderen Bedarf"]!;
    for (const g of BEDARFS_GEBAEUDE) expect(l.stufen[g] ?? 0).toBe(0);
    expect(l.ausgaben["bedarf"]).toBe(0);
    expect(l.ausgaben["marketing"]! + l.ausgaben["stadion"]! + l.ausgaben["fanshop"]!).toBeGreaterThan(100);
  });

  it("Ertrags-Gebaeude haben weiter einen Anteil, aber nie das Ganze: bei Bedarf geht mindestens ein Drittel in Bedarfs-Gebaeude, mindestens ein Fuenftel in Ertrags-Arten", () => {
    for (const name of ["viele Verletzte", "junger Kader, Entwickler", "viele Transfers, Zieldruck"]) {
      const a = laeufe[name]!.ausgaben;
      const gesamt = a["bedarf"]! + a["marketing"]! + a["stadion"]! + a["fanshop"]!;
      expect(a["bedarf"]! / gesamt, name).toBeGreaterThan(0.33);
      expect((a["marketing"]! + a["stadion"]! + a["fanshop"]!) / gesamt, name).toBeGreaterThan(0.2);
    }
  });

  it("der Fanshop wird nie ueber Stufe 3 gebaut, die Marketing-Zentrale ist dabei", () => {
    for (const l of Object.values(laeufe)) {
      expect(l.stufen["fan_shop"] ?? 0).toBeLessThanOrEqual(3);
      expect(l.stufen["marketing_center"] ?? 0).toBeGreaterThanOrEqual(1);
    }
  });

  it("zusammen benutzen die drei Bedarfs-Teams alle sechs Bedarfs-Gebaeude", () => {
    const benutzt = new Set<string>();
    for (const name of ["viele Verletzte", "junger Kader, Entwickler", "viele Transfers, Zieldruck"]) {
      for (const g of BEDARFS_GEBAEUDE) if ((laeufe[name]!.stufen[g] ?? 0) > 0) benutzt.add(g);
    }
    expect([...benutzt].sort()).toEqual([...BEDARFS_GEBAEUDE].sort());
  });

  it("Kurzbeleg zum Ansehen (Stufen und Ausgaben nach fuenf Saisons)", () => {
    const tabelle = Object.entries(laeufe).map(([name, l]) => ({
      Profil: name,
      Stufen: Object.entries(l.stufen).map(([k, v]) => `${k.replace("_center", "").replace("_office", "").replace("_room", "").replace("_wing", "").replace("_shop", "")}${v}`).join(" "),
      Bauten: l.bauten,
      Bedarf: Math.round(l.ausgaben["bedarf"]!),
      Ertrag: Math.round(l.ausgaben["marketing"]! + l.ausgaben["stadion"]! + l.ausgaben["fanshop"]!),
    }));
    console.table(tabelle);
    expect(tabelle.length).toBe(4);
  });
});
