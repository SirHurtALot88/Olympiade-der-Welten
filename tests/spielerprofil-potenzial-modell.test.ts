import { describe, expect, it } from "vitest";

import { baueBereichsPotenzial, baueStaerkePotenzial, type DeckeZeile } from "@/lib/foundation/spielerprofil-potenzial-modell";

const zeile = (attribute: string, current: number, ceiling: number, min = ceiling, max = ceiling): DeckeZeile => ({
  attribute,
  current,
  ceiling,
  ceilingMin: min,
  ceilingMax: max,
  ceilingRevealed: min === max,
});
/** POW = Power, Health, Determination; SPE = Stamina, Speed, Dexterity; MEN = Awareness, Intelligence, Will; SOC = Charisma, Spirit, Torment. */
const alle: DeckeZeile[] = [
  zeile("power", 30, 60),
  zeile("health", 40, 60),
  zeile("determination", 35, 70),
  zeile("stamina", 50, 60),
  zeile("speed", 48, 80),
  zeile("dexterity", 49, 80),
  zeile("awareness", 40, 70),
  zeile("intelligence", 40, 70),
  zeile("will", 40, 70),
  zeile("charisma", 30, 50),
  zeile("spirit", 30, 50),
  zeile("torment", 30, 50),
];
const werteAus = (zeilen: DeckeZeile[]) => Object.fromEntries(zeilen.map((z) => [z.attribute, z.current]));

describe("Potenzial je Bereich", () => {
  it("mittelt Decken und heutige Werte je Bereich wie das Profil gruppiert", () => {
    const r = baueBereichsPotenzial(alle);
    expect(r.map((b) => b.label)).toEqual(["POW", "SPE", "MEN", "SOC"]);
    expect(r[0]).toMatchObject({ heute: 35, max: (60 + 60 + 70) / 3, maxBis: null });
    expect(r[1]!.max).toBeCloseTo((60 + 80 + 80) / 3, 5);
  });

  it("nimmt als „heute“ den gegebenen Bereichswert, wenn er da ist", () => {
    const r = baueBereichsPotenzial(alle, { pow: 38.3 });
    expect(r[0]!.heute).toBeCloseTo(38.3, 5);
    expect(r[1]!.heute).toBeCloseTo((50 + 48 + 49) / 3, 5);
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

describe("Stärke und Potenzial aus den zwölf Attributen", () => {
  it("Stärke = Mittel der zwölf Attribute, Potenzial = Mittel der zwölf Decken", () => {
    const r = baueStaerkePotenzial(werteAus(alle), alle);
    const mittelHeute = alle.reduce((s, z) => s + z.current!, 0) / 12;
    const mittelDecke = alle.reduce((s, z) => s + z.ceiling!, 0) / 12;
    expect(r.staerke).toBeCloseTo(mittelHeute, 5);
    expect(r.potenzial).toBeCloseTo(mittelDecke, 5);
    expect(r.luft).toBeCloseTo(mittelDecke - mittelHeute, 5);
    expect(r.potenzialBis).toBeNull();
    expect(r.potenzial!).toBeGreaterThanOrEqual(r.staerke!);
  });

  it("liefert Potenzial auf derselben Skala immer über der Stärke (kein 84-gegen-78-Fall)", () => {
    // Hohe Stärke, Decken knapp darüber: das Potenzial bleibt trotzdem über der Stärke.
    const stark = alle.map((z) => zeile(z.attribute, 84, 88));
    const r = baueStaerkePotenzial(werteAus(stark), stark);
    expect(r.staerke).toBeCloseTo(84, 5);
    expect(r.potenzial).toBeCloseTo(88, 5);
  });

  it("zeigt bei verdeckter Decke eine Spanne und nie unter der Stärke", () => {
    const verdeckt = alle.map((z) => zeile(z.attribute, z.current!, z.ceiling!, z.ceiling! - 6, z.ceiling! + 6));
    const r = baueStaerkePotenzial(werteAus(verdeckt), verdeckt);
    expect(r.potenzialBis!).toBeGreaterThan(r.potenzial!);
    expect(r.potenzial!).toBeGreaterThanOrEqual(r.staerke!);
  });

  it("Decken über dem Wert: Potenzial wird nie unter die Stärke gezogen", () => {
    const zu = alle.map((z) => zeile(z.attribute, z.current!, z.current! - 5));
    const r = baueStaerkePotenzial(werteAus(zu), zu);
    expect(r.potenzial).toBeCloseTo(r.staerke!, 5);
    expect(r.luft).toBe(0);
  });

  it("ohne Decken: nur die Stärke aus den Attributwerten, kein Potenzial", () => {
    const r = baueStaerkePotenzial(werteAus(alle), []);
    expect(r.staerke).not.toBeNull();
    expect(r.potenzial).toBeNull();
    expect(r.luft).toBeNull();
  });

  it("fehlt ein Attributwert, gibt es keine Stärke", () => {
    const luecke = werteAus(alle);
    delete (luecke as Record<string, number>).power;
    expect(baueStaerkePotenzial(luecke, []).staerke).toBeNull();
  });
});
