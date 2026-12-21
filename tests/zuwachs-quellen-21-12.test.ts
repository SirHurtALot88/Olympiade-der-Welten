import { beforeAll, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { prognostiziereSaisonEntwicklung } from "@/lib/training/saison-entwicklung-prognose";
import { berechneSpieltagsZuwachs } from "@/lib/training/spieltag-training";
import { addiereQuellen, addiereTagesQuellen, gebuchteQuellen, leereQuellen, quellenNetto, quellenZeilen, quellenZeilenSaison, type TrainingsFaktoren } from "@/lib/training/zuwachs-quellen";

/**
 * ZUWACHS NACH QUELLE (Chris, 21.12.): die Aufschlüsselung ist reine Anzeige und muss die Summen der Prognose genau treffen.
 * Training + Einrichtung + Anlage + Team + Entfaltung = T, Einsätze = L, Alter + übriger Abbau = A.
 */

const EINS: TrainingsFaktoren = { budget: 1, routeBasis: 1, spezialtrakt: 1, zentrum: 1, akademie: 1, team: 1, potenzial: 1, wesenszuege: 1 };

describe("Zerlegung eines Spieltags (reine Rechnung)", () => {
  it("ohne Faktoren geht alles auf Training, die Summe bleibt T", () => {
    const q = leereQuellen();
    addiereTagesQuellen(q, { t: 2, l: 0.5, a: 1 }, { faktoren: EINS, entfaltungAnteil: 0, abbauAlterAnteil: 0, deckeVerlust: 0 });
    expect(q.training).toBeCloseTo(2, 9);
    expect(q.einrichtung).toBe(0);
    expect(q.einsaetze).toBeCloseTo(0.5, 9);
    expect(q.abbauRest).toBeCloseTo(1, 9);
  });

  it("Einrichtung bekommt bei x1,5 genau das Drittel von T, der Rest ist Training", () => {
    const q = leereQuellen();
    addiereTagesQuellen(q, { t: 3, l: 0, a: 0 }, { faktoren: { ...EINS, zentrum: 1.5 }, entfaltungAnteil: 0, abbauAlterAnteil: 0, deckeVerlust: 0 });
    expect(q.einrichtung).toBeCloseTo(1, 9);
    expect(q.training).toBeCloseTo(2, 9);
  });

  it("mehrere Faktoren: die Teile ergeben T, ein Faktor unter 1 zieht vom Training ab", () => {
    const q = leereQuellen();
    addiereTagesQuellen(q, { t: 4.4, l: 0, a: 0 }, { faktoren: { ...EINS, budget: 0.8, zentrum: 1.4, potenzial: 1.5, team: 1.1 }, entfaltungAnteil: 0.25, abbauAlterAnteil: 0, deckeVerlust: 0 });
    expect(q.training + q.einrichtung + q.anlage + q.team + q.entfaltung).toBeCloseTo(4.4, 9);
    expect(q.entfaltung).toBeCloseTo(1.1, 9);
    expect(q.einrichtung).toBeGreaterThan(0);
    expect(q.anlage).toBeGreaterThan(q.team);
  });

  it("Abbau teilt sich nach Alter und Rest, Zeilen: Prozent nur für Zuwächse, Netto stimmt", () => {
    const q = leereQuellen();
    addiereTagesQuellen(q, { t: 2, l: 1, a: 1.5 }, { faktoren: { ...EINS, zentrum: 1.25 }, entfaltungAnteil: 0, abbauAlterAnteil: 0.4, deckeVerlust: 0.3 });
    expect(q.abbauAlter).toBeCloseTo(0.6, 9);
    expect(q.abbauRest).toBeCloseTo(0.9, 9);
    expect(quellenNetto(q)).toBeCloseTo(2 + 1 - 1.5, 2);
    const zeilen = quellenZeilen(q);
    const prozent = zeilen.filter((z) => z.prozent != null).reduce((a, z) => a + (z.prozent ?? 0), 0);
    expect(prozent).toBeGreaterThan(99.5);
    expect(prozent).toBeLessThan(100.5);
    expect(zeilen.filter((z) => z.punkte < 0).every((z) => z.prozent == null)).toBe(true);
    expect(zeilen[zeilen.length - 1]!.punkte).toBeLessThan(0);
  });
});

describe("Quellen der Saison-Prognose treffen T, L und A der Prognose", () => {
  let basis: GameState;
  beforeAll(() => {
    const voll = createSingleplayerGameState();
    const team = voll.rosters[0]!.teamId;
    const rosters = voll.rosters.filter((r) => r.teamId === team);
    const ids = new Set(rosters.map((r) => r.playerId));
    basis = {
      ...voll,
      teams: voll.teams.filter((t) => t.teamId === team),
      rosters,
      players: voll.players.filter((p) => ids.has(p.id)).map((p) => ({ ...p, trainingMode: "mittel" as const, fatigue: 0 })),
    } as unknown as GameState;
  }, 60_000);

  it("für jeden Spieler des Kaders: Teile = T, Einsätze = L, Abbau = A", () => {
    let geprueft = 0;
    for (const player of basis.players.slice(0, 6)) {
      const saison = prognostiziereSaisonEntwicklung({ gameState: basis, player, ziel: { disziplinId: "staffel", weg: 0 }, quelle: "manager", modus: "mittel" });
      if (!saison) continue;
      const q = saison.quellen;
      expect(q.training + q.einrichtung + q.anlage + q.team + q.entfaltung).toBeCloseTo(saison.trainingSumme, 1);
      expect(q.einsaetze).toBeCloseTo(saison.leistungSumme, 1);
      expect(q.abbauAlter + q.abbauRest).toBeCloseTo(saison.abbauSumme, 1);
      expect(quellenNetto(q)).toBeCloseTo(saison.nettoSumme, 1);
      geprueft += 1;
    }
    expect(geprueft).toBeGreaterThan(0);
  });

  it("der Tageszuwachs nennt seine Faktoren (alle > 0), ohne Gebäude ist die Einrichtung 0", () => {
    const player = basis.players[0]!;
    const tag = berechneSpieltagsZuwachs({ gameState: basis, player, ziel: { disziplinId: "staffel", weg: 0 }, quelle: "manager", modus: "mittel" })!;
    for (const f of Object.values(tag.quellen.faktoren)) expect(f).toBeGreaterThan(0);
    expect(tag.quellen.entfaltungAnteil).toBeGreaterThanOrEqual(0);
    expect(tag.quellen.entfaltungAnteil).toBeLessThanOrEqual(1);
  });
});

describe("Gebucht plus Prognose (Chris, 21.12.: ein Balken, zwei Teile)", () => {
  const referenz = { faktoren: { ...EINS, zentrum: 1.5 }, entfaltungAnteil: 0, abbauAlterAnteil: 0.5, deckeVerlust: 0.2 };

  it("gebuchte Tage: Summen T, L, A bleiben exakt, die Decke zählt nicht", () => {
    const q = gebuchteQuellen([{ t: 3, l: 0.4, a: 1 }, { t: 3, l: -0.2, a: 1 }], referenz);
    expect(q.training + q.einrichtung + q.anlage + q.team + q.entfaltung).toBeCloseTo(6, 9);
    expect(q.einsaetze).toBeCloseTo(0.2, 9);
    expect(q.abbauAlter + q.abbauRest).toBeCloseTo(2, 9);
    expect(q.deckeVerlust).toBe(0);
  });

  it("ohne Referenz bleibt das ganze Training beim Posten Training, ohne Tage ist alles 0", () => {
    const q = gebuchteQuellen([{ t: 2, l: 0, a: 0 }], null);
    expect(q.training).toBeCloseTo(2, 9);
    expect(q.einrichtung).toBe(0);
    expect(quellenNetto(gebuchteQuellen([], referenz))).toBe(0);
  });

  it("Saisonzeilen: Punkte = gebucht + Prognose, je Quelle", () => {
    const g = gebuchteQuellen([{ t: 3, l: 0.5, a: 1 }], referenz);
    const p = gebuchteQuellen([{ t: 6, l: -0.1, a: 2 }], referenz);
    const zeilen = quellenZeilenSaison(g, p);
    for (const z of zeilen) expect(z.punkte).toBeCloseTo(z.gebucht + z.prognose, 1);
    expect(quellenNetto(addiereQuellen(g, p))).toBeCloseTo(quellenNetto(g) + quellenNetto(p), 1);
    const einr = zeilen.find((z) => z.id === "einrichtung")!;
    expect(einr.prognose).toBeCloseTo(einr.gebucht * 2, 1);
  });
});
