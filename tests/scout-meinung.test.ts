import { describe, expect, it } from "vitest";

import { urteilZeilen } from "@/app/foundation/scouting-plan/urteil-zeilen";
import { MEINUNG_KURZ_MAX, scoutMeinung, type MeinungSpieler, type MeinungTeam } from "@/lib/scouting/scout-meinung";

import daten from "./fixtures/scout-meinung-147.json";

/** 147 Spieler aus dem Entwurf (24.12.) samt der abgenommenen Texte. */
type Zeile = [string, string, "m" | "f" | "n", number, number, boolean, number, string | null, string | null, [number, number] | null, [number, number] | null, [number, number], number | null, string | null, [number, number][]];

const spanne = (w: [number, number] | null) => (w ? { von: w[0], bis: w[1] } : null);
const spieler = (z: Zeile): MeinungSpieler => ({
  id: z[0],
  name: z[1],
  g: z[2],
  alter: z[3],
  wissen: z[4],
  soeldner: z[5],
  fit: z[6],
  begriff: z[7],
  beiwort: z[8],
  staerke: spanne(z[9]),
  potenzial: spanne(z[10]),
  gehalt: spanne(z[11])!,
  note: z[12] == null ? null : { stufe: z[12] },
  weg: z[13],
  disz: z[14].map(([von, bis], i) => {
    const [id, name, kategorie] = daten.disziplinen[i]!;
    return { id: id!, name: name!, kategorie: kategorie!, wert: { von, bis } };
  }),
});
const team: MeinungTeam = { kader: daten.kader as unknown as MeinungTeam["kader"], plaetze: daten.plaetze, rest: daten.rest, offen: daten.offen };
const alle = (daten.spieler as unknown as { s: Zeile; e: [string, string[], string] }[]).map((z) => ({ s: spieler(z.s), e: z.e }));

describe("Scout-Meinung aus Bausteinen", () => {
  it("schreibt für alle 147 Spieler genau die abgenommenen Texte", () => {
    for (const { s, e } of alle) {
      const m = scoutMeinung(s, team);
      expect([m.rat, m.absaetze, m.kurz], s.name).toEqual(e);
    }
  });

  it("sagt nie „zu teuer“, wo die Note „günstig“ sagt: dann fehlt nur das Gehalt (02.01.)", () => {
    const { s } = alle.find((x) => x.e[0] === "Stark, aber zu teuer für uns.")!;
    const m = scoutMeinung({ ...s, note: { stufe: 1, preis: { farbe: "blau" } } }, team);
    expect(m.rat).toBe("Stark und günstig, aber kein Gehalt frei.");
    expect(urteilZeilen(m).haupt).not.toBe(m.rat);
  });

  it("enthält nie „undefined“, falsche Fürwörter oder zu lange Kurzfassungen", () => {
    for (const { s } of alle) {
      const m = scoutMeinung(s, team);
      const text = [m.rat, ...m.absaetze, m.kurz].join(" ");
      expect(text, s.name).not.toMatch(/undefined|NaN|\[object/);
      expect(m.kurz.length, s.name).toBeLessThanOrEqual(MEINUNG_KURZ_MAX);
      if (s.g === "f") expect(text, s.name).not.toMatch(/\b(Er ist|er ist|unser Bester)\b/);
      if (s.g === "m") expect(text, s.name).not.toMatch(/\b(Sie ist|unsere Beste)\b/);
    }
  });

  it("der Charakter wirkt erst ab 40 % Wissen, das Beiwort erst bei 100 %", () => {
    for (const { s } of alle) {
      if (s.wissen < 40) expect(scoutMeinung({ ...s, begriff: "Egomane" }, team), s.name).toEqual(scoutMeinung({ ...s, begriff: null }, team));
      if (s.wissen < 100) expect(scoutMeinung({ ...s, beiwort: "dreckig" }, team), s.name).toEqual(scoutMeinung({ ...s, beiwort: null }, team));
    }
  });

  it("Note 5/6 heißt nie „Klar holen“, Note 1 nie „Finger davon“", () => {
    for (const { s } of alle) {
      for (const stufe of [5, 6]) expect(scoutMeinung({ ...s, note: { stufe } }, team).rat, s.name).not.toMatch(/Klar holen/);
      expect(scoutMeinung({ ...s, note: { stufe: 1 } }, team).rat, s.name).not.toMatch(/Finger davon/);
    }
  });

  it("ohne Gehaltsrahmen fällt kein Urteil übers Geld, über dem Rahmen steht es klar da", () => {
    for (const { s } of alle.filter((a) => a.s.wissen >= 45)) {
      expect(scoutMeinung(s, { ...team, rest: null }).absaetze.join(" "), s.name).not.toMatch(/Gehalt, das uns noch bleibt|noch übrig|ins Budget/);
      if (!s.weg) expect(scoutMeinung(s, { ...team, rest: -3 }).absaetze.join(" "), s.name).toContain("schon über dem empfohlenen Gehalt");
    }
  });

  it("ist der letzte Platz offen, ist von weiteren Plätzen keine Rede", () => {
    for (const { s } of alle) expect(scoutMeinung(s, { ...team, offen: 1 }).absaetze.join(" "), s.name).not.toMatch(/letzten .* Plätze|letzte Platz/);
  });
});
