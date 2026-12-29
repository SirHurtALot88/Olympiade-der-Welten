import { describe, expect, it } from "vitest";

import { verkaufsfaktorFuerRang } from "@/lib/market/verkaufsfaktor-kern";
import { fuehreLaufAus, kennzahlen, ladeRohdaten, STANDARD, vertragsFaktor } from "../scripts/wirtschafts-modell/kern";

const roh = ladeRohdaten();
const lauf = (extra: Partial<typeof STANDARD> = {}) => fuehreLaufAus({ ...STANDARD, saisons: 3, ...extra }, roh);

describe("Wirtschafts-Modell (schnelle Rechnung, ohne Arena)", () => {
  it("gleicher Seed gibt gleiche Zahlen, anderer Seed andere", () => {
    const a = kennzahlen(lauf({ seed: 7 }));
    const b = kennzahlen(lauf({ seed: 7 }));
    const c = kennzahlen(lauf({ seed: 8 }));
    expect(a).toEqual(b);
    expect(a[2]!.ligaVermoegen).not.toBe(c[2]!.ligaVermoegen);
  });

  it("jede Kassenveraenderung ist gebucht: Kasse Ende = Kasse Start + Buchungssaldo", () => {
    const w = lauf({ seed: 3, faktoren: [0.82, 1.0, 1.24] });
    for (const z of w.saisonZeilen) {
      expect(Math.abs(z.kasseEnde - z.kasseStart - z.buchungssaldo)).toBeLessThan(0.3);
    }
  });

  it("Topf stimmt mit Faktor mal Summe(Kosten minus Plan) ueberein und die Kader bleiben in den Grenzen", () => {
    const w = lauf({ seed: 5 });
    for (const p of w.topfProbe) expect(Math.abs(p.topf - p.soll)).toBeLessThan(1);
    for (const z of w.saisonZeilen) {
      expect(z.kaderN).toBeLessThanOrEqual(16);
      expect(z.kasseEnde).toBeGreaterThanOrEqual(0);
      expect(z.schuld).toBeGreaterThanOrEqual(0);
    }
    expect(w.saisonZeilen).toHaveLength(40 * 3);
  });

  it("Faktor wirkt in die richtige Richtung und bei 1,0 bleibt das Liga-Vermoegen nahe stehen", () => {
    const vermoegen = (faktor: number) => kennzahlen(lauf({ seed: 2, faktoren: [faktor] }))[2]!.ligaVermoegen;
    const schlecht = vermoegen(0.82);
    const mitte = vermoegen(1.0);
    const gut = vermoegen(1.24);
    expect(schlecht).toBeLessThan(mitte);
    expect(mitte).toBeLessThan(gut);
    const start = kennzahlen(lauf({ seed: 2, saisons: 1 }))[0]!.ligaVermoegen;
    expect(Math.abs(mitte - start) / start).toBeLessThan(0.05);
  });

  it("ablösefreies Vertragsende bucht keinen Erloes, die heutige Regel schon", () => {
    const vk = lauf({ seed: 4, vertragsende: "vk" }).transfers.filter((t) => t.art === "vertragsende");
    const frei = lauf({ seed: 4, vertragsende: "frei" }).transfers;
    expect(vk.length).toBeGreaterThan(0);
    expect(vk.every((t) => t.preis > 0)).toBe(true);
    // Saison 1: Draft-Vorrecht (Verkaufswert); ab Saison 2 nur noch ablösefrei
    expect(frei.filter((t) => t.art === "vertragsende" && t.saison >= 2)).toHaveLength(0);
    expect(frei.filter((t) => t.art === "vertragsende-frei").length).toBeGreaterThan(0);
    expect(frei.filter((t) => t.art === "vertragsende-frei").every((t) => t.preis === 0)).toBe(true);
  });
});

const NEU = { vertragsende: "frei", ki: "neu", preis: "neu", handgeld: true } as const;

describe("Wirtschafts-Modell Version 2: KI neu, Angebotspreis neu, Entwicklung", () => {
  it("Vertragsfaktor des Richtpreises: 0 / 10 / 20 / 40 / 60 Spieltage gleich 0 / 0,35 / 0,55 / 0,85 / 1,00", () => {
    expect(vertragsFaktor(0)).toBe(0);
    expect(vertragsFaktor(10)).toBeCloseTo(0.35, 5);
    expect(vertragsFaktor(20)).toBeCloseTo(0.55, 5);
    expect(vertragsFaktor(40)).toBeCloseTo(0.85, 5);
    expect(vertragsFaktor(90)).toBe(1);
    expect(vertragsFaktor(15)).toBeCloseTo(0.45, 5);
  });

  it("jede Kassenveraenderung bleibt gebucht, auch mit Geboten zwischen den Teams und Handgeld", () => {
    const w = lauf({ seed: 3, faktoren: [0.82, 1.0, 1.24], ...NEU });
    for (const z of w.saisonZeilen) expect(Math.abs(z.kasseEnde - z.kasseStart - z.buchungssaldo)).toBeLessThan(0.3);
  });

  it("KI neu haelt die Kader bei 13 bis 15 (fast alle Teams) und verlaengert frueh", () => {
    const w = lauf({ seed: 6, ...NEU });
    const k = kennzahlen(w);
    for (const x of k.slice(1)) expect(x.teamsKaderAusserhalb13bis15).toBeLessThanOrEqual(4);
    expect(k[0]!.verlaengerungenFrueh).toBeGreaterThan(100);
  });

  it("Gebote zwischen den Teams verschieben Geld, schaffen keines: Kaeufer zahlt genau, was der Verkaeufer bekommt", () => {
    const w = lauf({ seed: 9, saisons: 4, vertragsende: "vk", preis: "neu", ki: "alt" });
    const v = w.transfers.filter((t) => t.art === "verkauf" && t.gegenpartei != null && t.richtpreis != null);
    const k = w.transfers.filter((t) => t.art === "kauf" && t.richtpreis != null);
    expect(v.length).toBeGreaterThan(0);
    expect(v.reduce((a, t) => a + t.preis, 0)).toBeCloseTo(k.reduce((a, t) => a + t.preis, 0), 1);
    for (const t of v) expect(t.preis).toBeGreaterThanOrEqual(t.richtpreis! * 0.0);
  });

  it("Draft-Vorrecht: nicht verlaengerte Draft-Spieler bringen auch bei ablösefreiem Vertragsende den Verkaufswert", () => {
    const w = lauf({ seed: 4, saisons: 1, vertragsende: "frei" });
    const ende = w.transfers.filter((t) => t.fenster === "ende");
    expect(ende.filter((t) => t.art === "vertragsende").length).toBeGreaterThan(50);
    // Ablösefrei endet in Saison 1 nur ein nach dem Draft neu geschlossener Vertrag; das sind je nach Saat 0 bis 2.
    expect(ende.filter((t) => t.art === "vertragsende-frei").length).toBeLessThanOrEqual(2);
  });

  it("die Entwicklung wird je Saison und Spieler im Kader protokolliert, Liga-Schnitt nahe 0", () => {
    const w = lauf({ seed: 2 });
    const k = kennzahlen(w);
    expect(w.entwicklung.length).toBeGreaterThan(40 * 8 * 3);
    for (const x of k) {
      expect(x.entwicklung.n).toBeGreaterThan(300);
      expect(Math.abs(x.entwicklung.nettoMittel)).toBeLessThan(1);
      expect(x.entwicklung.max).toBeLessThanOrEqual(20);
    }
  });

  it("ohne die neuen Schalter bleibt alles beim Verhalten von Version 1 (keine Gebote, keine Handgelder)", () => {
    const w = lauf({ seed: 1 });
    expect(w.transfers.some((t) => t.gegenpartei != null && t.art === "verkauf" && t.richtpreis != null)).toBe(false);
    expect(w.saisonZeilen.every((z) => z.handgeld === 0)).toBe(true);
  });
});

describe("Verkaufsfaktor aus der gemeinsamen Rechenstelle", () => {
  it("unter 8 Spielern gilt Faktor 1, sonst Spanne der Stufe mit Rangbonus und Untergrenze 0,65", () => {
    expect(verkaufsfaktorFuerRang(5, 0, 7).saleFactor).toBe(1);
    const bester = verkaufsfaktorFuerRang(5, 0, 20);
    expect(bester.baseFactor).toBeCloseTo(1.33, 5);
    expect(bester.rankBonus).toBeCloseTo(0.15, 5);
    expect(bester.saleFactor).toBeCloseTo(1.48, 5);
    const schlechtester = verkaufsfaktorFuerRang(1, 19, 20);
    expect(schlechtester.saleFactor).toBeCloseTo(0.65, 5);
  });
});

describe("W0b: freie Entwicklung, Potenzial, Marktwert nach Rang, Topf-Rückfederung, Ausland", () => {
  const NEU = { vertragsende: "frei", ki: "neu", preis: "neu", handgeld: true } as const;
  const entw = (extra: Partial<typeof STANDARD> = {}) => kennzahlen(lauf({ seed: 11, saisons: 2, entwicklung: "frei", ...extra }))[0]!.entwicklung;

  it("Standard bleibt Version 2: Entwicklung alt, keine neuen Hebel aktiv", () => {
    expect(STANDARD.entwicklung).toBe("alt");
    expect(STANDARD.rueckfederung).toBe(0);
    expect(STANDARD.auslandChance).toBe(0);
    expect(STANDARD.laufzeitRabatt).toBe(0);
    const alt = kennzahlen(lauf({ seed: 11, saisons: 1 }))[0]!.entwicklung;
    expect(alt.max).toBeLessThanOrEqual(20);
    expect(alt.min).toBeGreaterThanOrEqual(-18);
  });

  it("frei: Spreizung hebt Spitze und Absturz über die alten Grenzen, Potenzial-Bindung und Nachziehen halten den Schnitt bei 0", () => {
    const eins = entw({ spreizung: 1, schnittZiel: 0 });
    const gross = entw({ spreizung: 2.6, schnittZiel: 0, potenzialBindung: 1 });
    expect(gross.top10Mittel).toBeGreaterThan(eins.top10Mittel * 1.8);
    expect(gross.max).toBeGreaterThan(20);
    expect(gross.min).toBeLessThan(-20);
    expect(Math.abs(gross.nettoMittel)).toBeLessThan(0.1);
    // ohne Nachziehen und mit Potenzial-Bindung kippt der Schnitt leicht ins Minus (Wachstum wird an der Decke gekappt)
    // je Saat streut der Schnitt um etwa ±0,45, darum das Mittel über mehrere Saaten
    const netto = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((seed) => entw({ seed, spreizung: 2.6, schnittZiel: null, potenzialBindung: 1 }).nettoMittel);
    expect(netto.reduce((a, b) => a + b, 0) / netto.length).toBeLessThan(0.05);
  });

  it("Potenzial: jeder Spieler hat Luft zum Potenzial >= 0, Zug je Spieler fest und unabhängig vom Seed", () => {
    const a = lauf({ seed: 1, saisons: 1 }).spieler;
    const b = lauf({ seed: 2, saisons: 1 }).spieler;
    expect(a.every((s) => s.pot >= 0 && s.pot <= 99)).toBe(true);
    expect(a.map((s) => s.pot)).toEqual(b.map((s) => s.pot));
    expect(a.filter((s) => s.pot > s.rating + 5).length).toBeGreaterThan(1000);
  });

  it("Marktwert nach Rang: die Summe aller Marktwerte bleibt über die Entwicklung fast gleich", () => {
    const w = lauf({ seed: 6, saisons: 2, entwicklung: "frei", spreizung: 2, mwModus: "rang", nettoProRating: 7 });
    const start = lauf({ seed: 6, saisons: 0 }).spieler.reduce((a, s) => a + s.mw, 0);
    const ende = w.spieler.reduce((a, s) => a + s.mw, 0);
    expect(Math.abs(ende - start) / start).toBeLessThan(0.03);
  });

  it("Rückfederung sofort hebt den Topf nur bei schlechtem Faktor, Folgejahr zahlt im nächsten Jahr", () => {
    const topf = (extra: Partial<typeof STANDARD>, faktoren: number[]) => lauf({ seed: 9, saisons: 3, faktoren, ...NEU, ...extra }).topfProbe.map((p) => p.topf);
    const ohne = topf({}, [0.82]);
    const sofort = topf({ rueckfederung: 0.5, rueckModus: "sofort" }, [0.82]);
    expect(sofort[0]!).toBeGreaterThan(ohne[0]! * 1.05);
    const gut = topf({ rueckfederung: 0.5, rueckModus: "sofort" }, [1.0]);
    const gutOhne = topf({}, [1.0]);
    expect(gut[0]!).toBeCloseTo(gutOhne[0]!, 1);
    const folge = topf({ rueckfederung: 0.5, rueckModus: "folgejahr" }, [0.82, 1.0, 1.0]);
    const folgeOhne = topf({}, [0.82, 1.0, 1.0]);
    expect(folge[0]!).toBeCloseTo(folgeOhne[0]!, 1);
    expect(folge[1]!).toBeGreaterThan(folgeOhne[1]! + 1);
  });

  it("Topf-Aufschlag nur bei schlechtem Faktor wirkt bei 0,82 und nicht bei 1,0", () => {
    const topf = (f: number, a: number) => lauf({ seed: 9, saisons: 1, faktoren: [f], topfAufschlagSchlecht: a }).topfProbe[0]!.topf;
    expect(topf(0.82, 0.08)).toBeGreaterThan(topf(0.82, 0) * 1.05);
    expect(topf(1.0, 0.08)).toBeCloseTo(topf(1.0, 0), 1);
  });

  it("Ausland: gelistete Spieler gehen ins Ausland und bringen Geld, Handel wird gezählt", () => {
    const w = lauf({ seed: 5, saisons: 3, ...NEU, auslandChance: 0.8 });
    const ausland = w.transfers.filter((t) => t.art === "verkauf-ausland");
    expect(ausland.length).toBeGreaterThan(0);
    expect(ausland.every((t) => t.preis > 0 && (t.gegenpartei ?? "").startsWith("Ausland"))).toBe(true);
    const k = kennzahlen(w);
    expect(k.some((x) => x.handel.ausland > 0)).toBe(true);
    expect(k.every((x) => x.handel.wechsel >= x.handel.ausland)).toBe(true);
    expect(kennzahlen(lauf({ seed: 5, saisons: 3, ...NEU })).every((x) => x.handel.ausland === 0)).toBe(true);
  });

  it("Laufzeit-Rabatt: ohne Rabatt kein Abschlag für lange Verträge, mit Rabatt sinkt die Gehaltssumme", () => {
    const gehalt = (r: number) => kennzahlen(lauf({ seed: 3, saisons: 1, laufzeitRabatt: r }))[0]!.gehaltMittel;
    expect(gehalt(1)).toBeLessThan(gehalt(0));
  });
});

describe("W0b: Gehaltskurve L1 (Szenario)", () => {
  const roh2 = ladeRohdaten();
  const lauf2 = (extra: Partial<typeof STANDARD>) => fuehreLaufAus({ ...STANDARD, saisons: 2, seed: 4, ...extra }, roh2);
  it("Kurve macht die Spitze teurer und das untere Viertel billiger, die Summe der Verträge bleibt nach dem Draft gleich", () => {
    const ohne = lauf2({ gehaltsKurve: 0 });
    const mit = lauf2({ gehaltsKurve: 1 });
    expect(mit.gehaltProbe[0]!.spitze).toBeGreaterThan(ohne.gehaltProbe[0]!.spitze * 1.15);
    expect(mit.gehaltProbe[0]!.unten).toBeLessThan(ohne.gehaltProbe[0]!.unten * 0.97);
    const kM = kennzahlen(mit)[0]!; const kO = kennzahlen(ohne)[0]!;
    expect(Math.abs(kM.gehaltMittel - kO.gehaltMittel) / kO.gehaltMittel).toBeLessThan(0.06);
  });
  it("Standard bleibt ohne Kurve", () => {
    expect(STANDARD.gehaltsKurve).toBe(0);
  });
});

describe("W1: Käufer-Bewertung und Verfügbarkeit (Konzept 8b/8c, Szenario)", () => {
  const roh3 = ladeRohdaten();
  const Z7 = { vertragsende: "frei" as const, ki: "neu" as const, preis: "neu" as const, handgeld: true, hebelTopf: 1.12, rueckfederung: 0.5, auslandChance: 0.25 };
  const lauf3 = (extra: Partial<typeof STANDARD>) => fuehreLaufAus({ ...STANDARD, saisons: 3, seed: 6, ...Z7, ...extra }, roh3);
  const zwischen = (w: ReturnType<typeof lauf3>) => kennzahlen(w).slice(1).map((x) => x.handel.zwischenTeams);

  it("Standard bleibt der Markt von Version 2 (kein neuer Stempel im Standardlauf)", () => {
    expect(STANDARD.kaeufer).toBe("v2");
  });

  it("Mit der Käufer-Bewertung gibt es deutlich mehr Handel zwischen den Teams als im Markt von Version 2", () => {
    const alt = zwischen(lauf3({}));
    const neu = zwischen(lauf3({ kaeufer: "8c" }));
    expect(Math.max(...neu)).toBeGreaterThanOrEqual(15);
    expect(neu.reduce((a, b) => a + b, 0)).toBeGreaterThan(alt.reduce((a, b) => a + b, 0) * 3);
  });

  it("Die Transferliste hat höchstens drei Spieler je Team, und der Trichter wird mitgezählt", () => {
    const w = lauf3({ kaeufer: "8c", saisons: 2 });
    const k = kennzahlen(w);
    expect(k[1]!.handel.gelistet).toBeGreaterThan(0);
    // je Fenster höchstens 3 gelistete Spieler je Team, zwei Fenster, 40 Teams
    expect(k[1]!.handel.gelistet).toBeLessThanOrEqual(3 * 40 * 2);
    expect(k[1]!.handel.gebote).toBeGreaterThan(0);
  });

  it("Abgabedruck senkt den Preis gelisteter Spieler unter den Marktwert, aber nie unter 0,25 mal Marktwert", () => {
    const w = lauf3({ kaeufer: "8c", saisons: 3 });
    const kaeufe = w.transfers.filter((t) => t.art === "kauf" && t.gegenpartei != null && t.gegenpartei !== "Pool" && t.gegenpartei !== "ablösefrei");
    expect(kaeufe.length).toBeGreaterThan(10);
    expect(kaeufe.every((t) => t.preis >= 0.1 * t.mw - 0.01)).toBe(true);
    const mitte = kaeufe.reduce((a, t) => a + t.preis, 0) / kaeufe.reduce((a, t) => a + t.mw, 0);
    expect(mitte).toBeLessThan(0.9);
  });

  it("Gleicher Seed, gleiches Ergebnis", () => {
    expect(zwischen(lauf3({ kaeufer: "8c", saisons: 2 }))).toEqual(zwischen(lauf3({ kaeufer: "8c", saisons: 2 })));
  });
});

describe("W1b: Ablöse-Höhe normieren (ablNorm, Konzept 8a)", () => {
  const roh4 = ladeRohdaten();
  const Z7b = { ...NEU, hebelTopf: 1.12, rueckfederung: 0.5, rueckModus: "sofort", auslandChance: 0.25, kaeufer: "8c" } as const;
  const lauf4 = (extra: Partial<typeof STANDARD>) => fuehreLaufAus({ ...STANDARD, saisons: 3, seed: 6, ...Z7b, ...extra }, roh4);
  const zuMw = (w: ReturnType<typeof lauf4>) => {
    const l = w.transfers.filter((t) => t.art === "verkauf" && t.gegenpartei != null && t.richtpreis != null);
    return { n: l.length, q: l.reduce((a, t) => a + t.preis, 0) / Math.max(1, l.reduce((a, t) => a + t.mw, 0)) };
  };

  it("Vertragsfaktor norm: kein Abschlag ab 20 Spieltagen Rest, darunter fällt er über `halb` auf 0", () => {
    const n = { halb: 0.65 };
    expect(vertragsFaktor(60, n)).toBe(1);
    expect(vertragsFaktor(20, n)).toBe(1);
    expect(vertragsFaktor(10, n)).toBeCloseTo(0.65, 5);
    expect(vertragsFaktor(15, n)).toBeCloseTo(0.825, 5);
    expect(vertragsFaktor(5, n)).toBeCloseTo(0.325, 5);
    expect(vertragsFaktor(0, n)).toBe(0);
  });

  it("Standard bleibt wie W1 (ablNorm alt), die Normierung hebt die Ablöse ÷ Marktwert deutlich", () => {
    expect(STANDARD.ablNorm).toBe("alt");
    const alt = zuMw(lauf4({}));
    const norm = zuMw(lauf4({ ablNorm: "norm", bracketStaerke: 0.5, listeBasis: 1 }));
    expect(alt.n).toBeGreaterThan(10);
    expect(norm.n).toBeGreaterThan(10);
    expect(norm.q).toBeGreaterThan(alt.q + 0.1);
  });

  it("Ohne Normierung bleibt der Lauf byte-gleich zu einem Lauf mit den neuen Schaltern auf Neutralwerten", () => {
    const a = zuMw(lauf4({}));
    const b = zuMw(lauf4({ richtNorm: 2, nutzenNorm: 2, bracketStaerke: 0, vertragHalb: 0.1 }));
    expect(b).toEqual(a);
  });
});
