import { describe, expect, it } from "vitest";
import type { RosterEntry } from "@/lib/data/olyDataTypes";
import { vertragsendeBringtAbloese } from "@/lib/contracts/vertragsende-abloese";
import { resolveOpenBuyoutCostForRoster, resolveTransfermarktSellProceeds } from "@/lib/market/transfermarkt-sell-proceeds";
import { bucheKauf, schattenHandelsrunde } from "@/lib/schatten/auslands-kern";
import { kontobuchAuswerten, mitKontobuch, neuesKontobuch } from "@/lib/schatten/kontobuch";
import { ABFINDUNG_FAKTOR, VERKAUF_ANTEIL } from "@/lib/schatten/schatten-parameter";
import { erzeugeSchattenWelt, poolAbgabe, schattenJahresabschluss, zufall, type SpielerMw } from "@/lib/schatten/schatten-kern";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { GeldKreislaufModus } from "@/lib/schatten/schatten-parameter";
import type { SchattenWeltDaten } from "@/lib/schatten/schatten-typen";

/**
 * GELD_KREISLAUF (Scheibe W1, 20.12.2026): kein Geld mehr aus dem Nichts bei Abgaben an den Pool, Vertragsende ablösefrei (Ausnahme erster
 * Draft-Vertrag), der Käufer übernimmt ab dem Wechsel (kein Restgehalt beim Verkauf).
 */
function stand(neu: boolean, saisonId = "season-3") {
  return {
    season: { id: saisonId, name: saisonId },
    seasonState: {
      seasonId: saisonId,
      matchdayResults: [],
      geldKreislauf: { seasonId: saisonId, wechsel: [{ ab: null, format: neu ? "neu" : "alt" }] },
    },
    rosters: [],
  } as never;
}
function eintrag(extra: Partial<RosterEntry> = {}): RosterEntry {
  return {
    id: "r1",
    playerId: "p1",
    teamId: "t1",
    contractLength: 3,
    salary: 10,
    contractShape: "balanced",
    yearlySalarySchedule: [
      { seasonLabel: "Season 1", salary: 10 },
      { seasonLabel: "Season 2", salary: 10 },
      { seasonLabel: "Season 3", salary: 10 },
    ],
    purchasePrice: 20,
    joinedSeasonId: "season-1",
    ...extra,
  } as RosterEntry;
}

describe("W1: Käufer übernimmt ab dem Wechsel (kein Restgehalt beim Verkauf)", () => {
  it("neu: Restgehalt 0, Erlös = Brutto; alt: wie bisher", () => {
    expect(resolveOpenBuyoutCostForRoster({ rosterEntry: eintrag(), gameState: stand(true) })).toBe(0);
    const neu = resolveTransfermarktSellProceeds({ rosterEntry: eintrag(), grossSalePrice: 25, purchasePrice: 20, gameState: stand(true) });
    expect(neu.buyoutCost).toBe(0);
    expect(neu.netProceeds).toBe(25);
    // Rückweg und Aufrufe ohne Spielstand: die alte Rechnung.
    expect(resolveTransfermarktSellProceeds({ rosterEntry: eintrag(), grossSalePrice: 25, purchasePrice: 20 }).buyoutCost).toBe(30);
  });
});

describe("W1: Vertragsende ist ablösefrei", () => {
  it("neu: kein Wert am Vertragsende, nur der erste Draft-Vertrag der Saison 1 bringt noch etwas", () => {
    expect(vertragsendeBringtAbloese(stand(true, "season-3"), eintrag())).toBe(false);
    expect(vertragsendeBringtAbloese(stand(true, "season-3"), eintrag({ draftPickS1: true }))).toBe(false);
    expect(vertragsendeBringtAbloese(stand(true, "season-1"), eintrag({ draftPickS1: true }))).toBe(true);
    expect(vertragsendeBringtAbloese(stand(true, "season-1"), eintrag())).toBe(false);
    expect(vertragsendeBringtAbloese(stand(true, "season-1"), null)).toBe(false);
  });
  it("alt: Vertragsende bringt wie bisher den Verkaufswert", () => {
    expect(vertragsendeBringtAbloese(stand(false), eintrag())).toBe(true);
  });
});

describe("W1: Abgabe an den freien Pool", () => {
  const vertrag = { p: "x", g: 10, e: 5 };
  it("alt: 36 % Marktwert kommen herein, neu: nichts kommt herein und es kostet Abfindung", () => {
    expect(poolAbgabe("alt", "pool_erloes_ersetzt", 50, vertrag, 3)).toEqual({ art: "pool_erloes_ersetzt", betrag: VERKAUF_ANTEIL * 50 });
    const neu = poolAbgabe("neu", "pool_erloes_ersetzt", 50, vertrag, 3);
    expect(neu.art).toBe("abfindung");
    expect(neu.betrag).toBeCloseTo(-ABFINDUNG_FAKTOR * 10 * 2, 6);
    expect(poolAbgabe("neu", "pool_erloes_notverkauf", 50, undefined, 3).betrag).toBe(0);
  });
  it("neu: ein Vertrag, der gerade ausläuft, kostet mindestens ein halbes Jahr Abfindung", () => {
    expect(poolAbgabe("neu", "pool_erloes_ersetzt", 50, { p: "x", g: 10, e: 3 }, 3).betrag).toBeCloseTo(-ABFINDUNG_FAKTOR * 10 * 0.5, 6);
  });
  it("bucheKauf neu: der ersetzte Spieler bringt nichts, die Abfindung geht von der Kasse ab", () => {
    const welt = welt0();
    const team = { ...welt.teams[0]!, kasse: 100 };
    const ersetzt = team.spieler[0]!;
    const mwVon = (id: string) => (id === ersetzt.p ? 20 : 15);
    const alt = bucheKauf({ team, spielerId: "neu", mw: 15, preis: 10, ersetzt: ersetzt.p, vertragsEnde: 6, mwVon });
    const neu = bucheKauf({ team, spielerId: "neu", mw: 15, preis: 10, ersetzt: ersetzt.p, vertragsEnde: 6, mwVon, geldKreislauf: "neu", saison: 2 });
    expect(alt.team.kasse).toBeCloseTo(100 - 10 + VERKAUF_ANTEIL * 20, 1);
    expect(neu.team.kasse).toBeLessThan(100 - 10);
    expect(neu.team.kasse).toBeCloseTo(100 - 10 - ABFINDUNG_FAKTOR * ersetzt.g * Math.max(0.5, ersetzt.e - 2), 1);
  });
});

const ALLE: SpielerMw[] = (() => {
  const r = zufall(7);
  return Array.from({ length: 2400 }, (_, i) => ({ id: `p${i}`, mw: Math.round((2.5 + 112 * r() ** 2.2) * 10) / 10 }));
})();
const MW = new Map(ALLE.map((s) => [s.id, s.mw] as const));
const mwVon = (id: string) => MW.get(id);
const UNSER_BESTES6 = 300;
function welt0(): SchattenWeltDaten {
  return erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: ALLE, unserBestes6: UNSER_BESTES6, saison: 1, seed: "w" });
}

function jahr(welt: SchattenWeltDaten, saison: number, modus: GeldKreislaufModus) {
  const belegt = new Set(welt.teams.flatMap((t) => t.spieler.map((v) => v.p)));
  const abschluss = schattenJahresabschluss({
    welt,
    stamm: SCHATTEN_STAMM,
    mwVon,
    freiePool: ALLE.filter((s) => !belegt.has(s.id)),
    besetzt: new Set(),
    unserBestes6: UNSER_BESTES6,
    faktor: 1,
    saison,
    seed: "w",
    geldKreislauf: modus,
  });
  return schattenHandelsrunde({ welt: abschluss.welt, stamm: SCHATTEN_STAMM, mwVon, unserBestes6: UNSER_BESTES6, saison, kennung: `${saison}:ende`, seed: "w", geldKreislauf: modus }).welt;
}

describe("W1: Kontobuch der Auslands-Welt zeigt 0 Geld aus dem Nichts", () => {
  function lauf(modus: GeldKreislaufModus) {
    let welt = welt0();
    let loecher = 0;
    let abfindung = 0;
    for (let saison = 2; saison <= 7; saison += 1) {
      const vorher = welt;
      const buch = neuesKontobuch();
      welt = mitKontobuch(buch, () => jahr(vorher, saison, modus));
      const a = kontobuchAuswerten({ vorher, nachher: welt, buch });
      expect(a.verstoesse, `Saison ${saison}`).toEqual([]);
      loecher += a.loecherSumme;
      abfindung += a.auszuege.reduce((s, z) => s + (z.jeArt.abfindung ?? 0), 0);
    }
    return { loecher, abfindung };
  }
  it("neu: Löcher 0, Abfindung bucht als Senke; Rückweg alt hat die Löcher", () => {
    const neu = lauf("neu");
    expect(neu.loecher).toBe(0);
    expect(neu.abfindung).toBeLessThanOrEqual(0);
    const alt = lauf("alt");
    expect(alt.loecher).toBeGreaterThan(0);
    expect(alt.abfindung).toBe(0);
  });
});
