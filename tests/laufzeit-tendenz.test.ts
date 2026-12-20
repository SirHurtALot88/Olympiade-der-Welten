/**
 * LAUFZEIT ALS TENDENZ (Chris 20.12.): keine harte Ablehnung mehr, Fit und Teamruf verschieben das Fenster und skalieren den Aufschlag.
 */
import { describe, expect, it } from "vitest";
import { annehmbareLaufzeiten, bewerteLaufzeit, kiBietetLaufzeit, laufzeitForderungSatz, laufzeitFenster } from "@/lib/contracts/laufzeit-forderung";
import { laufzeitAnziehung, laufzeitTendenzGrund, laufzeitTendenzInfo } from "@/lib/contracts/laufzeit-tendenz";

const STAR = { idealLength: 4, preferredMinLength: 3, preferredMaxLength: 5 };

describe("laufzeit-tendenz: Anziehung aus Fit und Teamruf", () => {
  it("neutrale Werte oder fehlende Angaben geben 0", () => {
    expect(laufzeitAnziehung({})).toBe(0);
    expect(laufzeitAnziehung({ fit: 5, ruf: 50 })).toBe(0);
    expect(laufzeitAnziehung({ fit: null, ruf: null })).toBe(0);
  });
  it("Fit zaehlt 60 %, Ruf 40 %, jeweils auf ±1 begrenzt", () => {
    expect(laufzeitAnziehung({ fit: 20, ruf: 50 })).toBeCloseTo(0.6, 3);
    expect(laufzeitAnziehung({ fit: 5, ruf: 80 })).toBeCloseTo(0.4, 3);
    expect(laufzeitAnziehung({ fit: 44, ruf: 100 })).toBe(1);
    expect(laufzeitAnziehung({ fit: -50, ruf: 0 })).toBe(-1);
  });
  it("stetig: kleiner Fit-Schritt, kleine Wirkung", () => {
    const a = laufzeitAnziehung({ fit: 10, ruf: 50 });
    const b = laufzeitAnziehung({ fit: 11, ruf: 50 });
    expect(Math.abs(b - a)).toBeLessThan(0.05);
  });
  it("Info: Faktor 0,5 bis 1,5, Verschiebung ab ±0,5", () => {
    expect(laufzeitTendenzInfo(1)).toMatchObject({ aufschlagFaktor: 0.5, mindestMinus: 1, wunschMinus: 0 });
    expect(laufzeitTendenzInfo(-1)).toMatchObject({ aufschlagFaktor: 1.5, mindestMinus: 0, wunschMinus: 1 });
    expect(laufzeitTendenzInfo(0.49)).toMatchObject({ mindestMinus: 0, wunschMinus: 0 });
    expect(laufzeitTendenzInfo(0)).toMatchObject({ aufschlagFaktor: 1 });
  });
  it("Grund nur bei spuerbarer Lage", () => {
    expect(laufzeitTendenzGrund(laufzeitTendenzInfo(0))).toBeNull();
    expect(laufzeitTendenzGrund(laufzeitTendenzInfo(1))).toMatch(/kürzer/);
    expect(laufzeitTendenzGrund(laufzeitTendenzInfo(-1))).toMatch(/nicht lange/);
  });
});

describe("laufzeit-tendenz: Fenster und Aufschlag", () => {
  it("ohne Tendenz bleibt alles wie bisher: zwei Saisons unter Mindest = Ablehnung", () => {
    const f = laufzeitFenster(STAR, 0.5);
    expect(f.tendenz).toBeUndefined();
    expect(bewerteLaufzeit(f, 1).abgelehnt).toBe(true);
    expect(bewerteLaufzeit(f, 2).abgelehnt).toBe(false);
  });
  it("mit Tendenz nie eine harte Ablehnung, der Preis steigt je Saison darunter", () => {
    const f = laufzeitFenster({ idealLength: 5, preferredMinLength: 4, preferredMaxLength: 5 }, 0.5, laufzeitTendenzInfo(0));
    const p = (l: number) => bewerteLaufzeit(f, l);
    expect(p(1).abgelehnt).toBe(false);
    expect(p(3).unter).toBe(1);
    expect(p(2).aufschlagPct).toBeCloseTo(2 * p(3).aufschlagPct, 4);
    expect(p(1).aufschlagPct).toBeCloseTo(3 * p(3).aufschlagPct, 4);
    expect(p(4).aufschlagPct).toBe(0);
    expect(annehmbareLaufzeiten(f)).not.toContain(1); // die KI bietet weiter nur hoechstens eine Saison darunter an
    expect(kiBietetLaufzeit(f, 3)).toBe(true);
  });
  it("cooles Team: halber Aufschlag und Mindest eine Saison tiefer; stures Umfeld: anderthalbfach und kuerzerer Wunsch", () => {
    const neutral = laufzeitFenster(STAR, 0.5, laufzeitTendenzInfo(0));
    const cool = laufzeitFenster(STAR, 0.5, laufzeitTendenzInfo(1));
    const stur = laufzeitFenster(STAR, 0.5, laufzeitTendenzInfo(-1));
    expect(neutral.mindest).toBe(3);
    expect(cool.mindest).toBe(2);
    expect(stur.wunsch).toBe(neutral.wunsch - 1);
    expect(stur.hoechst).toBe(neutral.hoechst - 1);
    // gleiche Laufzeit 1: das coole Team zahlt am wenigsten, das sture am meisten
    const preis = (f: ReturnType<typeof laufzeitFenster>) => bewerteLaufzeit(f, 1).aufschlagPct;
    expect(preis(cool)).toBeLessThan(preis(neutral));
    expect(preis(neutral)).toBeLessThan(preis(stur));
  });
  it("Wunsch bleibt im Fenster, Untergrenze 1 Saison", () => {
    const f = laufzeitFenster({ idealLength: 1, preferredMinLength: 1, preferredMaxLength: 2 }, 0.5, laufzeitTendenzInfo(-1));
    expect(f.wunsch).toBe(1);
    expect(f.mindest).toBe(1);
    expect(f.hoechst).toBeGreaterThanOrEqual(f.wunsch);
  });
  it("Satz ohne „oder geht“, mit Grund", () => {
    const f = laufzeitFenster(STAR, 0.5, laufzeitTendenzInfo(1));
    const satz = laufzeitForderungSatz(bewerteLaufzeit(f, 1));
    expect(satz).not.toMatch(/oder geht/);
    expect(satz).toMatch(/\+\d+ %/);
    expect(satz).toMatch(/kürzer/);
  });
});
