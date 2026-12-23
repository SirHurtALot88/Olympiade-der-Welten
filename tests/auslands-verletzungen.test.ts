import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";

import { auslandsAusfaelle, auslandsVerletzungAm, auslandsVerletzungsRisiko } from "@/lib/schatten/schatten-verletzungen";
import { leereWertung, rechneSchattenSpieltag, stelleAuf, type WertungEingabe } from "@/lib/schatten/schatten-wertung";
import type { SchattenTeam, SchattenTeamStamm, SchattenWeltDaten } from "@/lib/schatten/schatten-typen";

// Verletzungen in den Auslandsligen (Chris 22.12., Stempel `auslandsVerletzungen`, docs/regeln/verletzungs-quote.md).
const KLUBS = 40;
const stamm = Array.from({ length: KLUBS }, (_, i) => ({ id: `k${i}`, kontinent: "AUR", ligaStufe: 1 })) as unknown as SchattenTeamStamm[];
const teams = stamm.map((s) => ({ id: s.id, k: "AUR", liga: 1, kasse: 0, spieler: Array.from({ length: 12 }, (_, p) => ({ p: `${s.id}-p${p}`, g: 0, e: 0 })) })) as unknown as SchattenTeam[];
const paare = Array.from({ length: KLUBS / 2 }, (_, i) => ({ a: `k${2 * i}`, b: `k${2 * i + 1}` }));
const welt = { version: 1, teams } as unknown as SchattenWeltDaten;

function saisonRechnen(mitVerletzungen: boolean) {
  let stand = welt;
  const jeSpieltag: number[] = [];
  for (let spieltag = 1; spieltag <= 20; spieltag += 1) {
    const eingabe: WertungEingabe = {
      welt: stand,
      stamm,
      saison: 1,
      plan: { spieltag, disziplinen: [{ id: "a", slots: 6, siegPunkte: 3 }, { id: "b", slots: 2, siegPunkte: 2 }] },
      eignung: (id) => 40 + (id.length % 7) * 5,
      anker: () => null,
      paarungen: new Map([["AUR-1", paare]]),
      seed: "test",
      ...(mitVerletzungen ? { verletzungen: { spieltage: 20 } } : {}),
    };
    const vorher = stand.wertung?.verletzungen?.length ?? 0;
    stand = rechneSchattenSpieltag(eingabe);
    jeSpieltag.push((stand.wertung?.verletzungen?.length ?? 0) - vorher);
  }
  return { stand, jeSpieltag };
}

describe("Verletzungen im Ausland", () => {
  it("ohne Regel verletzt sich niemand und der Spielstand trägt kein Feld", () => {
    const { stand } = saisonRechnen(false);
    expect(stand.wertung).not.toHaveProperty("verletzungen");
    expect(leereWertung(2, KLUBS)).not.toHaveProperty("verletzungen");
  });

  it("je Klub und Saison rund sieben Verletzungen, hinten mehr als vorne", () => {
    const { stand, jeSpieltag } = saisonRechnen(true);
    const jeKlub = stand.wertung!.verletzungen!.length / KLUBS;
    expect(jeKlub).toBeGreaterThan(5.5);
    expect(jeKlub).toBeLessThan(8.5);
    const summe = (a: number[]) => a.reduce((s, x) => s + x, 0);
    expect(summe(jeSpieltag.slice(15))).toBeGreaterThan(summe(jeSpieltag.slice(0, 5)) * 1.5);
    expect(auslandsVerletzungsRisiko(1, 20)).toBeCloseTo(0.02, 6);
    expect(auslandsVerletzungsRisiko(20, 20)).toBeCloseTo(0.07, 6);
  });

  it("wer sich verletzt, fehlt genau am nächsten Spieltag in der Wertung", () => {
    const { stand } = saisonRechnen(true);
    const liste = stand.wertung!.verletzungen!;
    for (const [id, spieltag] of liste) {
      expect(auslandsAusfaelle(stand.wertung, spieltag + 1).has(id)).toBe(true);
      expect(liste.some((v) => v[0] === id && v[1] === spieltag + 1)).toBe(false);
    }
    const [id, spieltag] = liste[0]!;
    expect(auslandsVerletzungAm(stand.wertung, id, 1, spieltag + 1)).not.toBeNull();
    expect(auslandsVerletzungAm(stand.wertung, id, 1, spieltag + 2)).toBeNull();
    expect(auslandsVerletzungAm(stand.wertung, id, 2, spieltag + 1)).toBeNull();
  });

  it("echte Verletzungen: längere Pausen mit Diagnose, nur wenn verlangt, niemand verletzt sich doppelt", () => {
    let stand = welt;
    for (let spieltag = 1; spieltag <= 20; spieltag += 1) {
      stand = rechneSchattenSpieltag({
        welt: stand,
        stamm,
        saison: 1,
        plan: { spieltag, disziplinen: [{ id: "tdm", slots: 6, siegPunkte: 3 }, { id: "basketball", slots: 5, siegPunkte: 3 }] },
        eignung: (id) => 40 + (id.length % 7) * 5,
        anker: () => null,
        paarungen: new Map([["AUR-1", paare]]),
        seed: "test",
        verletzungen: { spieltage: 20, echte: () => ({ health: 50, alter: 25 }) },
      });
    }
    const liste = stand.wertung!.verletzungen!;
    const echte = liste.filter((v) => v[3]);
    expect(echte.length).toBeGreaterThan(0);
    expect(Math.max(...echte.map((v) => v[2]))).toBeGreaterThanOrEqual(4);
    for (const [id, spieltag, dauer] of liste) {
      expect(liste.some((v) => v[0] === id && v[1] > spieltag && v[1] <= spieltag + dauer)).toBe(false);
    }
  });

  it("ein Klub ohne genug Gesunde stellt Aushilfen und bleibt vollzählig", () => {
    const team = teams[0]!;
    const ausfaelle = new Set(team.spieler.slice(0, 5).map((v) => v.p));
    const auf = stelleAuf(team, [{ id: "a", slots: 6, siegPunkte: 3 }, { id: "b", slots: 5, siegPunkte: 3 }], () => 60, () => () => 0.5, ausfaelle);
    expect(auf.map((l) => l.length)).toEqual([6, 5]);
    const aushilfen = auf.flat().filter((e) => !e.spieler);
    expect(aushilfen).toHaveLength(4);
    expect(aushilfen[0]!.leistung).toBeLessThan(auf[0]![0]!.leistung);
    expect(auf.flat().some((e) => ausfaelle.has(e.spieler))).toBe(false);
  });
});

describe("Verletzt aus dem Ausland zu uns gewechselt", () => {
  it("die Pause gilt auch im neuen Kader, bis sie um ist", () => {
    const gameState = {
      season: { id: "season-1", matchdayIds: ["m1", "m2", "m3", "m4"] },
      seasonState: { seasonId: "season-1" },
      rosters: [{ teamId: "t1", playerId: "neu" }],
      players: [],
      schattenWelt: { wertung: { saison: 1, bisSpieltag: 1, verletzungen: [["neu", 1, 2, "Muskelfaserriss"]] } },
    } as unknown as GameState;
    expect(getPlayerAvailabilityView(gameState, "neu", "t1", "m2").isUnavailable).toBe(true);
    expect(getPlayerAvailabilityView(gameState, "neu", "t1", "m3").isUnavailable).toBe(true);
    expect(getPlayerAvailabilityView(gameState, "neu", "t1", "m4").isUnavailable).toBe(false);
  });
});
