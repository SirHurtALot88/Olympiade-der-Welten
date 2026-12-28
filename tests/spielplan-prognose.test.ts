/**
 * SPIELPLAN-PROGNOSE (17.12.) — Wächter der reinen Anzeige-Rechnung (`lib/foundation/spielplan-prognose.ts`): Forecast-Regel (besserer
 * Kaderstärke-Rang gewinnt, höchstens 2 Ränge Abstand = Remis, Drei-Punkte-Sieg in 5er/6er-Disziplinen), „Was auf dem Spiel steht“ (Platz-Spanne
 * je möglicher Punktzahl), Tabelle nach einem Spieltag, Form, Begegnung.
 */
import { describe, expect, it } from "vitest";

import type { SpielplanModell, SpPaarung, SpTag, SpTeam } from "@/lib/foundation/spielplan-modell";
import { begegnung, erwartungDuell, erwartungPod, erwartungTag, fensterUmTeam, formVor, prognoseEnde, siegChance, stakeFuerTag, tabelleNach } from "@/lib/foundation/spielplan-prognose";

const team = (id: string, punkte: number, rang: number): SpTeam => ({ teamId: id, name: `Team ${id}`, kuerzel: id, logoSrc: null, initials: id, liga: 2, mensch: false, tabellenRang: rang, tabellenPunkte: punkte });
const slot = (i: 0 | 1, disziplinId: string, siegPunkte: number, pod = false) => ({ slot: i, disziplinId, name: disziplinId, siegPunkte, pod, spieler: siegPunkte === 3 ? 6 : 2 }) as unknown as SpTag["slots"][0];
const paarung = (heim: string, gast: string): SpPaarung => ({ id: `${heim}-${gast}`, liga: 2, heim, gast, slots: [null, null], istRueckspiel: false, hinspielNr: null });

function modell(): SpielplanModell {
  const teams = [team("A", 10, 1), team("B", 9, 2), team("C", 8, 3), team("D", 7, 4)];
  const tag = (nr: number, gewertet: boolean, paarungen: SpPaarung[], slots: SpTag["slots"]): SpTag => ({ nr, matchdayId: `m${nr}`, gewertet, slotGewertet: [gewertet, gewertet], aktuell: !gewertet && nr === 2, slots, paarungen, pods: [] });
  const s2: SpTag["slots"] = [slot(0, "d1", 2), slot(1, "d2", 3)];
  const tage = [tag(1, true, [paarung("A", "B"), paarung("C", "D")], s2), tag(2, false, [paarung("A", "B"), paarung("C", "D")], s2)];
  const weg = (nr: number, punkte: number | null) => ({ nr, heim: true, gegnerId: null, nurGruppen: false, seiten: [], punkte, punkteNach: null, istRueckspiel: false, hinspielNr: null });
  return {
    anzahlTage: 2,
    tage,
    teams,
    teamVon: new Map(teams.map((t) => [t.teamId, t])),
    wege: new Map([["A", [weg(1, 4), weg(2, null)]], ["B", [weg(1, 0), weg(2, null)]], ["C", [weg(1, 2), weg(2, null)]], ["D", [weg(1, 2), weg(2, null)]]]),
    rangStaerke: { d1: { A: 1, B: 6, C: 3, D: 4 }, d2: { A: 2, B: 3, C: 5, D: 9 } },
  } as unknown as SpielplanModell;
}

describe("Forecast-Regel", () => {
  it("besserer Rang gewinnt, höchstens 2 Ränge Abstand ist Remis, 5er/6er-Sieg bringt 3", () => {
    expect(erwartungDuell(1, 6, 2)).toEqual({ punkte: 2, urteil: "sieg" });
    expect(erwartungDuell(1, 3, 2)).toEqual({ punkte: 1, urteil: "knapp" });
    expect(erwartungDuell(6, 1, 3)).toEqual({ punkte: 0, urteil: "nieder" });
    expect(erwartungDuell(1, 9, 3)).toEqual({ punkte: 3, urteil: "sieg" });
    expect(erwartungDuell(undefined, 3, 2).punkte).toBe(1);
  });
  it("Vierergruppe: Platz nach der Reihenfolge der Ränge, 2-1-0-0", () => {
    expect(erwartungPod(2, [5, 8, 9])).toEqual({ punkte: 2, platz: 1 });
    expect(erwartungPod(5, [2, 8, 9])).toEqual({ punkte: 1, platz: 2 });
    expect(erwartungPod(9, [2, 5, 8])).toEqual({ punkte: 0, platz: 4 });
  });
  it("die Siegchance steigt mit dem Rang-Abstand, der Favorit gewinnt nicht sicher", () => {
    expect(siegChance(3, 3)).toBe(0.5);
    expect(siegChance(1, 6)).toBeCloseTo(0.73, 2);
    expect(siegChance(1, 6) + siegChance(6, 1)).toBeCloseTo(1, 10);
    expect(siegChance(1, 20)).toBeLessThan(1);
  });
  it("Tag und Saisonende: Endstand aus Punkten heute plus erwartet, mit bisheriger Ausbeute", () => {
    const m = modell();
    // A: 0,73 x 2 in d1, 0,55 x 3 in d2, dazu ein Neuntel von dem, was A am ersten Tag ueber der Erwartung lag (4 statt 3,11).
    expect(erwartungTag(m, "A", 2)?.punkte).toBe(3.2);
    // B hat am ersten Tag nichts geholt und wird darunter eingeschaetzt.
    expect(erwartungTag(m, "B", 2)!.punkte).toBeLessThan(siegChance(6, 1) * 2 + siegChance(3, 2) * 3);
    const { ende, platz } = prognoseEnde(m, 2);
    expect(ende.get("A")).toBe(13);
    expect(platz.get("A")).toBe(1);
  });
});

describe("Was auf dem Spiel steht", () => {
  it("jede mögliche Punktzahl von 0 bis 5 (2 + 3 Punkte) mit bester und schlechtester Lage", () => {
    const zeilen = stakeFuerTag(modell(), 2, "A", 2);
    expect(zeilen.map((z) => z.punkte)).toEqual([5, 4, 3, 2, 1, 0]);
    expect(zeilen[0]).toMatchObject({ gesamt: 15, von: 1, bis: 1 });
    // 0 Punkte: A bleibt bei 10, B bekommt dann 5 Punkte (= 14, sicher vorbei), C und D können beide auf 10 oder mehr kommen
    expect(zeilen[5]).toMatchObject({ gesamt: 10, von: 2, bis: 4 });
    for (const z of zeilen) expect(z.von).toBeLessThanOrEqual(z.bis);
  });
});

describe("Tabelle, Form, Begegnung", () => {
  it("Tabelle nach Spieltag 1 mit Bewegung, Fenster um das Team, Form vor Spieltag 2", () => {
    const m = modell();
    const t = tabelleNach(m, 2, 1);
    expect(t.map((z) => z.team.teamId)).toEqual(["A", "C", "D", "B"]);
    expect(fensterUmTeam(t, "A", 3).map((z) => z.team.teamId)).toEqual(["A", "C", "D"]);
    expect(formVor(m, "A", 2)).toEqual([{ nr: 1, punkte: 4 }]);
    expect(begegnung(m, "A", 1).art).toBe("einzig");
  });
});
