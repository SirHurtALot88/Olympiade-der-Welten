import { describe, expect, it } from "vitest";
import {
  attributWissenFuerStufe,
  disziplinSpanne,
  punkteDarunter,
  spannenBreite,
  spanneUm,
  spielerSpannen,
  unsicherheitsAnteil,
  SCOUT_SKALA_OBEN, SCOUT_SPANNEN,
  type AttributWissen,
} from "@/lib/scouting/scout-spanne";
import { officialDisciplineWeightOrder, playerGeneratorAttributeKeys } from "@/lib/player-generator/official-discipline-weights";
import { resolveDisciplineWeightProfile } from "@/lib/player-generator/spiel-eignung-overrides";

const breite = (s: { von: number; bis: number }) => s.bis - s.von;
const disziplinen = Object.fromEntries(officialDisciplineWeightOrder.map((id, i) => [id, 30 + i * 3]));

describe("Scouting-Spannen aus Attribut-Wissen", () => {
  it("Gesamt-Eignung: die schnelle Rechnung trifft die ausgeschriebene, mit und ohne Wissen", () => {
    for (let n = 0; n < 60; n += 1) {
      const playerId = `ovr${n}`;
      for (const stufe of [0, 2, 4]) {
        // Stufe 0 einmal als echtes Nicht-Wissen (`{}`), der Abkürzung beim ersten Eindruck.
        const wissen = stufe === 0 && n % 2 === 0 ? {} : attributWissenFuerStufe(stufe, playerId, "T-1");
        const ids = Object.keys(disziplinen);
        const wahr = ids.reduce((s, id) => s + disziplinen[id]!, 0) / ids.length;
        const breiteOvr = ids.reduce((s, id) => s + spannenBreite("eignung", unsicherheitsAnteil(wissen, resolveDisciplineWeightProfile(id, "alt"))), 0) / ids.length;
        expect(spielerSpannen({ playerId, saat: "T-1", wissen, disziplinen, matrixStand: "alt" }).ovr).toEqual(spanneUm(wahr, breiteOvr, { playerId, groesse: "ovr", saat: "T-1" }));
      }
    }
  });

  it("enthält den wahren Wert auf jeder Stufe und für viele Spieler", () => {
    for (let n = 0; n < 200; n += 1) {
      const playerId = `p${n}`;
      const wahr = (n * 7) % 101;
      for (let stufe = 0; stufe <= 5; stufe += 1) {
        const s = disziplinSpanne({ playerId, saat: "t1", disziplinId: "tdm", wert: wahr, wissen: attributWissenFuerStufe(stufe, playerId, "t1"), matrixStand: "alt" });
        expect(s.von).toBeLessThanOrEqual(wahr);
        expect(s.bis).toBeGreaterThanOrEqual(wahr);
        expect(s.von).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("wird mit jeder Stufe enger, liegt in der vorigen Spanne und ist voll gescoutet exakt", () => {
    for (let n = 0; n < 50; n += 1) {
      const playerId = `p${n}`;
      let vorher = { von: 0, bis: 1000 };
      for (let stufe = 0; stufe <= 5; stufe += 1) {
        const s = disziplinSpanne({ playerId, disziplinId: "hockey", wert: 63.4, wissen: attributWissenFuerStufe(stufe, playerId), matrixStand: "alt" });
        expect(s.von).toBeGreaterThanOrEqual(vorher.von);
        expect(s.bis).toBeLessThanOrEqual(vorher.bis);
        vorher = s;
      }
      expect(vorher).toMatchObject({ von: 63, bis: 63, exakt: true });
    }
  });

  it("Power und Health bekannt: Disziplinen mit viel Gewicht darauf werden deutlich enger, andere kaum", () => {
    const wissen: AttributWissen = { power: "genau", health: "genau" };
    const ohne = (id: string) => breite(disziplinSpanne({ playerId: "x", disziplinId: id, wert: 60, wissen: {}, matrixStand: "alt" }));
    const mit = (id: string) => breite(disziplinSpanne({ playerId: "x", disziplinId: id, wert: 60, wissen, matrixStand: "alt" }));
    expect(ohne("gewichtheben")).toBeGreaterThanOrEqual(SCOUT_SPANNEN.eignung.ohneWissen);
    expect(mit("gewichtheben")).toBeLessThanOrEqual(ohne("gewichtheben") - 6);
    expect(mit("speed-schach")).toBeGreaterThan(ohne("speed-schach") - 4);
  });

  it("der wahre Wert liegt je Zehntel der Spanne in rund 10 % der Fälle, auf jeder Wissensstufe", () => {
    for (let stufe = 0; stufe <= 4; stufe += 1) {
      const zehntel = new Array<number>(10).fill(0);
      let zahl = 0;
      for (let n = 0; n < 1500; n += 1) {
        const playerId = `spieler-${n}`;
        const wissen = attributWissenFuerStufe(stufe, playerId, "t1");
        for (const disziplinId of officialDisciplineWeightOrder) {
          const s = disziplinSpanne({ playerId, saat: "t1", disziplinId, wert: 50, wissen, matrixStand: "alt" });
          if (s.exakt) continue;
          // Ganze Zahlen: der wahre Wert belegt eines von (Breite + 1) Feldern, anteilig auf die Zehntel verteilt.
          const felder = s.bis - s.von + 1;
          const a = (50 - s.von) / felder;
          const e = (50 - s.von + 1) / felder;
          for (let z = 0; z < 10; z += 1) zehntel[z] += Math.max(0, Math.min(e, (z + 1) / 10) - Math.max(a, z / 10)) * felder;
          zahl += 1;
        }
      }
      for (const summe of zehntel) {
        expect(summe / zahl).toBeGreaterThan(0.085);
        expect(summe / zahl).toBeLessThan(0.115);
      }
    }
  });

  it("zwei Stufen verraten den wahren Wert nicht und die Mitten aller Disziplinen mitteln den Fehler nicht weg", () => {
    // Gleiche zwei Spannen, verschiedene Werte: bei fester Lage gäbe es je Paar nur einen Wert.
    const paare = new Map<string, Set<number>>();
    for (let n = 0; n < 20000; n += 1) {
      const wert = 40 + (n % 21);
      const weit = 20;
      const eng = 12;
      const schluessel = `${wert - punkteDarunter(`q${n}`, "tdm", weit)}|${wert - punkteDarunter(`q${n}`, "tdm", eng)}`;
      (paare.get(schluessel) ?? paare.set(schluessel, new Set()).get(schluessel)!).add(wert);
    }
    const mehrdeutig = [...paare.values()].filter((werte) => werte.size > 1).length;
    expect(mehrdeutig / paare.size).toBeGreaterThan(0.85);

    let fehler = 0;
    for (let n = 0; n < 400; n += 1) {
      const mitten = officialDisciplineWeightOrder.map((disziplinId) => {
        const s = disziplinSpanne({ playerId: `m${n}`, saat: "t1", disziplinId, wert: 50, wissen: {}, matrixStand: "alt" });
        return (s.von + s.bis) / 2;
      });
      fehler += Math.abs(mitten.reduce((a, b) => a + b, 0) / mitten.length - 50);
    }
    expect(fehler / 400).toBeGreaterThan(1.8);
  });

  it("jedes Team sieht eine eigene Lage", () => {
    const werte = (saat: string) => officialDisciplineWeightOrder.map((id) => punkteDarunter("p1", id, 20, saat)).join(",");
    expect(werte("t1")).not.toBe(werte("t2"));
  });

  it("Stärke, Potenzial und Achsen kommen aus demselben Wissen; Potenzial nie unter der Stärke", () => {
    const eingabe = {
      playerId: "p9",
      saat: "t1",
      disziplinen,
      staerke: 62,
      potenzial: 66,
      achsen: { pow: { wert: 55, disziplinIds: ["tdm", "mini-dm", "gewichtheben", "breaking", "hockey"] } },
    };
    const leer = spielerSpannen({ ...eingabe, wissen: {}, matrixStand: "alt" });
    const voll = spielerSpannen({ ...eingabe, wissen: Object.fromEntries(playerGeneratorAttributeKeys.map((a) => [a, "genau"])), matrixStand: "alt" });
    expect(breite(leer.staerke!)).toBeGreaterThanOrEqual(SCOUT_SPANNEN.staerke.ohneWissen);
    expect(breite(voll.staerke!)).toBeLessThanOrEqual(SCOUT_SPANNEN.staerke.rest + 2);
    expect(breite(voll.potenzial!)).toBeGreaterThan(0);
    expect(breite(voll.potenzial!)).toBeLessThanOrEqual(SCOUT_SPANNEN.potenzial.rest + 2);
    expect(voll.achsen.pow).toMatchObject({ von: 55, bis: 55 });
    expect(breite(leer.achsen.pow!)).toBeGreaterThanOrEqual(SCOUT_SPANNEN.eignung.ohneWissen);
    for (const s of [leer, voll]) {
      expect(s.potenzial!.von).toBeGreaterThanOrEqual(s.staerke!.von);
      expect(s.potenzial!.bis).toBeGreaterThanOrEqual(66);
    }
  });

  it("Werte über 100 bleiben in der Spanne", () => {
    const s = disziplinSpanne({ playerId: "a", disziplinId: "tdm", wert: 112, wissen: {}, matrixStand: "alt" });
    expect(s.von).toBeLessThanOrEqual(112);
    expect(s.bis).toBeGreaterThanOrEqual(112);
  });

  it("endet am Höchstwert der Skala: die Randspanne wird verschoben, nicht schmaler", () => {
    for (let n = 0; n < 200; n += 1) {
      const playerId = `p${n}`;
      for (const wahr of [97, 100, 2]) {
        const s = disziplinSpanne({ playerId, disziplinId: "tdm", wert: wahr, wissen: {}, matrixStand: "alt" });
        expect(s.bis).toBeLessThanOrEqual(SCOUT_SKALA_OBEN);
        expect(s.von).toBeGreaterThanOrEqual(0);
        expect(s.von).toBeLessThanOrEqual(wahr);
        expect(s.bis).toBeGreaterThanOrEqual(wahr);
        expect(s.bis - s.von).toBeGreaterThanOrEqual(SCOUT_SPANNEN.eignung.ohneWissen);
      }
    }
  });
});

describe("Achsen als Schnitt der drei Attribute (Potenzial-Ansichten im Profil)", () => {
  const attribute = ["power", "health", "determination"] as const;

  it("der Attribut-Schnitt liegt auf jeder Stufe in seiner Spanne, auch wenn der Disziplin-Schnitt weit weg ist", () => {
    for (let i = 0; i < 300; i += 1) {
      const playerId = `achse-${i}`;
      const wahr = 5 + (i % 95);
      let zuletzt: { von: number; bis: number } | null = null;
      for (let stufe = 0; stufe <= 5; stufe += 1) {
        const spanne = spielerSpannen({
          playerId,
          wissen: attributWissenFuerStufe(stufe, playerId),
          disziplinen: {},
          achsen: { pow: { wert: 100 - wahr, disziplinIds: ["tdm"] } },
          attributAchsen: { pow: { wert: wahr, attribute } }, matrixStand: "alt",
        }).attributAchsen.pow!;
        expect(spanne.von).toBeLessThanOrEqual(wahr);
        expect(spanne.bis).toBeGreaterThanOrEqual(wahr);
        if (zuletzt) expect(spanne.bis - spanne.von).toBeLessThanOrEqual(zuletzt.bis - zuletzt.von);
        zuletzt = spanne;
      }
      expect(zuletzt).toMatchObject({ von: wahr, bis: wahr });
    }
  });
});

describe("Lage der Spannen", () => {
  it("bleibt an festen Stellen gleich: eine schnellere Rechnung darf keinen Spielstand verschieben", () => {
    expect([
      punkteDarunter("p-1", "staerke", 20, "M-M"),
      punkteDarunter("p-1", "football", 20, "M-M"),
      punkteDarunter("p-2", "schach", 30, ""),
      punkteDarunter("p-3", "potenzial", 30, "C-C"),
      punkteDarunter("p-4", "achse:pow", 20, "A-A"),
      punkteDarunter("p-5", "attribut:power", 8, "B-B"),
    ]).toEqual([15, 13, 1, 16, 14, 5]);
  });
});
