import { describe, expect, it } from "vitest";
import {
  bewerte,
  bilanz,
  gesamtbremse,
  grundgroesseAus,
  GRUNDGROESSE_KEY,
  istMontag,
  naechsteRunde,
  planeRunde,
  REGELWERK_AB,
  zielspanne,
  zielspanne as zielspanneNeu,
  type Aenderung,
  type RegelArtikel,
  type Bewertung,
  type WocheZahlen,
  ladenhueterDeckel,
  tageOhneVerkauf,
} from "./regelwerk";
import type { RateEntry } from "./rates";

const art = (o: Partial<RegelArtikel> = {}): RegelArtikel => ({
  articleId: "a1",
  name: "Dunkler Dragoner",
  itemId: "100",
  active: true,
  stock: 3,
  price: 20,
  dbBeforeAds: 10,
  organicSold: 6,
  adSold: 4,
  organicImpressions: 3000,
  adImpressions: 6000,
  trafficDays: 90,
  lowQuartileImpressions: 20,
  daysSinceSale: 5,
  listedDays: 400,
  inTest: false,
  ...o,
});

const entry = (o: Omit<Partial<RateEntry>, "since"> & { since: string }): RateEntry => ({
  articleId: "a1",
  rate: 9,
  reason: null,
  prevRate: null,
  source: "regel",
  batch: null,
  ...o,
  since: new Date(`${o.since}T10:00:00Z`),
});
const verlaufOf = (...e: RateEntry[]) => new Map([["a1", e]]);
const wo = (o: Partial<WocheZahlen> = {}): WocheZahlen => ({ adImpressions: 0, adSold: 0, organicSold: 0, adRevenue: 0, adFees: 0, ...o });

describe("Zielspanne", () => {
  it("alte Stufung (Rückweg „verkaeufe“): organischer Anteil der Verkäufe bestimmt die Spanne", () => {
    const zielspanne = (a: RegelArtikel) => zielspanneNeu(a, "verkaeufe");
    expect(zielspanne(art({ organicSold: 6, adSold: 4 }))).toMatchObject({ stufe: "selbstlaeufer", min: 4, max: 6, organischerAnteil: 0.6 });
    expect(zielspanne(art({ organicSold: 3, adSold: 7 }))).toMatchObject({ stufe: "laeufer", min: 6, max: 8 });
    expect(zielspanne(art({ organicSold: 1, adSold: 9 }))).toMatchObject({ stufe: "normal", min: 8, max: 10 });
    // genau 50 % und genau 25 % zählen zur besseren Stufe
    expect(zielspanne(art({ organicSold: 5, adSold: 5 })).stufe).toBe("selbstlaeufer");
    expect(zielspanne(art({ organicSold: 25, adSold: 75 })).stufe).toBe("laeufer");
  });
  it("kein Verkauf in 90 Tagen: wenig Impressions im unteren Viertel → 10–13, sonst normal 8–10; 1–2 Verkäufe sind nie „schwach“", () => {
    const keiner = { organicSold: 0, adSold: 0, daysSinceSale: 120 };
    expect(zielspanne(art({ ...keiner, organicImpressions: 100, adImpressions: 200, lowQuartileImpressions: 20 }))).toMatchObject({ stufe: "schwach", min: 10, max: 13, organischerAnteil: null });
    expect(zielspanne(art({ ...keiner, organicImpressions: 9000, adImpressions: 9000 })).stufe).toBe("normal");
    // Review 12.12.2026: wer 1–2× verkauft hat, wird nicht als „schwach“ wieder angehoben
    expect(zielspanne(art({ organicSold: 1, adSold: 1, daysSinceSale: 40, organicImpressions: 100, adImpressions: 200, lowQuartileImpressions: 20 })).stufe).toBe("normal");
  });
  it("nach einer Rücknahme kein Anheben in der Sperrzeit (kein Hin und Her)", () => {
    const lade = art({ organicSold: 0, adSold: 0, daysSinceSale: 300 });
    const h = verlaufOf(entry({ rate: 11, since: "2026-11-20", reason: "zurück auf 11 %: angehoben, aber kein Verkauf", prevRate: 15, batch: "runde-2026-11-20" }));
    const r = planeRunde("2026-12-14", [lade], h).vorschlaege[0];
    expect(r.aktion).toBe("halten");
    expect(r.grund).toContain("gesperrt");
  });
  it("über 180 Tage ohne Verkauf (Marge trägt es): bis 15 %", () => {
    expect(zielspanne(art({ organicSold: 0, adSold: 0, daysSinceSale: 200 }))).toMatchObject({ stufe: "ladenhueter", min: 13, max: 15, margeTraegt: true });
    // nie verkauft, aber über 180 Tage gelistet
    expect(zielspanne(art({ organicSold: 0, adSold: 0, daysSinceSale: null, listedDays: 300 })).stufe).toBe("ladenhueter");
  });
  it("DB-Obergrenze (35 % des DB vor Anzeigen) drückt die Spanne; ohne Marge keine Erhöhung", () => {
    // 4,99 €, DB 0,50 € → Obergrenze 3,5 %
    const z = zielspanne(art({ price: 4.99, dbBeforeAds: 0.5, organicSold: 1, adSold: 9 }));
    expect(z.obergrenze).toBe(3.5);
    expect(z).toMatchObject({ min: 3.5, max: 3.5, margeTraegt: false });
    const l = zielspanne(art({ price: 9.99, dbBeforeAds: 0.5, organicSold: 0, adSold: 0, daysSinceSale: 400 }));
    // Ladenhüter (Chris 12.12./31.12.2026): ohne Deckel beim DB; über 365 Tage 15–20 %, über 180 Tage 13–15 %.
    expect(l).toMatchObject({ stufe: "ladenhueter", obergrenze: 20, min: 15, max: 20, margeTraegt: true });
    const l2 = zielspanne(art({ price: 9.99, dbBeforeAds: 0.5, organicSold: 0, adSold: 0, daysSinceSale: 300 }));
    expect(l2).toMatchObject({ obergrenze: 15, min: 13, max: 15 });
  });
  it("ohne eBay-Zahlen keine Einstufung", () => {
    expect(zielspanne(art({ organicSold: null, adSold: null })).ohneZahlen).toBe(true);
  });
});

describe("Runde: Montag, Vorschau, Start", () => {
  const a = art({ organicSold: 6, adSold: 4 });
  it("Start ist Montag 14.12.2026; davor und an Nicht-Montagen nur Vorschau", () => {
    expect(REGELWERK_AB).toBe("2026-12-14");
    expect(istMontag("2026-12-14")).toBe(true);
    const sa = planeRunde("2026-12-12", [a], new Map());
    expect(sa.vorschau).toBe(true);
    expect(sa.rundenDatum).toBe("2026-12-14");
    expect(planeRunde("2026-12-15", [a], new Map()).vorschau).toBe(true);
    expect(planeRunde("2026-12-15", [a], new Map()).rundenDatum).toBe("2026-12-21");
    const mo = planeRunde("2026-12-14", [a], new Map());
    expect(mo.vorschau).toBe(false);
    expect(mo.rundenDatum).toBe("2026-12-14");
    expect(planeRunde("2027-01-04", [a], new Map()).vorschau).toBe(false);
    expect(naechsteRunde("2026-12-01")).toBe("2026-12-14");
  });
});

describe("Runde: Schritte", () => {
  it("weit über der Spanne: 3 Punkte (5 ab 6 Punkten Abstand); nie unter die Spanne; Grund mit Anteil und Ziel", () => {
    // Selbstläufer (60 % organisch) → Ziel 4–6, Startsatz 9: 3 Punkte darüber → −3
    const r1 = planeRunde("2026-12-14", [art()], new Map(), { grundgroesse: "verkaeufe" }).vorschlaege[0];
    expect(r1).toMatchObject({ aktion: "senken", rate: 9, neuerSatz: 6, schritt: -3 });
    expect(r1.grund).toBe("Runde 14.12.: organisch 60 % → Ziel 4–6 %, −3 Punkte");
    // 7 → 3 Punkte auf 4 (vorher 14 Tage Ruhe)
    const h = verlaufOf(entry({ rate: 7, prevRate: 9, since: "2026-11-30", batch: "runde-2026-11-30" }));
    const r2 = planeRunde("2026-12-14", [art()], h, { grundgroesse: "verkaeufe", bewertungen: new Map([["a1", { entscheidung: "weiter" } as Bewertung]]) }).vorschlaege[0];
    expect(r2).toMatchObject({ aktion: "senken", neuerSatz: 4, schritt: -3 });
    // 5,5 liegt in der Spanne: halten
    const r3 = planeRunde("2026-12-14", [art()], verlaufOf(entry({ rate: 5.5, since: "2026-11-01" }))).vorschlaege[0];
    expect(r3.aktion).toBe("halten");
  });
  it("Senken geht nicht tiefer als die Untergrenze der Spanne", () => {
    // Satz 6,5 über Ziel 4–6 → −3 = 3,5, nicht unter die Untergrenze 4
    const r = planeRunde("2026-12-14", [art()], verlaufOf(entry({ rate: 6.5, since: "2026-11-01" }))).vorschlaege[0];
    expect(r.neuerSatz).toBe(4);
  });
  it("höchstens ein Schritt je 14 Tage", () => {
    const h13 = verlaufOf(entry({ rate: 9, since: "2026-12-01", source: "hand" }));
    expect(planeRunde("2026-12-14", [art()], h13).vorschlaege[0].aktion).toBe("warten");
    const h14 = verlaufOf(entry({ rate: 9, since: "2026-11-30", source: "hand" }));
    expect(planeRunde("2026-12-14", [art()], h14).vorschlaege[0].aktion).toBe("senken");
  });
  it("Obergrenze nach Preis und Tagen ohne Verkauf (Chris 31.12.2026)", () => {
    const d = (preis: number | null, tage: number | null) => ladenhueterDeckel(preis, tage);
    expect([d(10, 20), d(10, 200), d(10, 400)]).toEqual([13, 15, 20]);
    expect([d(40, 20), d(40, 200), d(40, 400)]).toEqual([9, 15, 20]);
    expect([d(70, 20), d(70, 200), d(70, 400)]).toEqual([9, 10, 10]);
    expect([d(150, 20), d(150, 200), d(150, 400)]).toEqual([8, 8, 8]);
    expect(d(null, null)).toBe(13);
  });
  const d2 = (preis: number | null, tage: number | null) => ladenhueterDeckel(preis, tage);
  it("Tage ohne Verkauf: das spätere von letztem Verkauf und Einstellen zählt", () => {
    expect(tageOhneVerkauf({ daysSinceSale: 2091, listedDays: 4 })).toBe(4);
    expect(tageOhneVerkauf({ daysSinceSale: 30, listedDays: 400 })).toBe(30);
    expect(zielspanne(art({ organicSold: 0, adSold: 0, daysSinceSale: 2091, listedDays: 4, price: 4.99, dbBeforeAds: 1 })).stufe).not.toBe("ladenhueter");
  });
  it("günstige Karte unter 5 € ab 90 Tagen ohne Verkauf: Ziel 20 % (Chris 02.01.2027)", () => {
    expect([d2(4.99, 60), d2(4.99, 91), d2(4.99, 200), d2(5.99, 91)]).toEqual([13, 20, 20, 13]);
    const z = zielspanne(art({ organicSold: 0, adSold: 0, daysSinceSale: null, listedDays: 100, price: 4.99, dbBeforeAds: 1 }));
    expect(z).toMatchObject({ stufe: "ladenhueter", min: 20, max: 20 });
    expect(zielspanne(art({ organicSold: 0, adSold: 0, daysSinceSale: null, listedDays: 100, price: 6.99, dbBeforeAds: 3 })).stufe).not.toBe("ladenhueter");
  });
  it("teure Karte (ab 30 €), schwach: Runde hebt höchstens bis 9 % an; günstige bis in die Spanne", () => {
    const schwach = (price: number) => art({ organicSold: 0, adSold: 0, organicImpressions: 0, adImpressions: 0, lowQuartileImpressions: 5, daysSinceSale: 40, listedDays: 60, price, dbBeforeAds: price * 0.6 });
    const teuer = planeRunde("2026-12-14", [schwach(45)], verlaufOf(entry({ rate: 5, since: "2026-10-01" }))).vorschlaege[0];
    expect(teuer).toMatchObject({ stufe: "schwach", aktion: "anheben", neuerSatz: 8 });
    expect(planeRunde("2026-12-14", [schwach(45)], verlaufOf(entry({ rate: 8, since: "2026-10-01" }))).vorschlaege[0]).toMatchObject({ aktion: "anheben", neuerSatz: 9 });
    expect(planeRunde("2026-12-14", [schwach(45)], verlaufOf(entry({ rate: 9, since: "2026-10-01" }))).vorschlaege[0].aktion).toBe("halten");
    expect(planeRunde("2026-12-14", [schwach(12)], verlaufOf(entry({ rate: 9, since: "2026-10-01" }))).vorschlaege[0]).toMatchObject({ aktion: "anheben", neuerSatz: 12 });
    // über 100 €: höchstens 8 %, ein höherer Regel-Satz wird gesenkt
    expect(planeRunde("2026-12-14", [schwach(150)], verlaufOf(entry({ rate: 11, since: "2026-10-01", source: "regel" }))).vorschlaege[0]).toMatchObject({ aktion: "senken", obergrenze: 8 });
  });
  it("Ladenhüter: Pause 7 Tage statt 14, ohne Bewertung abzuwarten", () => {
    const lh = art({ organicSold: 0, adSold: 0, daysSinceSale: 400, price: 8, dbBeforeAds: 4 });
    const h7 = verlaufOf(entry({ rate: 9, since: "2026-12-07", prevRate: 6, source: "regel", batch: "runde-2026-12-07" }));
    expect(planeRunde("2026-12-14", [lh], h7).vorschlaege[0]).toMatchObject({ aktion: "anheben", neuerSatz: 14 });
    const h3 = verlaufOf(entry({ rate: 9, since: "2026-12-11", source: "regel" }));
    expect(planeRunde("2026-12-14", [lh], h3).vorschlaege[0].aktion).toBe("warten");
    // Nicht-Ladenhüter bleiben bei 14 Tagen
    const normal = art({ organicSold: 0, adSold: 0, organicImpressions: 0, adImpressions: 0, lowQuartileImpressions: 5, daysSinceSale: 40, price: 8, dbBeforeAds: 4 });
    expect(planeRunde("2026-12-14", [normal], h7).vorschlaege[0].aktion).toBe("warten");
  });
  it("Ladenhüter über 365 Tage hebt in 3er-Schritten Richtung 15–20 % an; verkauft: normale Regel mit Deckel 13", () => {
    const lh = (tage: number) => art({ organicSold: 0, adSold: 0, daysSinceSale: tage, price: 8, dbBeforeAds: 4 });
    expect(planeRunde("2026-12-14", [lh(400)], verlaufOf(entry({ rate: 15, since: "2026-10-01", source: "regel" }))).vorschlaege[0]).toMatchObject({ aktion: "halten" });
    expect(planeRunde("2026-12-14", [lh(400)], verlaufOf(entry({ rate: 9, since: "2026-10-01", source: "regel" }))).vorschlaege[0]).toMatchObject({ aktion: "anheben", neuerSatz: 14 });
    // nach einem Verkauf (daysSinceSale klein): 18 % von der Regel gesetzt → zurück unter 13
    expect(planeRunde("2026-12-14", [lh(10)], verlaufOf(entry({ rate: 18, since: "2026-10-01", source: "regel" }))).vorschlaege[0]).toMatchObject({ aktion: "senken", obergrenze: 13 });
  });
  it("Anheben nur bei schwacher Sichtbarkeit / Ladenhüter und wenn die Marge es trägt", () => {
    const lade = art({ organicSold: 0, adSold: 0, daysSinceSale: 300 });
    const r = planeRunde("2026-12-14", [lade], new Map()).vorschlaege[0];
    expect(r).toMatchObject({ aktion: "anheben", rate: 9, neuerSatz: 12, schritt: 3 });
    // schon 13: in der Spanne
    expect(planeRunde("2026-12-14", [lade], verlaufOf(entry({ rate: 13, since: "2026-10-01" }))).vorschlaege[0].aktion).toBe("halten");
    // Ladenhüter mit kleinem DB wird trotzdem angehoben (Chris 12.12.2026, freigegeben)
    const eng = art({ organicSold: 0, adSold: 0, daysSinceSale: 300, price: 4.99, dbBeforeAds: 0.5 });
    expect(planeRunde("2026-12-14", [eng], verlaufOf(entry({ rate: 3, since: "2026-10-01" }))).vorschlaege[0]).toMatchObject({ aktion: "anheben", neuerSatz: 8 });
    // Schwach (kein Ladenhüter), Marge trägt es nicht: halten
    const schwach = art({ organicSold: 0, adSold: 0, daysSinceSale: 60, price: 4.99, dbBeforeAds: 0.5, organicImpressions: 0, adImpressions: 0 });
    const re = planeRunde("2026-12-14", [schwach], verlaufOf(entry({ rate: 3, since: "2026-10-01" }))).vorschlaege[0];
    expect(re.aktion).toBe("halten");
    expect(re.grund).toContain("Marge");
    // ein gut laufender Artikel unter der Spanne wird nicht angehoben
    expect(planeRunde("2026-12-14", [art({ organicSold: 1, adSold: 9 })], verlaufOf(entry({ rate: 5, since: "2026-10-01" }))).vorschlaege[0].aktion).toBe("halten");
  });
  it("DB-Obergrenze: Satz darüber wird gesenkt, auch innerhalb der 14 Tage und trotz Bremse", () => {
    const eng = art({ price: 4.99, dbBeforeAds: 1.2, organicSold: 1, adSold: 9 }); // Obergrenze 8,4
    const h = verlaufOf(entry({ rate: 9, since: "2026-12-10", source: "hand" }));
    const r = planeRunde("2026-12-14", [eng], h, { bremse: gesamtbremse(1) }).vorschlaege[0];
    expect(r).toMatchObject({ aktion: "senken", neuerSatz: 8.4 });
    expect(r.grund).toContain("Obergrenze 8,4 %");
  });
  it("Test läuft / kein Bestand / inaktiv: Satz bleibt", () => {
    const p = (o: Partial<RegelArtikel>) => planeRunde("2026-12-14", [art(o)], new Map()).vorschlaege[0];
    expect(p({ inTest: true }).grund).toBe("Test läuft, Satz bleibt");
    expect(p({ stock: 0 }).aktion).toBe("halten");
    expect(p({ active: false }).aktion).toBe("halten");
  });
});

describe("Gesamtbremse", () => {
  it("unter 90 % der Basis (7,4) keine Senkungen", () => {
    expect(gesamtbremse(6.6).aktiv).toBe(true);
    expect(gesamtbremse(6.7).aktiv).toBe(false);
    expect(gesamtbremse(null).aktiv).toBe(false);
    const r = planeRunde("2026-12-14", [art()], new Map(), { bremse: gesamtbremse(5) }).vorschlaege[0];
    expect(r.aktion).toBe("halten");
    expect(r.grund).toContain("Gesamtbremse");
  });
});

describe("Bewertung nach 2 Wochen", () => {
  const aend: Aenderung = { articleId: "a1", von: 9, nach: 7, zielErreicht: false, dbJeStueck: 3 };
  const vorher = [wo({ adSold: 2, organicSold: 2, adImpressions: 500, adRevenue: 20 }), wo({ adSold: 2, organicSold: 2, adImpressions: 500, adRevenue: 20 })];
  const gruppe = { vorher: wo({ adSold: 50, organicSold: 50, adImpressions: 20000 }), nachher: wo({ adSold: 45, organicSold: 45, adImpressions: 18000 }), artikel: 40 };

  it("Verkauf hält: Netto positiv, Ziel nicht erreicht → weiter (Ersparnis 0,40 € = 2 Punkte × 20 € Umsatz je Woche)", () => {
    const nachher = [wo({ adSold: 2, organicSold: 2, adImpressions: 480, adRevenue: 20 }), wo({ adSold: 2, organicSold: 2, adImpressions: 470, adRevenue: 20 })];
    const b = bewerte(aend, vorher, nachher, gruppe);
    // erwartet: 8 Stück × 0,9 = 7,2; tatsächlich 8 → Mehrverkauf, Verlust (7,2−8) × 3 € ÷ 2 Wochen = −1,20 €
    expect(b).toMatchObject({ ersparnis: 0.4, verlust: -1.2, netto: 1.6, entscheidung: "weiter", stueckErwartet: 3.6, stueckNachher: 4 });
  });
  it("Verkauf bricht ein: Netto negativ → zurück", () => {
    const nachher = [wo({ adSold: 1, organicSold: 0, adImpressions: 450, adRevenue: 10 }), wo({ adSold: 0, organicSold: 1, adImpressions: 450, adRevenue: 0 })];
    const b = bewerte(aend, vorher, nachher, gruppe);
    // erwartet 7,2, tatsächlich 2 → Verlust 5,2 × 3 ÷ 2 = 7,80; Ersparnis 0,02 × 10 ÷ 2 = 0,10
    expect(b).toMatchObject({ ersparnis: 0.1, verlust: 7.8, netto: -7.7, entscheidung: "zurück" });
    expect(b.grund).toContain("Netto −7,70 €/Woche");
  });
  it("wenig Verkauf (unter 3 erwarteten Stück in 2 Wochen): kein „zurück“ wegen eines Einzelverkaufs, nur bei Impressions-Einbruch", () => {
    const wenigVorher = [wo({ adSold: 1, organicSold: 0, adImpressions: 500, adRevenue: 10 }), wo({ adSold: 0, organicSold: 1, adImpressions: 500, adRevenue: 0 })];
    const ohneVerkauf = [wo({ adSold: 0, organicSold: 0, adImpressions: 480, adRevenue: 0 }), wo({ adSold: 0, organicSold: 0, adImpressions: 470, adRevenue: 0 })];
    const b = bewerte(aend, wenigVorher, ohneVerkauf, null);
    expect(b.entscheidung).toBe("halten");
    expect(b.grund).toContain("zu wenig Verkauf");
    const einbruch = [wo({ adSold: 0, organicSold: 0, adImpressions: 200, adRevenue: 0 }), wo({ adSold: 0, organicSold: 0, adImpressions: 200, adRevenue: 0 })];
    expect(bewerte(aend, wenigVorher, einbruch, null).entscheidung).toBe("zurück");
  });
  it("Ladenhüter angehoben: deutlich mehr gesehen, aber kein Verkauf → zurück (Preis/Interesse); ohne mehr Sichtbarkeit halten", () => {
    const hoch: Aenderung = { articleId: "a1", von: 11, nach: 15, zielErreicht: true, dbJeStueck: 5 };
    const nichts = [wo({ adImpressions: 100 }), wo({ adImpressions: 100 })];
    const gesehen = [wo({ adImpressions: 200 }), wo({ adImpressions: 180 })];
    const b = bewerte(hoch, nichts, gesehen, null);
    expect(b.entscheidung).toBe("zurück");
    expect(b.grund).toContain("kein Verkauf");
    expect(bewerte(hoch, nichts, [wo({ adImpressions: 110 }), wo({ adImpressions: 100 })], null).entscheidung).toBe("halten");
  });
  it("Zielspanne erreicht und Netto positiv → halten", () => {
    const nachher = [wo({ adSold: 2, organicSold: 2, adRevenue: 20, adImpressions: 500 }), wo({ adSold: 2, organicSold: 2, adRevenue: 20, adImpressions: 500 })];
    expect(bewerte({ ...aend, zielErreicht: true }, vorher, nachher, gruppe).entscheidung).toBe("halten");
  });
  it("Vergleichsgruppe gleicht den Gesamttrend aus: sinkt die Gruppe auch um 50 %, ist ein Rückgang um 50 % kein Verlust", () => {
    const gruppeSchwach = { vorher: wo({ adSold: 50, organicSold: 50, adImpressions: 20000 }), nachher: wo({ adSold: 25, organicSold: 25, adImpressions: 10000 }), artikel: 40 };
    const nachher = [wo({ adSold: 1, organicSold: 1, adImpressions: 250, adRevenue: 10 }), wo({ adSold: 1, organicSold: 1, adImpressions: 250, adRevenue: 10 })];
    const b = bewerte(aend, vorher, nachher, gruppeSchwach);
    expect(b.stueckErwartet).toBe(2);
    expect(b.stueckNachher).toBe(2);
    expect(b.verlust).toBe(0);
    expect(b.netto).toBeGreaterThan(0);
    expect(b.entscheidung).toBe("weiter");
    // ohne Vergleichsgruppe wäre es ein Einbruch
    const ohne = bewerte(aend, vorher, nachher, null);
    expect(ohne.entscheidung).toBe("zurück");
  });
  it("zu dünne Vergleichsgruppe (unter 10 Stück) wird nicht zur Bereinigung benutzt", () => {
    const dünn = { vorher: wo({ adSold: 3 }), nachher: wo({ adSold: 0 }), artikel: 2 };
    const nachher = vorher;
    expect(bewerte(aend, vorher, nachher, dünn).stueckErwartet).toBe(4);
  });
  it("Impressions mehr als 30 % und Stück mehr als 25 % gesunken → zurück, auch bei positivem Netto", () => {
    const nachher = [wo({ adSold: 1, organicSold: 1, adImpressions: 200, adRevenue: 200 }), wo({ adSold: 1, organicSold: 1, adImpressions: 200, adRevenue: 200 })];
    const b = bewerte({ ...aend, dbJeStueck: 0 }, vorher, nachher, null);
    expect(b.netto).toBeGreaterThan(0);
    expect(b.entscheidung).toBe("zurück");
    expect(b.grund).toContain("Impressions");
  });
  it("Anheben ohne Mehrverkauf → zurück; mit Mehrverkauf und positivem Netto → weiter", () => {
    const hoch: Aenderung = { articleId: "a1", von: 9, nach: 11, zielErreicht: false, dbJeStueck: 3 };
    const gleich = bewerte(hoch, vorher, vorher.map((w) => ({ ...w, adRevenue: 30 })), null);
    expect(gleich.entscheidung).toBe("zurück");
    expect(gleich.grund).toContain("ohne Mehrverkauf");
    const mehr = [wo({ adSold: 3, organicSold: 2, adRevenue: 20 }), wo({ adSold: 3, organicSold: 2, adRevenue: 20 })];
    const b = bewerte(hoch, vorher, mehr, null);
    // Mehrgebühr 0,02 × 20 = 0,40 €/Woche (Ersparnis −0,40), Mehr-DB: 2 Stück × 3 € ÷ 2 = 3,00 € (Verlust −3,00)
    expect(b).toMatchObject({ ersparnis: -0.4, verlust: -3, netto: 2.6, entscheidung: "weiter" });
  });
  it("fehlende Wochen: offen", () => {
    expect(bewerte(aend, vorher.slice(0, 1), vorher, null).entscheidung).toBe("offen");
  });
});

describe("Zurück und Sweetspot-Sperre", () => {
  const zurueckBew = { entscheidung: "zurück", grund: "Netto −3,40 €/Woche", netto: -3.4 } as Bewertung;
  it("Bewertung zurück → alter Satz mit Grund; danach 60 Tage keine Senkung", () => {
    const h = verlaufOf(entry({ rate: 7, prevRate: 9, since: "2026-12-14", batch: "runde-2026-12-14", reason: "Runde 14.12.: …" }));
    const r = planeRunde("2026-12-28", [art()], h, { bewertungen: new Map([["a1", zurueckBew]]) }).vorschlaege[0];
    expect(r).toMatchObject({ aktion: "zurück", rate: 7, neuerSatz: 9 });
    expect(r.grund).toContain("zurück auf 9,0 %: Netto −3,40 €/Woche");
    // nach dem Zurück-Eintrag: gesperrt bis 27.02.
    const nach = verlaufOf(entry({ rate: 9, prevRate: 7, since: "2026-12-28", batch: "runde-2026-12-28", reason: r.grund }));
    const gesperrt = planeRunde("2027-01-25", [art()], nach).vorschlaege[0];
    expect(gesperrt.aktion).toBe("halten");
    expect(gesperrt.grund).toContain("Sweetspot gesperrt bis 26.02.");
    expect(planeRunde("2027-03-01", [art()], nach).vorschlaege[0].aktion).toBe("senken");
  });
  it("Änderung noch nicht bewertbar: warten", () => {
    const h = verlaufOf(entry({ rate: 7, prevRate: 9, since: "2026-12-14", batch: "runde-2026-12-14" }));
    const r = planeRunde("2026-12-28", [art()], h).vorschlaege[0];
    expect(r.aktion).toBe("warten");
    expect(r.grund).toContain("Bewertung");
  });
});

describe("Bilanz", () => {
  const b = (netto: number, ersparnis: number, verlust: number, entscheidung: Bewertung["entscheidung"]): Bewertung => ({ entscheidung, netto, ersparnis, verlust, impressionen: null, stueckVeraenderung: null, stueckVorher: 0, stueckErwartet: 0, stueckNachher: 0, grund: "" });
  it("summiert gehaltene Änderungen je Woche und rechnet das Aufgelaufene", () => {
    const r = bilanz(
      [
        { articleId: "a", tag: "2026-12-14", bewertung: b(2, 3, 1, "halten"), zurueck: false },
        { articleId: "b", tag: "2026-12-14", bewertung: b(-1, 0.5, 1.5, "zurück"), zurueck: true },
        { articleId: "c", tag: "2026-12-28", bewertung: b(0, 0, 0, "offen"), zurueck: false },
      ],
      "2027-01-11",
    );
    expect(r).toMatchObject({ bewertet: 2, gehalten: 1, zurueck: 1, ersparnisWoche: 3, verlustWoche: 1, nettoWoche: 2 });
    // a: 2 € × 4 Wochen = 8, b: −1 € × 2 Testwochen = −2
    expect(r.aufgelaufen).toBe(6);
  });
});

describe("Neue Stufung: organische Impressions und Verkaufstempo (Chris, 18.12.2026)", () => {
  // 90 Tage: Stück je 30 Tage = Stück gesamt / 3
  const z = (o: Partial<RegelArtikel>) => zielspanne(art(o));
  it("Vorgabe ist Impressions und Tempo; nur der Schalter „verkaeufe“ schaltet zurück", () => {
    expect(grundgroesseAus(undefined)).toBe("impressionen");
    expect(grundgroesseAus(null)).toBe("impressionen");
    expect(grundgroesseAus("quatsch")).toBe("impressionen");
    expect(grundgroesseAus("verkaeufe")).toBe("verkaeufe");
    expect(GRUNDGROESSE_KEY).toBe("ads.regelwerk.grundgroesse");
  });
  it("hohes Tempo allein (5 Stück in 90 Tagen, oberes Viertel) macht einen Renner: 4–6 %", () => {
    expect(z({ organicSold: 0, adSold: 5, organicImpressions: 0, adImpressions: 9000 })).toMatchObject({ stufe: "selbstlaeufer", min: 4, max: 6, grundgroesse: "impressionen" });
  });
  it("mittleres Tempo (4 Stück) ohne organische Impressions: „läuft“ 6–8 %; 3 Stück (gerade regelmäßig): normal 8–10 %", () => {
    expect(z({ organicSold: 0, adSold: 4, organicImpressions: 0, adImpressions: 9000 })).toMatchObject({ stufe: "laeufer", min: 6, max: 8 });
    expect(z({ organicSold: 0, adSold: 3, organicImpressions: 0, adImpressions: 9000 })).toMatchObject({ stufe: "normal", min: 8, max: 10 });
  });
  it("organischer Impression-Anteil hebt die Stufe: ≥ 16 % + 1 Punkt, ≥ 50 % + 2 Punkte", () => {
    // 3 Stück (0 Punkte Tempo) + 20 % organisch (1 Punkt) → läuft
    expect(z({ organicSold: 0, adSold: 3, organicImpressions: 2000, adImpressions: 8000 }).stufe).toBe("laeufer");
    // 3 Stück + 60 % organisch (2 Punkte) → Renner
    expect(z({ organicSold: 0, adSold: 3, organicImpressions: 6000, adImpressions: 4000 }).stufe).toBe("selbstlaeufer");
    // unter 16 % bleibt es bei normal
    expect(z({ organicSold: 0, adSold: 3, organicImpressions: 1000, adImpressions: 9000 }).stufe).toBe("normal");
    expect(z({ organicSold: 0, adSold: 3, organicImpressions: 2000, adImpressions: 8000 }).organischerAnteil).toBeCloseTo(0.2);
  });
  it("viele organische Impressions ohne regelmäßigen Verkauf machen keinen Renner (Gate bleibt)", () => {
    expect(z({ organicSold: 0, adSold: 1, organicImpressions: 9000, adImpressions: 1000, daysSinceSale: 20 }).stufe).toBe("normal");
  });
  it("Ladenhüter, schwach und Preisdeckel gelten unverändert", () => {
    expect(z({ organicSold: 0, adSold: 0, daysSinceSale: 200 })).toMatchObject({ stufe: "ladenhueter", min: 13, max: 15 });
    expect(z({ organicSold: 0, adSold: 0, daysSinceSale: 120, organicImpressions: 100, adImpressions: 200, lowQuartileImpressions: 20 }).stufe).toBe("schwach");
    expect(z({ price: 4.99, dbBeforeAds: 0.5, organicSold: 0, adSold: 6 })).toMatchObject({ stufe: "selbstlaeufer", max: 3.5 });
  });
  it("Renner kommen in der Runde in die niedrigen Stufen; Grund nennt Impressions und Tempo", () => {
    const renner = art({ organicSold: 0, adSold: 6, organicImpressions: 0, adImpressions: 9000 });
    const v = planeRunde("2026-12-14", [renner], new Map()).vorschlaege[0];
    expect(v).toMatchObject({ aktion: "senken", stufe: "selbstlaeufer", neuerSatz: 6 });
    expect(v.grund).toBe("Runde 14.12.: organische Impressions 0 %, 2,0 Stück/30 T. → Ziel 4–6 %, −3 Punkte");
  });
  it("Artikel in laufenden Tests (Sichtbarkeits-, Spar-, Ladenhüter-Test) werden nicht angefasst", () => {
    const imTest = art({ organicSold: 0, adSold: 6, organicImpressions: 0, adImpressions: 9000, inTest: true });
    for (const g of ["impressionen", "verkaeufe"] as const) {
      const v = planeRunde("2026-12-14", [imTest], new Map(), { grundgroesse: g }).vorschlaege[0];
      expect(v).toMatchObject({ aktion: "halten", neuerSatz: 9, rate: 9, grund: "Test läuft, Satz bleibt" });
    }
  });
});

describe("Testballon: Abverkauf 3,99 € und Handsätze ab 15 % bleiben unberührt (Chris, 18.12.2026)", () => {
  const renner = { organicSold: 0, adSold: 6, organicImpressions: 0, adImpressions: 9000 };
  const grund = "Testballon (Abverkauf 3,99 € / Handsatz ab 15 %): Satz bleibt, das Regelwerk fasst ihn nicht an";
  it("Angebotspreis 3,99 €: halten, auch wenn der Satz weit über der Spanne liegt", () => {
    const h = verlaufOf(entry({ rate: 20, since: "2026-12-10", source: "hand" }));
    for (const g of ["impressionen", "verkaeufe"] as const) {
      const v = planeRunde("2026-12-14", [art({ ...renner, price: 3.99, dbBeforeAds: 2 })], h, { grundgroesse: g }).vorschlaege[0];
      expect(v).toMatchObject({ aktion: "halten", rate: 20, neuerSatz: 20, grund });
    }
  });
  it("von Hand gesetzter Satz ab 15 %: halten, auch bei anderem Preis, solange die Karte Ladenhüter ist", () => {
    const h = verlaufOf(entry({ rate: 15, since: "2026-12-10", source: "hand" }));
    expect(planeRunde("2026-12-14", [art({ ...renner, daysSinceSale: 300 })], h).vorschlaege[0]).toMatchObject({ aktion: "halten", neuerSatz: 15, grund });
  });
  it("Handsatz ab 15 % schützt nicht mehr, sobald die Karte verkauft wurde (Chris 31.12.2026)", () => {
    const h = verlaufOf(entry({ rate: 15, since: "2026-11-01", source: "hand" }));
    expect(planeRunde("2026-12-14", [art({ ...renner, daysSinceSale: 20 })], h).vorschlaege[0].aktion).not.toBe("halten");
  });
  it("Ladenhüter-Werbung (ABVERKAUF_ARTIKEL) und Ladenhüter mit Satz < 15 %: Artikel der Liste bleiben, andere nicht betroffen", () => {
    const id = "cms2ttwds00267dqa1g3b9na4";
    expect(planeRunde("2026-12-14", [art({ ...renner, articleId: id })], new Map()).vorschlaege[0]).toMatchObject({ aktion: "halten", grund });
    // ein normaler Renner mit Regel-Satz 9 % wird weiter behandelt
    expect(planeRunde("2026-12-14", [art({ ...renner })], new Map()).vorschlaege[0].aktion).toBe("senken");
  });
});
