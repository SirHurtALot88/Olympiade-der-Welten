import { describe, expect, it } from "vitest";

import { baueBereichsPotenzial, baueStaerkePotenzial, stauchFaktor, type DeckeZeile } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { staerkeAufSkala } from "@/lib/resolve/staerke-anker";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";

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

const werte = () => werteAus(alle) as Record<string, number>;
const decken = () => Object.fromEntries(alle.map((z) => [z.attribute, z.ceiling!])) as Record<string, number>;
const gw = () => gesamtwertAusAttributen(werte());
const gwc = () => gesamtwertAusAttributen(decken());
const anker = { median: 40, best: 70, anzahl: 3000 };
const skala = { anker: { gemessenIn: "s1", ...anker }, relativ: (roh: number) => staerkeAufSkala(roh, anker) };
const mittelHeute = () => alle.reduce((x, z) => x + z.current!, 0) / 12;
const mittelDecke = () => alle.reduce((x, z) => x + z.ceiling!, 0) / 12;

describe("Skala der Stärke", () => {
  it("Mitte aller Spieler 60, Bester 100, linear; oben ist bei 100 Schluss (Chris, 22.12.)", () => {
    expect(staerkeAufSkala(50.5, { median: 50.5, best: 75 })).toBeCloseTo(60, 6);
    expect(staerkeAufSkala(75, { median: 50.5, best: 75 })).toBeCloseTo(100, 6);
    expect(staerkeAufSkala(50.8, { median: 50.5, best: 75 })).toBeCloseTo(60.49, 1);
    // mehr als 100 zeigt niemand, nach unten geht es weiter
    expect(staerkeAufSkala(87.25, { median: 50.5, best: 75 })).toBe(100);
    expect(staerkeAufSkala(26, { median: 50.5, best: 75 })).toBeCloseTo(20, 6);
  });
});

describe("Stauchfaktor", () => {
  it("liegt zwischen Gesamtwert (0) und Gesamtwert über die Decken (1), nie unter 0", () => {
    expect(stauchFaktor(60, 60, 80)).toBe(0);
    expect(stauchFaktor(70, 60, 80)).toBeCloseTo(0.5, 6);
    expect(stauchFaktor(80, 60, 80)).toBeCloseTo(1, 6);
    expect(stauchFaktor(50, 60, 80)).toBe(0);
    expect(stauchFaktor(70, 80, 80)).toBe(0);
  });
});

describe("Stärke und Potenzial aus den zwölf Attributen", () => {
  it("Stärke = Mittel der zwölf Attribute am Anker der Welt", () => {
    const r = baueStaerkePotenzial(werte(), alle, skala, { von: gw(), bis: gw() });
    expect(r.staerkeRoh).toBeCloseTo(mittelHeute(), 6);
    expect(r.staerke).toBeCloseTo(staerkeAufSkala(mittelHeute(), anker), 6);
    expect(r.skala).toEqual({ anzahl: 3000, median: 40, best: 70, gestreckt: false });
  });

  it("ohne Skala bleibt es beim Rohmittel", () => {
    const r = baueStaerkePotenzial(werte(), alle, null, { von: gw(), bis: gw() });
    expect(r.staerke).toBeCloseTo(mittelHeute(), 6);
    expect(r.skala).toBeNull();
  });

  it("Potenzialwert gleich Gesamtwert: nichts mehr drin, Potenzial = Stärke", () => {
    const r = baueStaerkePotenzial(werte(), alle, skala, { von: gw(), bis: gw() });
    expect(r.potenzial).toBeCloseTo(r.staerke!, 6);
    expect(r.luft).toBe(0);
    expect(r.potenzialBis).toBeNull();
  });

  it("Potenzialwert gleich Gesamtwert über die Decken: das volle Mittel der Decken", () => {
    const r = baueStaerkePotenzial(werte(), alle, skala, { von: gwc(), bis: gwc() });
    expect(r.potenzialRoh).toBeCloseTo(mittelDecke(), 5);
    expect(r.potenzial).toBeCloseTo(staerkeAufSkala(mittelDecke(), anker), 5);
  });

  it("dazwischen wird gestaucht und nicht gedeckelt: Potenzial = Wert + t × (Decke − Wert) je Attribut", () => {
    const mitte = (gw() + gwc()) / 2;
    const r = baueStaerkePotenzial(werte(), alle, skala, { von: mitte, bis: mitte });
    expect(r.potenzialRoh).toBeCloseTo((mittelHeute() + mittelDecke()) / 2, 5);
    expect(r.potenzial!).toBeGreaterThan(r.staerke!);
    // Potenzialwert über der Formel der Decken: t über 1, kein Deckel
    const darueber = baueStaerkePotenzial(werte(), alle, skala, { von: gwc() + 10, bis: gwc() + 10 });
    expect(darueber.potenzialRoh!).toBeGreaterThan(mittelDecke());
  });

  it("Potenzialwert unter dem Gesamtwert: Potenzial wird nie unter die Stärke gezogen", () => {
    const r = baueStaerkePotenzial(werte(), alle, skala, { von: gw() - 20, bis: gw() - 20 });
    expect(r.potenzial).toBeCloseTo(r.staerke!, 6);
    expect(r.luft).toBe(0);
  });

  it("zeigt bei verdeckter Decke und Potenzial-Spanne eine Spanne und nie unter der Stärke", () => {
    const verdeckt = alle.map((z) => zeile(z.attribute, z.current!, z.ceiling!, z.ceiling! - 6, z.ceiling! + 6));
    const r = baueStaerkePotenzial(werte(), verdeckt, skala, { von: gw() + 5, bis: gw() + 15 });
    expect(r.potenzialBis!).toBeGreaterThan(r.potenzial!);
    expect(r.potenzial!).toBeGreaterThanOrEqual(r.staerke!);
  });

  it("Bereiche bleiben ungestreckt: Mittel der drei Attribute, auch mit Skala", () => {
    const r = baueStaerkePotenzial(werte(), alle, skala, { von: gwc(), bis: gwc() });
    expect(r.bereiche[0]!.heute).toBeCloseTo(35, 6);
    expect(r.bereiche[1]!.heute).toBeCloseTo((50 + 48 + 49) / 3, 6);
    // beim vollen Potenzial ist der Bereichswert das Mittel der drei Decken
    expect(r.bereiche[0]!.max).toBeCloseTo((60 + 60 + 70) / 3, 5);
    // das Mittel der vier Bereiche passt zur rohen Stärke
    const mittelBereiche = r.bereiche.reduce((x, b) => x + b.heute!, 0) / 4;
    expect(mittelBereiche).toBeCloseTo(r.staerkeRoh!, 6);
  });

  it("ohne Potenzialwert oder ohne Decken: nur die Stärke, kein Potenzial", () => {
    const ohneWert = baueStaerkePotenzial(werte(), alle, skala, null);
    expect(ohneWert.staerke).not.toBeNull();
    expect(ohneWert.potenzial).toBeNull();
    expect(ohneWert.luft).toBeNull();
    const ohneDecken = baueStaerkePotenzial(werte(), [], skala, { von: 70, bis: 70 });
    expect(ohneDecken.potenzial).toBeNull();
  });

  it("fehlt ein Attributwert, gibt es keine Stärke", () => {
    const luecke = werte();
    delete (luecke as Record<string, number>).power;
    expect(baueStaerkePotenzial(luecke, [], skala).staerke).toBeNull();
  });
});
