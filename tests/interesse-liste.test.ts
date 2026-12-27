/**
 * INTERESSE-STUFEN, LISTE UND RECHNUNG (27.12., Paket KM3, `docs/regeln/interesse-stufen.md`). Geprüft wird die Wirkung: die weiche Bremse, die
 * vier Stufen aus dem Spielstand, und dass das Interesse eines Menschen nie den Preis eines anderen Menschen hebt.
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { alleInteressenSaetze, stufenSaetze } from "@/lib/market/angebot-interessen";
import { interesseFuer, interessePreisFuer, interesseZahlen } from "@/lib/market/interesse";
import { interesseAufschlag } from "@/lib/market/interesse-aufschlag";

const KI = ["K1", "K2", "K3", "K4", "K5"];
const MENSCHEN = ["M1", "M2"];

function spielstand(extra: (s: any) => void = () => {}): GameState {
  const neu = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
  const gs: any = {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    disciplines: [{ id: "tdm", name: "TDM" }],
    players: [{ id: "p1", name: "Grim", gender: "m" }],
    rosters: [{ id: "r1", teamId: "M1", playerId: "p1", contractLength: 3 }],
    teams: [...MENSCHEN, ...KI].map((id) => ({ teamId: id, name: `Klub ${id}`, shortCode: id, humanControlled: MENSCHEN.includes(id) })),
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      klubPlanRegel: neu,
      interesseStufen: neu,
      teamControlSettings: Object.fromEntries([...MENSCHEN, ...KI].map((id) => [id, { teamId: id, controlMode: KI.includes(id) ? "ai" : "manual" }])),
      klubPlan: {},
    },
  };
  extra(gs);
  return gs as GameState;
}

const wunsch = (hoechstpreis: number, weg: string) => ({
  seasonId: "season-1",
  schwaechen: [{ disciplineId: "tdm", rang: 14 }],
  kader: [],
  wuensche: [{ playerId: "p1", besitzerTeamId: "M1", disciplineId: "tdm", hoechstpreis, seit: null, weg }],
});

const angebot = (kaeufer: string) => ({ seasonId: "season-1", playerId: "p1", kaeuferTeamId: kaeufer, verkaeuferTeamId: "M1", status: "offen", betrag: 10 });

describe("interesse-aufschlag: Rechnung mit weicher Bremse", () => {
  it("Beispiel Grimbolt: drei ernste, einer interessiert, drei beobachten = 19,5 %, aus 33 C werden 39,4 C", () => {
    const a = interesseAufschlag({ ernste: 3, interessiert: 1, beobachtet: 3 });
    expect(a.gesamt).toBe(0.195);
    expect(a.ausErnsten).toBe(0.16);
    expect(a.ausZuschauern).toBe(0.035);
    expect(Math.round(33 * (1 + a.gesamt) * 10) / 10).toBe(39.4);
  });

  it("der erste ernste Klub ist der Normalfall", () => {
    expect(interesseAufschlag({ ernste: 1, interessiert: 0, beobachtet: 0 }).gesamt).toBe(0);
    expect(interesseAufschlag({ ernste: 0, interessiert: 0, beobachtet: 0 }).gesamt).toBe(0);
  });

  it("kein harter Deckel: fuenf ernste rund 30 %, sieben rund 36 %, es steigt immer und bleibt unter 40 %", () => {
    const je = (ernste: number) => interesseAufschlag({ ernste, interessiert: 0, beobachtet: 0 }).gesamt;
    expect(je(5)).toBeCloseTo(0.303, 2);
    expect(je(7)).toBeCloseTo(0.364, 3);
    for (let n = 2; n <= 9; n += 1) {
      expect(je(n)).toBeGreaterThan(je(n - 1));
      expect(je(n)).toBeLessThan(0.4);
    }
  });
});

describe("interesse: Stufen aus dem Spielstand", () => {
  it("Angebot = bietet, Wunsch mit Geld = will, Wunsch fuer den Sommer = interessiert, Merkliste und Scout = beobachtet", () => {
    const gs = spielstand((s) => {
      s.seasonState.angebote = [angebot("K1")];
      s.seasonState.klubPlan = { K2: wunsch(10, "kasse"), K3: wunsch(10, "sommer") };
      s.seasonState.kiMerkliste = { K4: [{ playerId: "p1", stufe: 1 }] };
      s.seasonState.scoutAuftraegeByTeamId = { K5: { auftraege: [{ quelle: "chefscout", saisonId: "season-1", funde: [{ playerId: "p1" }] }] } };
    });
    const lage = interesseFuer(gs, { playerId: "p1", besitzerTeamId: "M1" }, 10);
    expect(Object.fromEntries(lage.klubs.map((k) => [k.teamId, k.stufe]))).toEqual({ K1: "bietet", K2: "will", K3: "interessiert", K4: "beobachtet", K5: "beobachtet" });
    expect(interesseZahlen(lage)).toEqual({ ernste: 2, interessiert: 1, beobachtet: 2 });
  });

  it("ein Stern-Platz heisst Star, nicht Breite", () => {
    const gs = spielstand((s) => {
      const w = wunsch(10, "kasse");
      s.seasonState.klubPlan = { K2: { ...w, wuensche: [{ ...w.wuensche[0]!, disciplineId: null, star: true }] } };
    });
    expect(interesseFuer(gs, { playerId: "p1", besitzerTeamId: "M1" }, 10).klubs[0]!.grund).toBe("suchen einen Star und haben das Geld.");
  });

  it("ein Hoechstpreis weit unter dem Verkaufswert ist nur Interesse", () => {
    const gs = spielstand((s) => {
      s.seasonState.klubPlan = { K2: wunsch(5, "kasse") };
    });
    expect(interesseFuer(gs, { playerId: "p1", besitzerTeamId: "M1" }, 10).klubs[0]!.stufe).toBe("interessiert");
  });

  it("Scouting und Merkliste eines Menschen kommen nie vor", () => {
    const gs = spielstand((s) => {
      s.seasonState.kiMerkliste = { M2: [{ playerId: "p1", stufe: 3 }] };
      s.seasonState.scoutAuftraegeByTeamId = { M2: { auftraege: [{ quelle: "chefscout", saisonId: "season-1", funde: [{ playerId: "p1" }] }] } };
      s.seasonState.klubPlan = { M2: wunsch(10, "kasse") };
    });
    expect(interesseFuer(gs, { playerId: "p1", besitzerTeamId: "M1" }, 10).klubs).toEqual([]);
  });

  it("das Gebot eines Menschen hebt nie den Preis, den ein anderer Mensch zahlt", () => {
    const gs = spielstand((s) => {
      s.seasonState.angebote = [angebot("M2")];
    });
    // M1 fragt als Besitzer bzw. ein anderer Mensch zahlt nicht: ohne Zahler zählt M2 nicht.
    expect(interesseFuer(gs, { playerId: "p1", besitzerTeamId: "M1" }, 10).klubs).toEqual([]);
    // Eine KI zahlt: dann zählt M2 als Mitbieter.
    expect(interesseFuer(gs, { playerId: "p1", besitzerTeamId: "M1", zahlerTeamId: "K1" }, 10).klubs.map((k) => k.teamId)).toEqual(["M2"]);
  });

  it("der Zahler zaehlt selbst als genau ein ernster Klub", () => {
    const gs = spielstand((s) => {
      s.seasonState.angebote = [angebot("K1")];
      s.seasonState.klubPlan = { K2: wunsch(10, "kasse") };
    });
    const preis = interessePreisFuer(gs, { playerId: "p1", besitzerTeamId: "M1", zahlerTeamId: "K1" }, 10);
    expect(preis.zahlen.ernste).toBe(2);
    expect(preis.aufschlag.gesamt).toBe(0.08);
  });
});

describe("interesse: Saetze", () => {
  it("Einzahl und Mehrzahl stimmen", () => {
    expect(stufenSaetze({ ernste: 2, interessiert: 1, beobachtet: 0 })).toEqual(["Ein anderer Klub will ihn ernsthaft.", "Dazu schaut ein Klub zu."]);
    expect(stufenSaetze({ ernste: 4, interessiert: 1, beobachtet: 2 })).toEqual(["Drei andere Klubs wollen ihn ernsthaft.", "Dazu schauen drei Klubs zu."]);
    expect(stufenSaetze({ ernste: 1, interessiert: 0, beobachtet: 2 })).toEqual(["Es schauen zwei Klubs zu."]);
  });

  it("die neuen Saetze stehen in der Liste aller Saetze (Tonwaechter)", () => {
    expect(alleInteressenSaetze()).toContain("Dazu schauen drei Klubs zu.");
  });
});
