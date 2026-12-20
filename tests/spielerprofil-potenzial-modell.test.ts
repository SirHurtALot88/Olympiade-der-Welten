import { describe, expect, it } from "vitest";

import {
  baueBereichsPotenzial,
  baueOvrKennlinie,
  potenzialAufOvrSkala,
  type DeckeZeile,
} from "@/lib/foundation/spielerprofil-potenzial-modell";

/** Fähigkeit 30..80 in 1er-Schritten, OVR als Quadratwurzel-Verteilung 0..100 über dieselben Spieler (wie `ovrNormalized`). */
function feld() {
  const ca = Array.from({ length: 51 }, (_, i) => 30 + i);
  const ovr = ca.map((c) => Math.sqrt((c - 30) / 50) * 100);
  return { ca, ovr };
}

describe("Potenzial auf der Skala der Stärke", () => {
  it("legt die Fähigkeit nach Rang auf die OVR-Skala", () => {
    const { ca, ovr } = feld();
    const k = baueOvrKennlinie(ca, ovr)!;
    expect(k.vonFaehigkeit(30)).toBeCloseTo(0, 5);
    expect(k.vonFaehigkeit(80)).toBeCloseTo(100, 5);
    expect(k.vonFaehigkeit(55)).toBeCloseTo(Math.sqrt(0.5) * 100, 3);
  });

  it("Potenzial-Gleichwert über der Stärke gibt Luft, auch wenn die rohe Potenzialzahl unter der Stärke liegt", () => {
    const { ca, ovr } = feld();
    const k = baueOvrKennlinie(ca, ovr)!;
    // Stärke 60, Fähigkeit 45, rohes Potenzial 78 (< 84 der Stärke eines Topspielers, aber auf der OVR-Skala weit über 60).
    const r = potenzialAufOvrSkala({ ovr: 60, faehigkeit: 45, potenzial: 78, kennlinie: k })!;
    expect(r.gleichwert).toBeCloseTo(Math.sqrt(48 / 50) * 100, 3);
    expect(r.luft).toBeCloseTo(r.gleichwert - 60, 5);
    expect(r.luft).toBeGreaterThan(0);
  });

  it("Stärke schon über dem Potenzial-Gleichwert (heiße Form): keine Luft, aber der Gleichwert bleibt sichtbar", () => {
    const { ca, ovr } = feld();
    const k = baueOvrKennlinie(ca, ovr)!;
    const r = potenzialAufOvrSkala({ ovr: 95, faehigkeit: 45, potenzial: 62, kennlinie: k })!;
    expect(r.luft).toBe(0);
    expect(r.gleichwert).toBeLessThan(95);
  });

  it("das Potenzial zählt nie unter der Fähigkeit", () => {
    const { ca, ovr } = feld();
    const k = baueOvrKennlinie(ca, ovr)!;
    const r = potenzialAufOvrSkala({ ovr: 10, faehigkeit: 60, potenzial: 50, kennlinie: k })!;
    expect(r.gleichwert).toBeCloseTo(k.vonFaehigkeit(60), 5);
  });

  it("deckelt oben nicht hart: über dem besten Wert des Felds wird weitergerechnet", () => {
    const { ca, ovr } = feld();
    const k = baueOvrKennlinie(ca, ovr)!;
    expect(k.vonFaehigkeit(90)).toBeGreaterThan(100);
  });

  it("ohne Kennlinie oder Quelle gibt es nichts", () => {
    const { ca, ovr } = feld();
    const k = baueOvrKennlinie(ca, ovr)!;
    expect(potenzialAufOvrSkala({ ovr: 70, faehigkeit: 60, potenzial: 80, kennlinie: null })).toBeNull();
    expect(potenzialAufOvrSkala({ ovr: null, faehigkeit: 60, potenzial: 80, kennlinie: k })).toBeNull();
    expect(potenzialAufOvrSkala({ ovr: 70, faehigkeit: 60, potenzial: null, kennlinie: k })).toBeNull();
    expect(baueOvrKennlinie([50], [50])).toBeNull();
  });
});

describe("Potenzial je Bereich", () => {
  const zeile = (attribute: string, current: number, ceiling: number, min = ceiling, max = ceiling): DeckeZeile => ({
    attribute,
    current,
    ceiling,
    ceilingMin: min,
    ceilingMax: max,
    ceilingRevealed: min === max,
  });
  const alle: DeckeZeile[] = [
    zeile("power", 30, 60),
    zeile("health", 40, 60),
    zeile("stamina", 35, 60),
    zeile("speed", 50, 80),
    zeile("dexterity", 48, 80),
    zeile("awareness", 49, 80),
    zeile("intelligence", 40, 70),
    zeile("will", 40, 70),
    zeile("determination", 40, 70),
    zeile("charisma", 30, 50),
    zeile("spirit", 30, 50),
    zeile("torment", 30, 50),
  ];

  it("mittelt die Decken je Bereich wie das Profil gruppiert (heute bis maximal)", () => {
    const r = baueBereichsPotenzial(alle);
    expect(r.map((b) => b.label)).toEqual(["POW", "SPE", "MEN", "SOC"]);
    // POW = Power, Health, Determination; SPE = Stamina, Speed, Dexterity.
    expect(r[0]).toMatchObject({ max: (60 + 60 + 70) / 3, maxBis: null });
    expect(r[1]).toMatchObject({ max: (60 + 80 + 80) / 3 });
  });

  it("nimmt als „heute“ den Bereichswert des Profils, wenn er da ist", () => {
    const r = baueBereichsPotenzial(alle, { pow: 35.4, spe: 48.7 });
    expect(r[0]!.heute).toBeCloseTo(35.4, 5);
    expect(r[1]!.heute).toBeCloseTo(48.7, 5);
    expect(r[2]!.heute).toBeCloseTo((49 + 40 + 40) / 3, 5);
  });

  it("zeigt bei noch verdeckter Decke Untergrenze und Obergrenze", () => {
    const verdeckt = alle.map((z) => (z.attribute === "power" ? zeile("power", 30, 60, 54, 66) : z));
    const pow = baueBereichsPotenzial(verdeckt)[0]!;
    expect(pow.max).toBeCloseTo((54 + 60 + 70) / 3, 5);
    expect(pow.maxBis).toBeCloseTo((66 + 60 + 70) / 3, 5);
  });

  it("der Höchstwert liegt nie unter dem heutigen Wert; ohne Zeilen gibt es nichts", () => {
    const r = baueBereichsPotenzial(alle.map((z) => (z.attribute === "charisma" ? zeile("charisma", 70, 50) : z)));
    expect(r[3]!.max!).toBeGreaterThanOrEqual(r[3]!.heute!);
    expect(baueBereichsPotenzial([])).toEqual([]);
    expect(baueBereichsPotenzial(null)).toEqual([]);
  });
});
