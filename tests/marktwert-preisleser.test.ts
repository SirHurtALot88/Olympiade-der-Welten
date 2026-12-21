/**
 * MARKTWERT-PREISLESER (M4): im neuen Modell lesen Preise den Marktwert, das Gehalt bleibt am Leistungswert; im alten Weg aendert sich nichts.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { marktwertFuer, marktwertUeberschreibung, preisVertragFuer } from "@/lib/marktwert/marktwert-spielstand";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { marktwertPerzentilListe } from "@/lib/contracts/handgeld-spielstand";
import { marktKaufpreisFuer } from "@/lib/market/markt-preis-gleich";
import { stempleMarktwertModellNeuesSpiel } from "@/lib/resolve/marktwert-modell";

const ATTR = ["power", "health", "stamina", "speed", "dexterity", "awareness", "intelligence", "determination", "will", "charisma", "spirit", "torment"];

function spieler(id: string, wert: number, mw: number) {
  return { id, name: id, marketValue: mw, attributeSheetStats: Object.fromEntries(ATTR.map((a) => [a, wert])) };
}

function spielstand(neu: boolean) {
  const id = "season-1";
  const liste = Array.from({ length: 40 }, (_, i) => spieler(`p${i}`, 30 + i, 5 + i * 1.2));
  liste.push(spieler("alt", 60, 30), spieler("mitte", 60, 30));
  const lebenslauf = (playerId: string, alter: number) => ({ playerId, alterBasis: alter, basisSaison: 1, entwicklung: "normal", verlauf: "regel", abbauStart: 33, abbauTempo: 0.045, karriereEnde: 38, leben: 1 });
  let gs = {
    scenarioMeta: { gameMode: "battle" },
    season: { id, totalMatchdays: 10, matchdayIds: Array.from({ length: 10 }, (_, i) => `${id}-md-${i + 1}`) },
    seasonState: { seasonId: id, matchdayResults: [], alterRegel: { seasonId: id, wechsel: [{ ab: null, format: "neu" }] } },
    players: liste,
    rosters: [],
    playerLifecycle: [...liste.map((p, i) => lebenslauf(p.id, 24 + (i % 5))), lebenslauf("alt", 36), lebenslauf("mitte", 26)],
    playerPotential: [],
  } as never;
  if (neu) gs = stempleMarktwertModellNeuesSpiel(gs) as never;
  return gs as never as { players: Array<{ id: string; marketValue: number }> };
}

const ENV = ["OLY_MARKTWERT", "NEXT_PUBLIC_OLY_MARKTWERT"] as const;
const gemerkt: Record<string, string | undefined> = {};

describe("Marktwert-Preisleser (M4)", () => {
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

  it("alt: kein Ueberschreiben, der Vertrag bleibt bit-gleich", () => {
    const gs = spielstand(false);
    const p = gs.players.find((x) => x.id === "alt")!;
    expect(marktwertUeberschreibung(gs as never, p as never)).toBeNull();
    expect(preisVertragFuer(gs as never, p as never)).toEqual(resolvePlayerEconomyContract({ player: p as never }));
  });

  it("neu: der Preis-Vertrag traegt den Marktwert, das Gehalt bleibt am Leistungswert", () => {
    const gs = spielstand(true);
    const p = gs.players.find((x) => x.id === "alt")!;
    const vertrag = resolvePlayerEconomyContract({ player: p as never });
    const preis = preisVertragFuer(gs as never, p as never);
    expect(preis.marketValue).toBeCloseTo(marktwertFuer(gs as never, p as never), 10);
    expect(preis.marketValue).toBeLessThan(vertrag.marketValue);
    const { marketValue: _a, ...restAlt } = vertrag as Record<string, unknown>;
    const { marketValue: _b, ...restNeu } = preis as Record<string, unknown>;
    expect(restNeu).toEqual(restAlt);
  });

  it("Notbremse alt-sofort: wieder der Leistungswert", () => {
    const gs = spielstand(true);
    process.env.OLY_MARKTWERT = "alt-sofort";
    const p = gs.players.find((x) => x.id === "alt")!;
    expect(marktwertUeberschreibung(gs as never, p as never)).toBeNull();
  });

  it("Handgeld-Perzentil liest im neuen Modell den hoeheren von beiden", () => {
    const gs = spielstand(true);
    const alt = gs.players.find((x) => x.id === "alt")!;
    const mitte = gs.players.find((x) => x.id === "mitte")!;
    // Der Alte hat einen niedrigeren Marktwert als Leistungswert; das Perzentil faellt nicht unter den Leistungswert-Rang.
    const gsAlt = spielstand(false);
    expect(marktwertPerzentilListe(gs as never, alt as never)).toBeGreaterThanOrEqual(marktwertPerzentilListe(gsAlt as never, gsAlt.players.find((x) => x.id === "alt") as never) - 1e-9);
    expect(marktwertPerzentilListe(gs as never, mitte as never)).toBeGreaterThan(0.5);
  });

  it("Kaufpreis am Markt: derselbe Marktwert wie die Kaufbuchung (neu), der Vertragswert (alt)", () => {
    const neu = spielstand(true);
    const alt = spielstand(false);
    const pN = neu.players.find((x) => x.id === "alt")!;
    const pA = alt.players.find((x) => x.id === "alt")!;
    expect(marktKaufpreisFuer(pN as never, neu as never)).toBeCloseTo(marktwertFuer(neu as never, pN as never), 10);
    expect(marktKaufpreisFuer(pA as never, alt as never)).toBe(resolvePlayerEconomyContract({ player: pA as never }).marketValue);
  });

  it("Wunschlaufzeit liest den Leistungswert: das Perzentil `leistung` ist im neuen Modell dasselbe wie im alten", () => {
    const neu = spielstand(true);
    const alt = spielstand(false);
    for (const id of ["alt", "mitte", "p3", "p30"]) {
      const a = marktwertPerzentilListe(alt as never, alt.players.find((x) => x.id === id) as never, "leistung");
      const n = marktwertPerzentilListe(neu as never, neu.players.find((x) => x.id === id) as never, "leistung");
      expect(n).toBeCloseTo(a, 10);
    }
  });
});
