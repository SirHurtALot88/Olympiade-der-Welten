/**
 * VERLETZUNGS_FOLGEN V1: der Wurf der Einsatzverletzung (lib/verletzung/). Modelltest gegen das Rechenmodell `mc2.py`/`mc4.py`
 * (`/mnt/project-files/transferwelt/verletzung-folgeschaeden-skripte/`): gleiche Gefahr je Disziplin, gleiche Anteile der Schweren, gleiche Dauern, gleiche Mischung der Arten.
 * Rein statistisch auf der festen Saat: kein Zufall im Test, jeder Lauf liefert dieselben Zahlen.
 */
import { describe, expect, it } from "vitest";
import { ART_MISCHUNG, ARTEN, zieheArt } from "@/lib/verletzung/verletzungs-arten";
import {
  GEFAHR_STUFE_JE_DISZIPLIN,
  NEUTRAL_ALTER,
  SCHWERE,
  SCHWEREN,
  faktorAlter,
  faktorErschoepfungHaeufigkeit,
  faktorGesundheit,
  gefahrJeEinsatz,
} from "@/lib/verletzung/verletzungs-tabelle";
import { ausdauerMoment, einsatzRisiko, schwereGewichte, wuerfleEinsatzVerletzung, type EinsatzWurfEingabe } from "@/lib/verletzung/verletzungs-wurf";

function eingabe(i: number, rest: Partial<EinsatzWurfEingabe> = {}): EinsatzWurfEingabe {
  return {
    saveId: "wurf-test",
    seasonId: "season-1",
    matchdayId: `md-${(i % 10) + 1}`,
    playerId: `p-${i}`,
    seite: "d1",
    disziplinId: "tdm",
    health: 50,
    erschoepfung: 50,
    alter: NEUTRAL_ALTER,
    intensitaet: "normal",
    ...rest,
  };
}

function ziehe(n: number, rest: Partial<EinsatzWurfEingabe> = {}) {
  const treffer = [];
  for (let i = 0; i < n; i += 1) {
    const w = wuerfleEinsatzVerletzung(eingabe(i, rest));
    if (w.verletzt) treffer.push(w);
  }
  return treffer;
}

describe("Einsatzverletzung: Tabelle", () => {
  it("Anteile der Schweren ergeben 1, Dauern liegen wie im Papier, schwerer heisst laenger", () => {
    expect(SCHWEREN.reduce((s, name) => s + SCHWERE[name].anteil, 0)).toBeCloseTo(1, 10);
    expect([SCHWERE.leicht.dauerMin, SCHWERE.leicht.dauerMax]).toEqual([1, 1]);
    expect([SCHWERE.mittel.dauerMin, SCHWERE.mittel.dauerMax]).toEqual([2, 3]);
    expect([SCHWERE.schwer.dauerMin, SCHWERE.schwer.dauerMax]).toEqual([4, 8]);
    expect([SCHWERE.sehr_schwer.dauerMin, SCHWERE.sehr_schwer.dauerMax]).toEqual([9, 16]);
    expect(SCHWERE.leicht.pSchaden).toBe(0);
  });

  it("Gefahr je Disziplin: 10 / 3 / 0,2 Prozent; unbekannte Disziplin wuerfelt nie", () => {
    expect(gefahrJeEinsatz("tdm")).toBeCloseTo(0.1, 10);
    expect(gefahrJeEinsatz("basketball")).toBeCloseTo(0.03, 10);
    expect(gefahrJeEinsatz("showcase")).toBeCloseTo(0.002, 10);
    expect(gefahrJeEinsatz("gibt-es-nicht")).toBe(0);
    expect(gefahrJeEinsatz(null)).toBe(0);
    expect(Object.keys(GEFAHR_STUFE_JE_DISZIPLIN)).toHaveLength(20);
  });

  it("jede der 20 Disziplinen hat eine Mischung, deren Anteile 1 ergeben", () => {
    for (const disziplin of Object.keys(GEFAHR_STUFE_JE_DISZIPLIN)) {
      const mischung = ART_MISCHUNG[disziplin];
      expect(mischung, disziplin).toBeDefined();
      expect(mischung.reduce((s, [, anteil]) => s + anteil, 0), disziplin).toBeCloseTo(1, 10);
      for (const [art] of mischung) expect(ARTEN[art]).toBeDefined();
    }
  });

  it("neutrale Eingaben: alle Faktoren genau 1 (das Rechenmodell rechnet mit ihnen)", () => {
    expect(faktorGesundheit(50)).toBe(1);
    expect(faktorErschoepfungHaeufigkeit(50)).toBeCloseTo(1, 10);
    expect(faktorAlter(30)).toBe(1);
    expect(faktorAlter(null)).toBe(1);
    expect(faktorGesundheit(20)).toBeGreaterThan(1.4);
    expect(faktorGesundheit(80)).toBeLessThan(0.75);
    expect(faktorAlter(40)).toBeGreaterThan(faktorAlter(35));
  });
});

describe("Einsatzverletzung: Modelltest gegen mc2.py", () => {
  const N = 200_000;
  const treffer = ziehe(N);

  it("Haeufigkeit in einer hohen Disziplin: 10 Prozent je Einsatz", () => {
    const rate = treffer.length / N;
    expect(rate).toBeGreaterThan(0.097);
    expect(rate).toBeLessThan(0.103);
  });

  it("Eichung am Ziel: im echten 20-Spieltage-Plan bei neutraler Erschoepfung etwa 8,3 Einsatzverletzungen je Team und Saison", () => {
    // Plaetze je Disziplin und Seite in Saison 1 eines neuen Spiels (20 Spieltage, jede Disziplin zweimal), gelesen aus dem Spielplan.
    const plan = "climbing:5 basketball:6 breaking:4 time-trial:3 tdm:5 speed-schach:6 fechten:4 tennis:2 staffel:6 hockey:6 showcase:3 football:4 takeshis-castle:4 spurt:2 battlefield:2 mini-dm:3 eiskunstlauf:5 gewichtheben:2 i-spy:3 wettessen:5 football:2 showcase:5 eiskunstlauf:3 spurt:5 wettessen:2 mini-dm:6 battlefield:6 gewichtheben:5 breaking:3 basketball:4 takeshis-castle:6 hockey:4 i-spy:4 staffel:4 fechten:2 tennis:5 climbing:3 time-trial:6 speed-schach:3 tdm:2";
    let jeTeam = 0;
    for (const eintrag of plan.split(" ")) {
      const [id, plaetze] = eintrag.split(":");
      jeTeam += Number(plaetze) * einsatzRisiko({ disziplinId: id, erschoepfung: 50, intensitaet: "normal" });
    }
    // Neutral (Erschoepfung 50, ohne Reha) liegt ueber dem Spielwert: im Spiel sind die Spieler frischer und haben Reha, dann rund 6 je Team (240 in 40 Teams).
    expect(jeTeam).toBeGreaterThan(8);
    expect(jeTeam).toBeLessThan(8.7);
  });

  it("Anteile der Schweren: 70 / 23,5 / 5 / 1,5 Prozent", () => {
    const anteil = (name: string) => treffer.filter((w) => w.schwere === name).length / treffer.length;
    expect(Math.abs(anteil("leicht") - 0.7)).toBeLessThan(0.02);
    expect(Math.abs(anteil("mittel") - 0.235)).toBeLessThan(0.02);
    expect(Math.abs(anteil("schwer") - 0.05)).toBeLessThan(0.008);
    expect(Math.abs(anteil("sehr_schwer") - 0.015)).toBeLessThan(0.004);
  });

  it("Dauer: immer in der Spanne der Schwere, im Mittel etwa 1,8 Spieltage", () => {
    for (const w of treffer) {
      expect(w.dauer).toBeGreaterThanOrEqual(SCHWERE[w.schwere].dauerMin);
      expect(w.dauer).toBeLessThanOrEqual(SCHWERE[w.schwere].dauerMax);
    }
    const mittel = treffer.reduce((s, w) => s + w.dauer, 0) / treffer.length;
    expect(mittel).toBeGreaterThan(1.65);
    expect(mittel).toBeLessThan(1.9);
    // Alle Werte einer Spanne kommen vor (kein Klumpen).
    const sehrSchwer = new Set(treffer.filter((w) => w.schwere === "sehr_schwer").map((w) => w.dauer));
    expect(sehrSchwer.size).toBe(8);
  });

  it("Art: aus der Mischung der Disziplin, mit ihren Anteilen (Zeitfahren 40 / 30 / 30)", () => {
    const zf = ziehe(600_000, { disziplinId: "time-trial" });
    const anteil = (art: string) => zf.filter((w) => w.art === art).length / zf.length;
    expect(Math.abs(anteil("muskelriss") - 0.4)).toBeLessThan(0.03);
    expect(Math.abs(anteil("knieband") - 0.3)).toBeLessThan(0.03);
    expect(Math.abs(anteil("ruecken") - 0.3)).toBeLessThan(0.03);
    expect(zf.every((w) => w.disziplinId === "time-trial")).toBe(true);
  });

  it("Moment der Einsatzverletzung liegt in der Disziplin, nie ganz am Rand", () => {
    for (const w of treffer) {
      expect(w.moment).toBeGreaterThanOrEqual(0.1);
      expect(w.moment).toBeLessThanOrEqual(0.95);
    }
  });
});

describe("Einsatzverletzung: Faktoren verschieben, ohne zu deckeln", () => {
  const N = 150_000;
  const schwerAnteil = (rest: Partial<EinsatzWurfEingabe>) => {
    const t = ziehe(N, rest);
    return t.filter((w) => w.schwere === "schwer" || w.schwere === "sehr_schwer").length / t.length;
  };

  it("schwache Gesundheit macht schwere Stufen haeufiger, starke seltener", () => {
    const schwach = schwerAnteil({ health: 20 });
    const normal = schwerAnteil({ health: 50 });
    const stark = schwerAnteil({ health: 80 });
    expect(schwach).toBeGreaterThan(normal * 1.25);
    expect(stark).toBeLessThan(normal * 0.8);
  });

  it("hohes Alter schiebt die Schwere nach oben, Erschoepfung die Haeufigkeit und die Schwere", () => {
    expect(schwerAnteil({ alter: 38 })).toBeGreaterThan(schwerAnteil({ alter: 28 }) * 1.12);
    expect(ziehe(N, { erschoepfung: 95 }).length).toBeGreaterThan(ziehe(N, { erschoepfung: 5 }).length * 1.5);
    expect(schwerAnteil({ erschoepfung: 95 })).toBeGreaterThan(schwerAnteil({ erschoepfung: 5 }));
  });

  it("Pushen ist riskanter als Schonen; Schwere-Gewichte bleiben positiv (kein Deckel, nur Verschiebung)", () => {
    expect(einsatzRisiko({ disziplinId: "tdm", erschoepfung: 50, intensitaet: "push" })).toBeGreaterThan(einsatzRisiko({ disziplinId: "tdm", erschoepfung: 50, intensitaet: "conserve" }));
    const g = schwereGewichte({ health: 0, erschoepfung: 100, alter: 45 });
    for (const name of SCHWEREN) expect(g[name]).toBeGreaterThan(0);
    expect(g.schwer).toBeGreaterThan(SCHWERE.schwer.anteil * 3);
  });
});

describe("Einsatzverletzung: deterministisch", () => {
  it("gleiche Eingabe, gleiches Ergebnis; andere Seite oder anderer Spieler, anderer Wurf", () => {
    for (let i = 0; i < 2000; i += 1) {
      expect(wuerfleEinsatzVerletzung(eingabe(i))).toEqual(wuerfleEinsatzVerletzung(eingabe(i)));
    }
    const d1 = ziehe(20_000, { seite: "d1" });
    const d2 = ziehe(20_000, { seite: "d2" });
    expect(JSON.stringify(d1)).not.toEqual(JSON.stringify(d2));
  });

  it("ohne Disziplin oder in einer unbekannten Disziplin nie eine Verletzung", () => {
    expect(ziehe(5000, { disziplinId: null })).toHaveLength(0);
    expect(ziehe(5000, { disziplinId: "gibt-es-nicht" })).toHaveLength(0);
  });

  it("zieheArt trifft nur Arten der Disziplin und laeuft ohne Disziplin auf null", () => {
    expect(zieheArt(null, 0.5)).toBeNull();
    expect(zieheArt("gibt-es-nicht", 0.5)).toBeNull();
    expect(zieheArt("wettessen", 0)).toBe("magen");
    expect(zieheArt("wettessen", 0.999999)).toBe("trauma");
  });
});

describe("Ausdauerverletzung: Moment eher spaet", () => {
  it("rund 60 Prozent im letzten Drittel, alles innerhalb der Disziplin", () => {
    let spaet = 0;
    const N = 20_000;
    for (let i = 0; i < N; i += 1) {
      const m = ausdauerMoment({ saveId: "wurf-test", seasonId: "season-1", matchdayId: "md-1", playerId: `p-${i}` });
      expect(m).toBeGreaterThanOrEqual(0.2);
      expect(m).toBeLessThanOrEqual(0.95);
      if (m > 2 / 3) spaet += 1;
    }
    expect(spaet / N).toBeGreaterThan(0.55);
    expect(spaet / N).toBeLessThan(0.67);
  });
});
