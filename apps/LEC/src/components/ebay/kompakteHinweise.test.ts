import { describe, expect, it } from "vitest";
import { kompakteHinweise } from "./EinstellenListe";

describe("kompakteHinweise", () => {
  it("zeigt nur bei eBay aktive Artikel, je Zeile einen, und lässt Selbstverständliches weg", () => {
    const h = [
      "Gibt es schon (bei eBay aktiv): bei gleicher Auflage …",
      "EK fehlt, aus privater Sammlung (kein Einkaufspreis je Karte). Vorerst 19 %.",
      "Seltenheit nicht sicher: Cardmarket kennt 7 Versionen.",
      "Den Namen „Gale“ gibt es in LEC schon als anderen Druck oder andere Seltenheit: 3x Yu-Gi-Oh! BLCR-DE056 Gale Ultra Rare NM 1st (aktiv, Bestand 2); Yu-Gi-Oh! RA03-DE215 Gale Platinum SecR NM 1st (nicht aktiv). Prüfen, dass es nicht dieselbe Karte ist.",
      "Kein Preisvorschlag: Preis von Hand eintragen.",
    ];
    const k = kompakteHinweise(h, []);
    expect(k.aktiv).toEqual(["BLCR-DE056 Gale Ultra Rare NM 1st · Bestand 2"]);
    expect(k.sonst).toEqual(["Kein Preisvorschlag: Preis von Hand eintragen."]);
  });

  it("führt dasselbe Angebot aus eBay-Liste und LEC-Artikel zu einer Zeile zusammen", () => {
    const h = [
      "Bei eBay aktiv in anderer Seltenheit (du: Common): 226616298935 „Yu-Gi-Oh! RA02-DE007 Chaosjägerin Ultimate Rare NM 1st“ (als Ultimate Rare); 227683305047 „Yu-Gi-Oh! RA02-DE007 Chaosjägerin Secret Rare NM 1st“ (als Secret Rare).",
      "Den Namen „Chaosjägerin“ gibt es in LEC schon als anderen Druck oder andere Seltenheit: Yu-Gi-Oh! RA02-DE007 Chaosjägerin Ultimate Rare NM 1st (bei eBay aktiv, Bestand 1); Yu-Gi-Oh! RA02-DE007 Chaosjägerin Secret Rare NM 1st (bei eBay aktiv, Bestand 2); Yu-Gi-Oh! RA02-DE007 Chaosjägerin Alt NM 1st (bei eBay nicht aktiv).",
    ];
    const k = kompakteHinweise(h, []);
    expect(k.aktiv).toEqual([
      "RA02-DE007 Chaosjägerin Ultimate Rare NM 1st · eBay 226616298935 · Bestand 1",
      "RA02-DE007 Chaosjägerin Secret Rare NM 1st · eBay 227683305047 · Bestand 2",
    ]);
  });
});
