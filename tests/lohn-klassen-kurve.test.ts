import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  gehaltskurveFaktorFuer,
  gehaltskurveStatusFaktor,
  gehaltskurveStuetzenFuer,
  lohnKlasseVonPerzentil,
  lohnKlassenNachziehen,
  lohnKlassenRelativFuer,
  lohnNiveauStart,
  lohnNiveauStuetzen,
  lohnNiveauVon,
  LOHN_KLASSEN,
} from "@/lib/contracts/gehaltskurve";
import { marktgehaltSpanneFuer } from "@/lib/contracts/gehalts-markt";
import { stempleGehaltskurve } from "@/lib/resolve/gehaltskurve";
import { stempleLohnKlassenNeuesSpiel } from "@/lib/resolve/lohn-klassen";
import { gehaltZiel, mitLohnKurve } from "@/lib/schatten/schatten-kern";
import { mitLohnKlassen } from "@/lib/schatten/schatten-lohn";
import { aktualisiereLohnKlassen, arbeitgeberDruck } from "@/lib/contracts/lohn-klassen-spielstand";

const mittel = (n: readonly number[]) => n.reduce((a, b) => a + b, 0) / n.length;

describe("lohnklassen: Rechnung", () => {
  it("Start = heutige Kurve an den vier Stuetzen, Mittel 1, aufsteigend", () => {
    const n = lohnNiveauStart();
    expect(mittel(n)).toBeCloseTo(1, 9);
    expect(n[0]).toBeLessThan(n[1]);
    expect(n[1]).toBeLessThan(n[2]);
    expect(n[2]).toBeLessThan(n[3]);
    // Verhaeltnis wie die feste Kurve an den Stuetzen
    expect(n[3] / n[0]).toBeCloseTo(gehaltskurveStatusFaktor(0.875) / gehaltskurveStatusFaktor(0.125), 9);
  });

  it("Klassen nach Perzentil: viermal 25 %", () => {
    expect([0, 0.2, 0.25, 0.49, 0.5, 0.74, 0.75, 0.99, 1].map(lohnKlasseVonPerzentil)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 3]);
  });

  it("Nachziehen: ohne Druckunterschied bleibt nur die weiche Bremse, Mittel bleibt 1", () => {
    const start = lohnNiveauStart();
    const neu = lohnKlassenNachziehen(start, [0, 0, 0, 0], [10, 10, 10, 10]);
    expect(mittel(neu)).toBeCloseTo(1, 9);
    // die Bremse zieht Richtung Mitte: Abstand zur 1 wird kleiner
    expect(Math.abs(neu[0] - 1)).toBeLessThan(Math.abs(start[0] - 1));
    expect(Math.abs(neu[3] - 1)).toBeLessThan(Math.abs(start[3] - 1));
  });

  it("Nachziehen: bewegt sich je Saison hoechstens um Schritt und Bremse (kein Sprung), Druck senkt, Geld uebrig hebt", () => {
    const start: [number, number, number, number] = [1, 1, 1, 1];
    // Klasse 3 (stark) mit viel Druck (Arbeitgeber zahlen zu viel), Klasse 0 mit Geld uebrig
    const neu = lohnKlassenNachziehen(start, [-10, 0, 0, 10], [10, 10, 10, 10]);
    expect(neu[3]).toBeLessThan(neu[2]);
    expect(neu[0]).toBeGreaterThan(neu[1]);
    for (let k = 0; k < 4; k++) expect(Math.abs(neu[k]! / start[k]! - 1)).toBeLessThan(LOHN_KLASSEN.schritt + LOHN_KLASSEN.feder + 0.02);
    expect(mittel(neu)).toBeCloseTo(1, 9);
  });

  it("Nachziehen: ein Dauerdruck kennt keine harte Wand (nie 0), und jede Saison ist ein kleiner Schritt (hoechstens etwa 5 % gegen die Mitte)", () => {
    let n: [number, number, number, number] = [1, 1, 1, 1];
    for (let i = 0; i < 200; i++) {
      const naechste = lohnKlassenNachziehen(n, [0, 0, 0, 10], [10, 10, 10, 10]);
      // 4 % Schritt, danach Rueckfuehrung auf Mittel 1 (die anderen Klassen steigen mit): gegen den Vorwert hoechstens rund 5 %
      expect(naechste[3] / n[3]).toBeGreaterThan(0.94);
      expect(naechste[3]).toBeLessThanOrEqual(n[3] + 1e-12);
      n = naechste;
    }
    expect(n.every((x) => x > 0 && Number.isFinite(x))).toBe(true);
    expect(mittel(n)).toBeCloseTo(1, 9);
  });

  it("Arbeitgeber-Druck: Kader unter 12 oder ueber Budget = +1, voll und Luft = −1", () => {
    expect(arbeitgeberDruck(11, 50, 100)).toBe(1);
    expect(arbeitgeberDruck(13, 105, 100)).toBe(1);
    expect(arbeitgeberDruck(13, 90, 100)).toBe(-1);
    expect(arbeitgeberDruck(13, 98, 100)).toBe(0);
  });

  it("Marktgehalt als Spanne: treu −10 %, gierig +15 %, Star bei kleinem Klub mehr; Mitte bleibt das Marktgehalt", () => {
    const s = marktgehaltSpanneFuer({ grundgehalt: 10, anspruch01: 0.5, kleinstesPrestige01: 0.9 });
    expect(s.unten).toBeCloseTo(9, 9);
    expect(s.mitte).toBe(10);
    expect(s.oben).toBeCloseTo(11.5, 9);
    const star = marktgehaltSpanneFuer({ grundgehalt: 10, anspruch01: 0.99, kleinstesPrestige01: 0.3 });
    expect(star.oben).toBeGreaterThan(11.5);
    expect(star.unten).toBeCloseTo(9, 9);
  });
});

describe("lohnklassen: Spielstand, Stempel und Auslandswelt", () => {
  const ENV = ["OLY_LOHN_KLASSEN", "NEXT_PUBLIC_OLY_LOHN_KLASSEN", "OLY_GEHALTSKURVE", "NEXT_PUBLIC_OLY_GEHALTSKURVE"] as const;
  const gemerkt: Record<string, string | undefined> = {};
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

  const spieler = (id: string, mw: number) => ({ id, marketValue: mw, displayMarketValue: mw, salaryDemand: mw * 0.3, displaySalary: mw * 0.3 }) as never;
  const basis = () =>
    ({
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
      seasonState: { seasonId: "season-1", matchdayResults: [] },
      players: Array.from({ length: 80 }, (_, i) => spieler(`p${i}`, 10 + i)),
      teams: [],
      rosters: [],
    }) as never as { players: never[]; seasonState: Record<string, unknown>; season: { id: string } };

  it("alt (Standard fuer laufende Staende): Kurve wie bisher, Auslandsfaktor null", () => {
    process.env.OLY_GEHALTSKURVE = "neu";
    const gs = stempleGehaltskurve(basis()) as never as ReturnType<typeof basis>;
    expect(lohnKlassenRelativFuer(gs as never)).toBeNull();
    expect(gehaltskurveStuetzenFuer(gs as never)).not.toEqual(lohnNiveauStuetzen(lohnNiveauStart()));
  });

  it("neues Spiel mit Lohnklassen: Faktor folgt den Niveaus aus dem Buch; Rueckweg alt-sofort gibt die alte Kurve", () => {
    const gs = stempleLohnKlassenNeuesSpiel(basis()) as ReturnType<typeof basis>;
    const star = gs.players[79]!;
    const ersatz = gs.players[0]!;
    const vorher = gehaltskurveFaktorFuer(gs as never, star);
    expect(vorher).toBeGreaterThan(1);
    expect(gehaltskurveFaktorFuer(gs as never, ersatz)).toBeLessThan(1);
    // Buch: die starke Klasse wird billiger, die schwache teurer
    const mitBuch = { ...gs, seasonState: { ...gs.seasonState, lohnNiveau: { saison: "season-0", niveau: [1.1, 1, 1, 0.9] } } } as never as typeof gs;
    expect(lohnNiveauVon(mitBuch as never)[0]).toBe(1.1);
    expect(gehaltskurveFaktorFuer(mitBuch as never, star)).toBeLessThan(vorher);
    expect(gehaltskurveFaktorFuer(mitBuch as never, ersatz)).toBeGreaterThan(gehaltskurveFaktorFuer(gs as never, ersatz));
    process.env.OLY_LOHN_KLASSEN = "alt-sofort";
    expect(gehaltskurveFaktorFuer(mitBuch as never, star)).toBe(gehaltskurveFaktorFuer(basisOhneStempel(), star));
  });

  function basisOhneStempel() {
    const gs = basis();
    return gs as never;
  }

  it("Auslandsfaktor: beim Start 1, mit verschobenen Niveaus folgt er; gehaltZiel liest ihn nur im Fenster von mitLohnKurve", () => {
    const gs = stempleLohnKlassenNeuesSpiel(basis()) as ReturnType<typeof basis>;
    const start = lohnKlassenRelativFuer(gs as never)!;
    expect(start(50)).toBeCloseTo(1, 9);
    const mitBuch = { ...gs, seasonState: { ...gs.seasonState, lohnNiveau: { saison: "season-1", niveau: [0.7, 1, 1, 1.3] } } } as never as typeof gs;
    const jetzt = lohnKlassenRelativFuer(mitBuch as never)!;
    expect(jetzt(88)).toBeGreaterThan(1.1);
    expect(jetzt(11)).toBeLessThan(0.9);
    const ohne = gehaltZiel(88, "AUR");
    const mit = mitLohnKlassen(mitBuch as never, () => gehaltZiel(88, "AUR"));
    expect(mit / ohne).toBeCloseTo(jetzt(88), 9);
    // danach wieder wie vorher, auch nach einer Stoerung
    expect(gehaltZiel(88, "AUR")).toBe(ohne);
    expect(() => mitLohnKurve(() => 2, () => { throw new Error("x"); })).toThrow();
    expect(gehaltZiel(88, "AUR")).toBe(ohne);
  });

  it("Saisonende: einmal je Saison, nur mit Stempel; das Buch traegt die Saison", () => {
    const alt = basis() as never;
    expect(aktualisiereLohnKlassen(alt)).toBe(alt);
    const gs = stempleLohnKlassenNeuesSpiel(basis()) as never;
    const neu = aktualisiereLohnKlassen(gs);
    const buch = (neu as { seasonState: { lohnNiveau?: { saison: string; niveau: number[] } } }).seasonState.lohnNiveau!;
    expect(buch.saison).toBe("season-1");
    expect(mittel(buch.niveau)).toBeCloseTo(1, 5);
    expect(aktualisiereLohnKlassen(neu)).toBe(neu);
  });
});
