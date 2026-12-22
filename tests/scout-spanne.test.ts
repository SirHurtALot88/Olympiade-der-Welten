import { describe, expect, it } from "vitest";
import {
  attributWissenFuerStufe,
  disziplinSpanne,
  spannenLage,
  spielerSpannen,
  SCOUT_SPANNEN,
  type AttributWissen,
} from "@/lib/scouting/scout-spanne";
import { officialDisciplineWeightOrder, playerGeneratorAttributeKeys } from "@/lib/player-generator/official-discipline-weights";

const breite = (s: { von: number; bis: number }) => s.bis - s.von;
const disziplinen = Object.fromEntries(officialDisciplineWeightOrder.map((id, i) => [id, 30 + i * 3]));

describe("Scouting-Spannen aus Attribut-Wissen", () => {
  it("enthält den wahren Wert auf jeder Stufe und für viele Spieler", () => {
    for (let n = 0; n < 200; n += 1) {
      const playerId = `p${n}`;
      const wahr = (n * 7) % 101;
      for (let stufe = 0; stufe <= 5; stufe += 1) {
        const s = disziplinSpanne({ playerId, saat: "t1", disziplinId: "tdm", wert: wahr, wissen: attributWissenFuerStufe(stufe, playerId, "t1") });
        expect(s.von).toBeLessThanOrEqual(wahr);
        expect(s.bis).toBeGreaterThanOrEqual(wahr);
        expect(s.von).toBeGreaterThanOrEqual(0);
        expect(s.bis).toBeLessThanOrEqual(100);
      }
    }
  });

  it("wird mit jeder Stufe enger, liegt in der vorigen Spanne und ist voll gescoutet exakt", () => {
    for (let n = 0; n < 50; n += 1) {
      const playerId = `p${n}`;
      let vorher = { von: 0, bis: 100 };
      for (let stufe = 0; stufe <= 5; stufe += 1) {
        const s = disziplinSpanne({ playerId, disziplinId: "hockey", wert: 63.4, wissen: attributWissenFuerStufe(stufe, playerId) });
        expect(s.von).toBeGreaterThanOrEqual(vorher.von);
        expect(s.bis).toBeLessThanOrEqual(vorher.bis);
        vorher = s;
      }
      expect(vorher).toMatchObject({ von: 63, bis: 63, exakt: true });
    }
  });

  it("Power und Health bekannt: Disziplinen mit viel Gewicht darauf werden deutlich enger, andere kaum", () => {
    const wissen: AttributWissen = { power: "genau", health: "genau" };
    const ohne = (id: string) => breite(disziplinSpanne({ playerId: "x", disziplinId: id, wert: 60, wissen: {} }));
    const mit = (id: string) => breite(disziplinSpanne({ playerId: "x", disziplinId: id, wert: 60, wissen }));
    expect(ohne("gewichtheben")).toBeGreaterThanOrEqual(SCOUT_SPANNEN.eignung.ohneWissen);
    expect(mit("gewichtheben")).toBeLessThanOrEqual(ohne("gewichtheben") - 6);
    expect(mit("speed-schach")).toBeGreaterThan(ohne("speed-schach") - 4);
  });

  it("die Mitte verrät den Wert nicht: die Lage ist nie mittig und je Größe und Team verschieden", () => {
    const lagen = officialDisciplineWeightOrder.map((id) => spannenLage("p1", id, "t1"));
    expect(new Set(lagen).size).toBeGreaterThan(15);
    for (let n = 0; n < 300; n += 1) expect(Math.abs(spannenLage(`p${n}`, "tdm") - 0.5)).toBeGreaterThanOrEqual(0.069);
    expect(spannenLage("p1", "tdm", "t1")).not.toBe(spannenLage("p1", "tdm", "t2"));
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
    const leer = spielerSpannen({ ...eingabe, wissen: {} });
    const voll = spielerSpannen({ ...eingabe, wissen: Object.fromEntries(playerGeneratorAttributeKeys.map((a) => [a, "genau"])) });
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
    const s = disziplinSpanne({ playerId: "a", disziplinId: "tdm", wert: 112, wissen: {} });
    expect(s.von).toBeLessThanOrEqual(112);
    expect(s.bis).toBeGreaterThanOrEqual(112);
  });
});
