import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ordneSpielerAufPlaetze } from "@/lib/ai/ai-belastung-platzwahl";
import { KI_KRAEFTE, kiManagerGuete, kiRisikoKosten } from "@/lib/ai/ki-kraefte-schonen";
import { kiKraefteAktivFuer, kiKraefteFuer, kiKraefteSchalter, stempleKiKraefte, stempleKiKraefteNeuesSpiel } from "@/lib/resolve/ki-kraefte";

const ENV = ["OLY_KI_KRAEFTE"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(saison = 1, rest: Record<string, unknown> = {}) {
  const id = `season-${saison}`;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id, matchdayIds: [`${id}-md-1`, `${id}-md-2`, `${id}-md-3`] },
    seasonState: { seasonId: id, matchdayResults: [], ...rest },
  } as unknown as Parameters<typeof stempleKiKraefte>[0];
}

describe("kiKraefte: Stempel nur für neue Spiele, Rückweg", () => {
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

  it("neues Spiel stempelt neu, der Saisonwechsel führt es fort", () => {
    const gs = stempleKiKraefteNeuesSpiel(spielstand());
    expect(gs.seasonState.kiKraefte).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKiKraefte(gs)).toBe(gs);
    const s2 = stempleKiKraefte(spielstand(2, { kiKraefte: gs.seasonState.kiKraefte }));
    expect(kiKraefteFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("laufender Spielstand ohne Stempel bleibt alt", () => {
    const gs = stempleKiKraefte(spielstand());
    expect(kiKraefteAktivFuer(gs)).toBe(false);
  });

  it("Rückweg und Notbremse", () => {
    const gs = stempleKiKraefteNeuesSpiel(spielstand());
    expect(kiKraefteAktivFuer(gs)).toBe(true);
    process.env.OLY_KI_KRAEFTE = "alt-sofort";
    expect(kiKraefteAktivFuer(gs)).toBe(false);
    process.env.OLY_KI_KRAEFTE = "alt";
    expect(kiKraefteSchalter()).toBe("alt");
    expect(kiKraefteAktivFuer(stempleKiKraefteNeuesSpiel(spielstand()))).toBe(false);
  });
});

const basis = { heute: 46, aktiveErholung: 4, vorschau: [57, 68, 79], spieltag: 4, spieltageGesamt: 20, wichtigkeit: 1, managerGuete: 1 };

describe("kiKraefte: was eine Last kostet", () => {
  it("frische Spieler kosten nichts extra, müde viel", () => {
    const frisch = kiRisikoKosten({ ...basis, heute: 0, vorschau: [] });
    const muede = kiRisikoKosten(basis);
    expect(frisch(20)).toBe(0);
    expect(muede(20) - muede(11)).toBeGreaterThan(4);
  });

  it("am letzten Spieltag, in der wichtigeren Disziplin und beim nachlässigen Manager zählt die Stärke mehr", () => {
    const unterschied = (patch: Partial<typeof basis>) => {
      const kosten = kiRisikoKosten({ ...basis, ...patch });
      return kosten(20) - kosten(11);
    };
    const normal = unterschied({});
    expect(unterschied({ spieltag: 20 })).toBeLessThan(normal);
    expect(unterschied({ wichtigkeit: 1.25 })).toBeLessThan(normal);
    expect(unterschied({ managerGuete: 0.4 })).toBeLessThan(normal);
  });

  it("der Manager ist je Team und Saison fest (Neuladen ändert nichts)", () => {
    const gs = { season: { id: "season-1" }, seasonState: {} } as never;
    const g = kiManagerGuete(gs, "A-A");
    expect(kiManagerGuete(gs, "A-A")).toBe(g);
    expect(g).toBeGreaterThanOrEqual(KI_KRAEFTE.gueteMin);
    expect(g).toBeLessThanOrEqual(KI_KRAEFTE.gueteMax);
  });
});

describe("kiKraefte: der Müde wird auf den leichten Platz umgestellt", () => {
  // Gleiche Attribute: nur die Risiko-Kosten unterscheiden die beiden. Zeitfahren Platz 4 (Split Control) ist leichter als Platz 5 (Risk Segment).
  const eingabe = { disciplineId: "time-trial", disciplineName: "Zeitfahren", slotCount: 6, altGrundlast: 16, platzNummern: [3, 4] };
  const attribute = null;

  it("ohne Kosten bleibt die Reihenfolge, mit Kosten bekommt der Müde den leichten Platz", () => {
    const ohne = ordneSpielerAufPlaetze({
      ...eingabe,
      spieler: [
        { playerId: "frisch", attributeStats: attribute, lastFaktor: 1 },
        { playerId: "muede", attributeStats: attribute, lastFaktor: 1 },
      ], matrixStand: "alt",
    });
    const mit = ordneSpielerAufPlaetze({
      ...eingabe,
      spieler: [
        { playerId: "frisch", attributeStats: attribute, lastFaktor: 1, lastKosten: kiRisikoKosten({ ...basis, heute: 0, vorschau: [] }) },
        { playerId: "muede", attributeStats: attribute, lastFaktor: 1, lastKosten: kiRisikoKosten(basis) },
      ], matrixStand: "alt",
    });
    expect(mit[0]).toBe("muede");
    expect(ohne[0]).toBe("frisch");
  });
});
