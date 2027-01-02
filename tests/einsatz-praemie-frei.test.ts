/** Chris, 02.01.: Einsatzprämie frei wählbar (je Einsatz oder einmalig ab X Einsätzen, Betrag frei). */
import { describe, expect, it, vi } from "vitest";

const dienst = vi.hoisted(() => ({ einsaetze: {} as Record<string, number> }));
vi.mock("@/lib/foundation/player-season-performance", () => ({
  buildPlayerSeasonPerformance: (_gs: unknown, id: string) => ({ appearances: dienst.einsaetze[id] ?? 0, sourceLabel: "Live" }),
}));

import { EINSATZ_PRAEMIE, erwarteteAuszahlungJeSaison, freierPraemienFaktor, lesePraemienWahl, praemieHoechstens } from "@/lib/contracts/einsatz-praemie";
import { leseVertragsPunkteWahl, vertragsKennung } from "@/lib/contracts/vertrags-punkte";
import type { GameState } from "@/lib/data/olyDataTypes";
import { offeneBoniFuer } from "@/lib/finance/einsatz-boni-offen";
import { bucheKlauseln, registriereEinsatzPraemie } from "@/lib/finance/klauseln-buchung";
import { praemieNachlassNeu } from "@/lib/market/spieler-klauseln";

const lage = { einsaetze: 10, laufzeit: 3, bezug: 10 };

describe("freie Einsatzprämie: Rechnung", () => {
  it("3 % je Einsatz gewählt = derselbe Nachlass wie der Standard", () => {
    const f = freierPraemienFaktor({ art: "einsatz", betrag: 10 * EINSATZ_PRAEMIE.anteilJeEinsatz }, lage, null);
    expect(f).toBeCloseTo(1 - praemieNachlassNeu(10), 4);
  });

  it("Summe: erreichbar zählt voll (auf die Laufzeit verteilt), eine ferne Schwelle kaum", () => {
    expect(erwarteteAuszahlungJeSaison({ art: "summe", schwelle: 20, betrag: 6 }, lage)).toBeCloseTo(2, 6);
    expect(erwarteteAuszahlungJeSaison({ art: "summe", schwelle: 120, betrag: 6 }, lage)).toBeCloseTo(2 / 64, 6);
    expect(praemieHoechstens({ art: "summe", schwelle: 20, betrag: 6 }, lage)).toBe(6);
    expect(praemieHoechstens({ art: "einsatz", betrag: 0.3 }, lage)).toBe(9);
  });

  it("hat er eine Prämie verlangt, gleitet ein kleines Angebot vom Aufschlag zum Standard", () => {
    const abgelehnt = 1.06;
    expect(freierPraemienFaktor({ art: "einsatz", betrag: 0.0001 }, lage, abgelehnt)).toBeCloseTo(abgelehnt, 3);
    expect(freierPraemienFaktor({ art: "einsatz", betrag: 0.3 }, lage, abgelehnt)).toBeCloseTo(0.85, 4);
    const halb = freierPraemienFaktor({ art: "einsatz", betrag: 0.15 }, lage, abgelehnt);
    expect(halb).toBeGreaterThan(0.85);
    expect(halb).toBeLessThan(abgelehnt);
  });

  it("Eingaben aus dem Netz werden geprüft, jede Wahl hat eine eigene Kennung", () => {
    expect(lesePraemienWahl({ art: "summe", schwelle: 12.4, betrag: 5.555 })).toEqual({ art: "summe", schwelle: 12, betrag: 5.56 });
    expect(lesePraemienWahl({ art: "quatsch", betrag: 5 })).toBeNull();
    expect(lesePraemienWahl({ art: "einsatz", betrag: -1 })).toBeNull();
    const a = leseVertragsPunkteWahl({ einsatzPraemie: true })!;
    const b = leseVertragsPunkteWahl({ einsatzPraemie: true, praemie: { art: "einsatz", betrag: 1 } })!;
    expect(a.praemie).toBeUndefined();
    expect(vertragsKennung(a)).not.toBe(vertragsKennung(b));
    expect(leseVertragsPunkteWahl({ einsatzPraemie: false, praemie: { art: "einsatz", betrag: 1 } })!.praemie).toBeUndefined();
  });
});

describe("freie Einsatzprämie: Buchung", () => {
  const spielstand = () =>
    ({
      season: { id: "season-2", matchdayIds: Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`) },
      seasonState: { seasonId: "season-2", matchdayResults: [], klauselVertraege: [] },
      rosters: [{ id: "r1", playerId: "p1", teamId: "M1" }],
      teams: [{ teamId: "M1", name: "Eins", cash: 100 }],
      players: [{ id: "p1", name: "Pia" }],
      transferHistory: [],
      logs: [],
    }) as unknown as GameState;

  it("Summe ab X: erst bei X, genau einmal; in der Vorschau mit dem ganzen Betrag, sobald erreichbar", () => {
    dienst.einsaetze = { p1: 0 };
    const mit = registriereEinsatzPraemie(spielstand(), { id: "praemie:1", playerId: "p1", zahlerTeamId: "M1", betrag: 6, einsaetze: 5, bisSaisonNr: 4, frei: true, einmalig: true }, "t0");
    expect(offeneBoniFuer(mit, "M1")).toMatchObject([{ offen: 6, bisSaisonende: 6 }]);
    dienst.einsaetze = { p1: 4 };
    const a = bucheKlauseln(mit, "matchday-4", "t1");
    expect(a.teams[0]!.cash).toBe(100);
    dienst.einsaetze = { p1: 6 };
    const b = bucheKlauseln(a, "matchday-6", "t2");
    expect(b.teams[0]!.cash).toBe(94);
    expect(b.seasonState.klauselVertraege![0]!.erledigt).toBe(true);
    dienst.einsaetze = { p1: 12 };
    expect(bucheKlauseln(b, "matchday-12", "t3").teams[0]!.cash).toBe(94);
  });
});
