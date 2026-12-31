import { describe, expect, it } from "vitest";
import { verkaufstempoMonat, weightedMonthlyPace } from "../dashboard/pace";
import { andereVersionText, baueRadar, bestandTage, bestellMenge, kartenName, leerSeitTagen, radarRegelTexte, RADAR_REGELN, verlaufMonate, type RadarArtikel } from "./radar";

const NOW = new Date("2026-12-05T10:00:00Z");
const tageVor = (n: number) => new Date(NOW.getTime() - n * 86_400_000);
/** Verkäufe: je (Tage vor heute, Stück). */
const v = (...l: [number, number?][]) => l.map(([t, q]) => ({ soldAt: tageVor(t), qty: q ?? 1 }));
/** Sechs Verkäufe in sechs verschiedenen Monaten: Renner mit 6 Stück im Jahr (Chris, 06.12.2026: Renner ab 6). */
const RENNER_VK = v([10], [40], [70], [100], [150], [200]);

const art = (o: Partial<RadarArtikel> = {}): RadarArtikel => ({
  id: "a1",
  nameRaw: "Yu-Gi-Oh! GLVI-DE001 Karte Alpha Ultra Rare DE",
  setCode: "GLVI-DE001",
  stock: 0,
  active: true,
  hidden: false,
  // 6 Stück/Jahr × 5 € ergibt ca. 0,58 € entgangenen Gewinn je Woche: über der Grenze von 0,50 €.
  unitProfit: 5,
  ek: 2,
  verkaeufe: RENNER_VK,
  bestandTage365: 365,
  bestandTage120: 120,
  leerSeitTage: 12,
  reorderedAt: null,
  reorderedQty: null,
  snoozeUntil: null,
  discontinuedAt: null,
  desiredStock: null,
  minStock: null,
  cardmarketUrl: "https://cm/a1",
  ...o,
});
const radar = (l: RadarArtikel[]) => baueRadar(l, NOW);

describe("Höchstens zahlen", () => {
  const h = { vk: 20, topf19: 12, topf25a: 12, marge19: 8, marge25a: 8 };
  it("reicht die Zahl bis in Jetzt und Gelegenheit durch; ohne Marktwert null", () => {
    expect(radar([art({ hoechst: h })]).jetzt[0].hoechst).toEqual(h);
    expect(radar([art()]).jetzt[0].hoechst).toBeNull();
    expect(radar([art({ hoechst: h, verkaeufe: v([20], [60]) })]).gelegenheit[0].hoechst).toEqual(h);
  });
});

describe("Renner und Jetzt nachbestellen", () => {
  it("Renner (6 Stück in 6 Monaten) mit Bestand 0 landet in Jetzt", () => {
    const r = radar([art()]);
    expect(r.jetzt.map((z) => z.id)).toEqual(["a1"]);
    expect(r.kennzahlen.leer).toBe(1);
  });
  it("Gelegenheitskarte (2 Verkäufe) landet NICHT in Jetzt, sondern in Gelegenheit", () => {
    const r = radar([art({ verkaeufe: v([20], [60]) })]);
    expect(r.jetzt).toHaveLength(0);
    expect(r.gelegenheit.map((z) => z.id)).toEqual(["a1"]);
  });
  it("Grenze: 5 Stück ist kein Renner, 6 Stück schon", () => {
    expect(radar([art({ verkaeufe: v([20], [60], [100], [150], [200]) })]).jetzt).toHaveLength(0);
    expect(radar([art({ verkaeufe: v([20], [60], [100], [150], [200], [250]) })]).jetzt).toHaveLength(1);
  });
  it("Grenze: 6 Stück in nur 2 Monaten ist kein Renner (Großeinkauf)", () => {
    const r = radar([art({ verkaeufe: v([20, 3], [60, 3]) })]);
    expect(r.jetzt).toHaveLength(0);
    expect(r.gelegenheit).toHaveLength(1);
  });
  it("Verkäufe älter als 365 Tage zählen nicht zum Renner", () => {
    expect(radar([art({ verkaeufe: v([20], [60], [100], [150], [200], [400]) })]).jetzt).toHaveLength(0);
  });
  it("Renner, der seit 200 Tagen leer ist, bleibt Renner: Tempo kommt aus den Bestandstagen", () => {
    // 6 Stück in 120 Tagen mit Bestand (365 − 245 leere Tage): 1 Stück je 20 Tage
    const a = art({ verkaeufe: v([210], [240], [270], [300], [330], [350]), bestandTage365: 120, bestandTage120: 0, leerSeitTage: 200 });
    const r = radar([a]);
    expect(r.jetzt).toHaveLength(1);
    // gleiche Rechnung wie die Artikelseite: gewichtetes Tempo, hochgerechnet auf die Bestandstage
    expect(r.jetzt[0].tempoMonat).toBeCloseTo(verkaufstempoMonat(a.verkaeufe, 120, NOW), 1);
    expect(r.jetzt[0].leerSeitTage).toBe(200);
    // hochgerechnet auf die Bestandstage, aber höchstens auf das Doppelte (Deckel seit 15.12.)
    expect(r.jetzt[0].tempoMonat).toBeCloseTo(weightedMonthlyPace(a.verkaeufe, NOW) * 2, 1);
  });
  it("Sortierung nach „entgeht je Woche“ absteigend", () => {
    const r = radar([
      art({ id: "lahm", nameRaw: "Yu-Gi-Oh! AAAA-DE001 Lahm Rare DE", unitProfit: 5, verkaeufe: RENNER_VK }),
      art({ id: "flott", nameRaw: "Yu-Gi-Oh! BBBB-DE001 Flott Rare DE", unitProfit: 8, verkaeufe: RENNER_VK }),
    ]);
    expect(r.jetzt.map((z) => z.id)).toEqual(["flott", "lahm"]);
    expect(r.jetzt[0].entgehtWoche).toBeCloseTo((verkaufstempoMonat(RENNER_VK, 365, NOW) / 30.4375) * 7 * 8, 1);
    expect(r.kennzahlen.entgehtWoche).toBeGreaterThan(0);
  });
  it("Gewinn ≤ 0 (bekannt) ist überall ausgeschlossen, unbekannter Gewinn nicht", () => {
    const r = radar([art({ id: "x", unitProfit: 0 }), art({ id: "y", unitProfit: -1 }), art({ id: "z", unitProfit: null })]);
    expect(r.jetzt.map((z) => z.id)).toEqual(["z"]);
    expect(r.rennerListe.map((z) => z.id)).toEqual(["z"]);
  });
  it("inaktiv und ausgeblendet fallen heraus", () => {
    expect(radar([art({ active: false }), art({ id: "h", hidden: true })]).jetzt).toHaveLength(0);
  });
  it("gerade nachbestellt: nicht in Jetzt, aber in der Renner-Liste als „bestellt“", () => {
    const r = radar([art({ reorderedAt: tageVor(2), reorderedQty: 4 })]);
    expect(r.jetzt).toHaveLength(0);
    expect(r.rennerListe[0]).toMatchObject({ id: "a1", statusText: "bestellt", ton: "mute" });
  });
  it("zurückgestellt: aus Jetzt und Bald raus", () => {
    expect(radar([art({ snoozeUntil: new Date(NOW.getTime() + 86_400_000) })]).jetzt).toHaveLength(0);
    expect(radar([art({ snoozeUntil: new Date(NOW.getTime() - 86_400_000) })]).jetzt).toHaveLength(1);
  });
});

describe("Mindestgewinn je Woche (entgeht ≥ 0,50 €)", () => {
  // 6 Stück/Jahr × 3 € = ca. 0,35 € je Woche: unter der Grenze.
  it("leerer Renner mit bekanntem Gewinn und entgeht < 0,50 €: nicht in Jetzt, aber Gelegenheit und Renner-Liste", () => {
    const r = radar([art({ unitProfit: 3 })]);
    expect(r.jetzt).toHaveLength(0);
    expect(r.kennzahlen.leer).toBe(0);
    expect(r.gelegenheit.map((z) => z.id)).toEqual(["a1"]);
    expect(r.rennerListe[0]).toMatchObject({ id: "a1", statusText: "leer", ton: "crit" });
    expect(r.kennzahlen.rennerGesamt).toBe(1);
  });
  it("gleiche Lage mit unbekanntem Gewinn: bleibt in Jetzt", () => {
    const r = radar([art({ unitProfit: null })]);
    expect(r.jetzt.map((z) => z.id)).toEqual(["a1"]);
    expect(r.gelegenheit).toHaveLength(0);
  });
  it("Grenze: genau 0,50 € je Woche bleibt in Jetzt (Vergleich ist <)", () => {
    // Gewinn je Stück so gewählt, dass das Tempo (84 Bestandstage) genau 0,50 € je Woche ergibt
    const gewinn = 0.5 / ((verkaufstempoMonat(RENNER_VK, 84, NOW) / 30.4375) * 7);
    const r = radar([art({ unitProfit: gewinn, bestandTage365: 84 })]);
    expect(r.jetzt.map((z) => z.id)).toEqual(["a1"]);
    expect(r.jetzt[0].entgehtWoche).toBe(RADAR_REGELN.minEntgehtWoche);
    expect(r.gelegenheit).toHaveLength(0);
  });
  it("Bald-leer-Renner unter 0,50 €: Gelegenheit statt Bald", () => {
    const dicht = v([5], [15], [30], [45], [60], [75], [90], [105], [120], [150], [180], [210]);
    // 12 Stück/Jahr × 1 € = ca. 0,23 € je Woche; Bestand 1 ist knapp (ca. 30 Tage)
    const r = radar([art({ stock: 1, unitProfit: 1, verkaeufe: dicht })]);
    expect(r.bald).toHaveLength(0);
    expect(r.jetzt).toHaveLength(0);
    expect(r.gelegenheit.map((z) => z.id)).toEqual(["a1"]);
    expect(r.rennerListe[0]).toMatchObject({ id: "a1", ton: "warn" });
    // mit höherem Gewinn bleibt er in Bald
    expect(radar([art({ stock: 1, unitProfit: 5, verkaeufe: dicht })]).bald).toHaveLength(1);
  });
});

describe("Abverkauf: kein Nachkauf nach einem halben Jahr ohne Verkauf", () => {
  it("leere Karte mit letztem Verkauf vor 200 Tagen: keine Gelegenheit; vor 20 Tagen schon", () => {
    expect(radar([art({ verkaeufe: v([200]) })]).gelegenheit).toEqual([]);
    expect(radar([art({ verkaeufe: v([20]) })]).gelegenheit.map((z) => z.id)).toEqual(["a1"]);
  });
});

describe("Bald leer", () => {
  // Tempo: 6 Stück / 365 Tage = ca. 0,5 je Monat; Bestand 1 reicht dann ca. 2 Monate: nicht knapp. Dichtere Verkäufe machen es knapp.
  const dicht = v([5], [15], [30], [45], [60], [75], [90], [105], [120], [150], [180], [210]);
  it("Renner mit Bestand und Reichweite unter 6 Wochen", () => {
    const r = radar([art({ stock: 1, verkaeufe: dicht })]);
    expect(r.bald.map((z) => z.id)).toEqual(["a1"]);
    expect(r.jetzt).toHaveLength(0);
    expect(r.bald[0].reichweiteTage).toBeLessThan(42);
  });
  it("genug Bestand: weder Jetzt noch Bald", () => {
    const r = radar([art({ stock: 10, verkaeufe: dicht })]);
    expect(r.bald).toHaveLength(0);
    expect(r.kennzahlen.rennerVorraetig).toBe(1);
    expect(r.kennzahlen.rennerGesamt).toBe(1);
  });
  it("Sortierung nach Reichweite aufsteigend", () => {
    const r = radar([art({ id: "b", nameRaw: "Yu-Gi-Oh! BBBB-DE001 Bee Rare DE", stock: 1.2, verkaeufe: dicht }), art({ id: "a", nameRaw: "Yu-Gi-Oh! AAAA-DE001 Ay Rare DE", stock: 1, verkaeufe: dicht })]);
    expect(r.bald.map((z) => z.id)).toEqual(["a", "b"]);
  });
  it("Menge: Soll-Bestand minus Bestand, sonst 3 Monate Tempo, mindestens 1", () => {
    expect(bestellMenge({ stock: 1, desiredStock: 6, minStock: null }, 0.5)).toBe(5);
    expect(bestellMenge({ stock: 0, desiredStock: null, minStock: null }, 2)).toBe(6);
    expect(bestellMenge({ stock: 5, desiredStock: null, minStock: null }, 0.2)).toBe(1);
    expect(bestellMenge({ stock: 0, desiredStock: 3, minStock: 5 }, 1)).toBe(3);
  });
});

describe("Ausgelaufen", () => {
  // früher 6 Stück (130 bis 360 Tage vor heute, also Renner), seit 120 Tagen keiner, Bestand da
  const frueher = v([130], [170], [200], [240], [300], [360]);
  it("früher ≥ 4, in 120 Tagen keiner, Bestand da: Ausgelaufen, nicht in Jetzt/Bald", () => {
    const r = radar([art({ stock: 2, verkaeufe: frueher, bestandTage120: 120 })]);
    expect(r.ausgelaufen.map((z) => z.id)).toEqual(["a1"]);
    expect(r.ausgelaufen[0]).toMatchObject({ frueher: 6, stock: 2, letzterVerkaufTage: 130 });
    expect(r.jetzt).toHaveLength(0);
    expect(r.bald).toHaveLength(0);
    expect(r.rennerListe).toHaveLength(0);
    expect(r.kennzahlen.ausgelaufen).toBe(1);
  });
  it("Grenze: 60 Bestandstage genügen, 59 nicht (dann nur leer, nicht ausgelaufen)", () => {
    expect(radar([art({ verkaeufe: frueher, bestandTage120: 60 })]).ausgelaufen).toHaveLength(1);
    const r = radar([art({ verkaeufe: frueher, bestandTage120: 59, unitProfit: 10 })]);
    expect(r.ausgelaufen).toHaveLength(0);
    expect(r.jetzt).toHaveLength(1);
  });
  it("ein Verkauf in den letzten 120 Tagen: nicht ausgelaufen", () => {
    expect(radar([art({ stock: 2, verkaeufe: [...frueher, ...v([30])], bestandTage120: 120 })]).ausgelaufen).toHaveLength(0);
  });
  it("früher nur 3 Stück: nicht ausgelaufen", () => {
    expect(radar([art({ stock: 2, verkaeufe: v([130], [180], [240]), bestandTage120: 120 })]).ausgelaufen).toHaveLength(0);
  });
});

describe("Abgehakt (discontinuedAt)", () => {
  it("ohne späteren Verkauf in keiner Gruppe, auch nicht Ausgelaufen", () => {
    const r = radar([art({ discontinuedAt: tageVor(5), verkaeufe: RENNER_VK.filter((x) => x.soldAt < tageVor(5)) })]);
    expect(r.jetzt.length + r.bald.length + r.ausgelaufen.length + r.gelegenheit.length + r.rennerListe.length).toBe(0);
    const frueher = v([130], [170], [200], [240], [300], [360]);
    const r2 = radar([art({ stock: 2, verkaeufe: frueher, bestandTage120: 120, discontinuedAt: tageVor(3) })]);
    expect(r2.ausgelaufen).toHaveLength(0);
  });
  it("mit Verkauf nach dem Abhaken zählt der Artikel wieder normal", () => {
    const r = radar([art({ discontinuedAt: tageVor(25) })]); // RENNER_VK hat einen Verkauf vor 10 Tagen
    expect(r.jetzt).toHaveLength(1);
  });
});

describe("Andere Version vorrätig", () => {
  const a = art({ id: "x", nameRaw: "Yu-Gi-Oh! SETX-DE001 Slifer der Himmelsdrache Ultra Rare DE", setCode: "SETX-DE001" });
  const b = art({ id: "y", nameRaw: "Yu-Gi-Oh! SETY-DE001 Slifer der Himmelsdrache Super Rare DE", setCode: "SETY-DE001", stock: 2, verkaeufe: [] });
  it("Hinweis mit Set und Stück, entgeht-Wert ehrlich, Sortierwert halbiert", () => {
    const r = radar([a, b]);
    const z = r.jetzt.find((x) => x.id === "x")!;
    expect(z.andereVersionen).toEqual([{ setCode: "SETY-DE001", stock: 2 }]);
    expect(z.entgehtSortWert).toBeCloseTo(z.entgehtWoche / 2, 1);
    expect(andereVersionText(z.andereVersionen)).toBe("Andere Version vorrätig: SETY-DE001, 2 Stück.");
  });
  it("halbierte Dringlichkeit ändert die Reihenfolge", () => {
    const gleichGut = art({ id: "z", nameRaw: "Yu-Gi-Oh! ZZZZ-DE001 Anderer Rare DE" });
    const r = radar([a, b, gleichGut]);
    expect(r.jetzt.map((x) => x.id)).toEqual(["z", "x"]);
  });
  it("andere Version ohne Bestand zählt nicht", () => {
    const r = radar([a, { ...b, stock: 0 }]);
    expect(r.jetzt.find((x) => x.id === "x")!.andereVersionen).toEqual([]);
  });
});

describe("Renner-Liste und Kennzahlen", () => {
  it("Top nach Gewinn im Jahr, höchstens 25, Status je Artikel", () => {
    const viele = Array.from({ length: 30 }, (_, i) => art({ id: `r${i}`, nameRaw: `Yu-Gi-Oh! AAAA-DE${String(i).padStart(3, "0")} Karte ${i} Rare DE`, unitProfit: 1 + i, stock: 10 }));
    const r = radar(viele);
    expect(r.rennerListe).toHaveLength(RADAR_REGELN.rennerListe);
    expect(r.rennerListe[0]).toMatchObject({ rang: 1, id: "r29", ton: "good", statusText: "10 St." });
    expect(r.kennzahlen.rennerGesamt).toBe(30);
    expect(r.kennzahlen.rennerVorraetig).toBe(30);
  });
  it("leer = rot „leer“", () => {
    expect(radar([art()]).rennerListe[0]).toMatchObject({ statusText: "leer", ton: "crit" });
  });
});

describe("Hilfen", () => {
  it("verlaufMonate: 12 Monate, ältester zuerst, aktueller zuletzt", () => {
    const l = verlaufMonate([{ soldAt: new Date("2026-12-01T00:00:00Z"), qty: 2 }, { soldAt: new Date("2026-01-15T00:00:00Z"), qty: 1 }, { soldAt: new Date("2025-12-31T00:00:00Z"), qty: 9 }], NOW);
    expect(l).toHaveLength(12);
    expect(l[11]).toBe(2);
    expect(l[0]).toBe(1);
    expect(l.reduce((s, x) => s + x, 0)).toBe(3);
  });
  it("leerSeitTagen wie bisher", () => {
    expect(leerSeitTagen(3, [], null, NOW)).toBeNull();
    expect(leerSeitTagen(0, [{ at: tageVor(12), before: 2, after: 0 }], null, NOW)).toBe(12);
    expect(leerSeitTagen(0, [], tageVor(30), NOW)).toBe(30);
  });
  it("bestandTage: ohne Bewegungen, mit Wechsel auf 0 und zurück, heute leer", () => {
    expect(bestandTage(5, [], null, NOW, 365)).toBe(365);
    expect(bestandTage(0, [], tageVor(100), NOW, 365)).toBe(265);
    const mv = [{ at: tageVor(200), before: 3, after: 0 }, { at: tageVor(150), before: 0, after: 4 }];
    expect(bestandTage(4, mv, null, NOW, 365)).toBe(315);
    expect(bestandTage(0, [{ at: tageVor(40), before: 2, after: 0 }], null, NOW, 120)).toBe(80);
    // Fenster beginnt mitten in einer Leer-Zeit
    expect(bestandTage(4, [{ at: tageVor(500), before: 3, after: 0 }, { at: tageVor(100), before: 0, after: 4 }], null, NOW, 365)).toBe(100);
  });
  it("bestandTage: ein Verkauf in einer „leeren“ Strecke beweist Bestand (Bewegungen lückenhaft)", () => {
    // Erste erfasste Bewegung 0 → 4 vor 30 Tagen, aber Verkäufe vor 300 und 120 Tagen: leer erst ab dem letzten Verkauf davor
    const mv = [{ at: tageVor(30), before: 0, after: 4 }];
    expect(bestandTage(4, mv, null, NOW, 365)).toBe(30);
    expect(bestandTage(4, mv, null, NOW, 365, [{ soldAt: tageVor(300) }, { soldAt: tageVor(120) }])).toBe(275);
    // Heute leer, letzter Verkauf vor 10 Tagen, Bewegung auf 0 schon vor 50 Tagen: leer erst seit dem Verkauf
    expect(bestandTage(0, [{ at: tageVor(50), before: 1, after: 0 }], null, NOW, 120, [{ soldAt: tageVor(10) }])).toBe(110);
  });
  it("kartenName ohne Vorsatz, Set und Seltenheit", () => {
    expect(kartenName("Yu-Gi-Oh! SETX-DE001 Slifer der Himmelsdrache Ultra Rare DE")).toBe("Slifer der Himmelsdrache");
  });
  it("Regeltext kommt aus den Konstanten", () => {
    const t = radarRegelTexte().map((x) => x.text).join(" ");
    expect(t).toContain(`${RADAR_REGELN.rennerMinStueck} Verkäufe`);
    expect(t).toContain(`${RADAR_REGELN.baldLeerWochen} Wochen`);
    expect(t).toContain(`${RADAR_REGELN.ausgelaufenTage} Tagen`);
  });
  it("Regeltext nennt Renner ab 6 Verkäufen und den Mindestgewinn 0,50 €", () => {
    const t = radarRegelTexte().map((x) => x.text).join(" ");
    expect(t).toContain("6 Verkäufe");
    expect(t).toContain("0,50 €");
  });
});
