import type { Adjustment, EuerMonat, Settings } from "./model";

export const DEFAULT_SETTINGS: Settings = {
  u26: 2000,
  qWE26: 20,
  qZ26: 30,
  g27: 6.4,
  g28: 9.1,
  qWE27: 37,
  qWE28: 35,
  qZ27: 35,
  qZ28: 34,
  // Anstieg der festen Betriebskosten je Jahr ab 2027, im Kern die Nebenkosten der Geschäftsräume (16 % der Hauskosten, Chris 06.12.2026).
  // Aus Chris' Haushaltsplanung (Strom teurer, Gas ohne Bonus, Wasser gleich, keine Nachzahlungen mehr, Eigentum statt Miete): Hauskosten 2027 und
  // 2028 je rund 490 € über dem Vorjahr (2026 ohne die Nachzahlung für 2025 und die Wasser-Erstattung), geschäftlich 16 % ≈ 80 € je Jahr (vorher Platzhalter 170).
  auf: 80,
  aktion: 175,
  aktionM: 3,
  aktionDez26: 1,
  // Umsatzsteuer ab 2027 (Chris, 05.12.2026), seit 08.12.2026 mit Differenzbesteuerung in zwei Töpfen (diff = 1): Händler und Displays mit Rechnung
  // künftig etwa 4.000 € im Jahr von rund 9.600 € Wareneinkauf (Chris 08.12.2026: „zukünftig 4k und Rest dann privat“) = 42 %, der Rest privat (§ 25a).
  vstWE: 42,
  diff: 1,
  vstZ: 85,
  vstR: 40,
  // Porto und Verpackung als Quote vom EÜR-Umsatz (BETRIEBSZAHLEN: 2026 ca. 2.880 € gegen ca. 25.181 € EÜR-Umsatz = 11,4 %, gerundet auf 11,5;
  // die 10,7 % der Tabelle sind auf den eBay-Festpreis-Umsatz bezogen, siehe FORECAST_CONTROLLING_02_12.md Abschnitt 10).
  qPV: 11.5,
  entnahme: 0,
  gl27: 0,
  gl28: 0,
  musterJan: 0,
  musterSep: 0,
  ziel26: 25000,
  ziel27: 27500,
  ziel28: 30000,
};

export const DEFAULT_ADJUSTMENTS: Adjustment[] = [
  { on: false, tag: "nach", t: "Umsatz", mode: "abs", v: 548, from: "2026-12", to: "2026-12", note: "27 Bestellungen ohne Rechnung nachbuchen (Umsatz und Gebühren +548). Schon im November gebucht, deshalb aus." },
  { on: false, tag: "nach", t: "Gebühren/Übrige", mode: "abs", v: 548, from: "2026-12", to: "2026-12", note: "Gebühren zu den nachgebuchten Rechnungen" },
  { on: true, tag: "einkauf", t: "Wareneinkauf", mode: "pct", v: -3, from: "2027-01", to: "2028-12", note: "Einkauf verbessern (Ziel −2 bis −3 %)" },
  { on: true, tag: "telefon", t: "Fixkosten", mode: "abs", v: -34, from: "2027-04", to: "2028-12", note: "Telefon ab April 2027: 44,99 € auf 10,99 € je Monat (Zeile 43; Feb./März laufen beide Verträge)" },
  { on: false, tag: "urlaub", t: "Umsatz", mode: "pct", v: -45, from: "2026-12", to: "2026-12", note: "Urlaub im Dezember (zwei Wochen)" },
  { on: false, tag: "sale", t: "Umsatz", mode: "pct", v: 15, from: "2027-06", to: "2027-08", note: "Aktion im Sommer 2027" },
  { on: false, tag: "preis", t: "Umsatz", mode: "pct", v: 3, from: "2027-01", to: "2028-12", note: "Preise +3 % (gleiche Stückzahl: Gebühren wachsen mit, Einkauf und Porto nicht)" },
];

/** Kacheln für Schnell-Anpassungen: Tag, Titel, Kurzbeschreibung. Die zugehörigen Zeilen stehen in DEFAULT_ADJUSTMENTS. */
export const QUICK_TILES: { tag: string; title: string; desc: string }[] = [
  { tag: "nach", title: "Nachbuchung 27 Rechnungen", desc: "Dezember: Umsatz und Gebühren je +548 € (schon im November gebucht)" },
  { tag: "einkauf", title: "Einkauf −3 %", desc: "Wareneinkauf 2027 und 2028 um 3 % günstiger" },
  { tag: "telefon", title: "Telefon günstiger", desc: "Ab April 2027 −34 € je Monat (44,99 € → 10,99 €), Februar und März laufen beide Verträge" },
  { tag: "urlaub", title: "Urlaub Dezember", desc: "Dezember-Umsatz −45 % (zwei Wochen), Einkauf und Gebühren sinken über die Quoten mit" },
  { tag: "sale", title: "Aktion Sommer", desc: "Juni bis August 2027: Umsatz +15 %, Einkauf und Gebühren wachsen über die Quoten mit" },
  { tag: "preis", title: "Preise +3 %", desc: "Ab 2027 Preise +3 % bei gleicher Stückzahl: Gebühren wachsen mit, Einkauf und Porto nicht" },
];

/** Szenarien: setzen mehrere Stellschrauben auf einmal. "plan" entspricht den Vorgaben. */
export const SCENARIOS: Record<"vorsichtig" | "plan" | "ehrgeizig", Partial<Settings>> = {
  // Worst, Mid, Best laut FORECAST_CONTROLLING_02_12.md (Dezember 2026 und Jahr 2027; 2028 wie bisher). Der Einkaufsvorsatz bleibt eine eigene Anpassung.
  vorsichtig: { u26: 1600, qWE26: 26, qZ26: 34, g27: 0, qWE27: 38, qZ27: 36, g28: 5, qWE28: 37 },
  plan: { u26: 2000, qWE26: 20, qZ26: 30, g27: 6.4, qWE27: 37, qZ27: 35, g28: 9.1, qWE28: 35 },
  ehrgeizig: { u26: 2400, qWE26: 18, qZ26: 28, g27: 12, qWE27: 36, qZ27: 34, g28: 10, qWE28: 34 },
};

/** Mid-Fall (Chris, 02.12.): wird einmalig ins gespeicherte Szenario übernommen, solange die 2027er Quoten noch die alten Vorgaben (36 % und 34 %) tragen. */
export const MID_FALL: Partial<Settings> = { u26: 2000, qWE26: 20, qZ26: 30, g27: 6.4, qWE27: 37, qZ27: 35 };

type Seed = Omit<EuerMonat, "jahr" | "monat">;
const mk = (jahr: number, monat: number, status: string, umsatz: number, wareneinkauf: number, gebuehren: number, betriebskosten: number): EuerMonat => ({ jahr, monat, status, umsatz, wareneinkauf, gebuehren, betriebskosten });
export type { Seed };

/**
 * Echte EÜR (Lexoffice, Stand 05.12.2026): 2026 Januar bis Oktober echt, November mit den Lexoffice-Zahlen, aber noch „vorläufig“ (Status wird mit der
 * fertigen EÜR von Hand auf „echt“ gestellt). 2025 Januar bis November echt, Dezember aus den Jahressummen abgeleitet (Einnahmen 24.181,19, Ausgaben 23.743,16).
 * `betriebskosten` = Summe aller Ausgaben ohne Wareneinkauf (Zeile 27) und Zeile 60. Wird nur eingespielt, wo ein Monat noch fehlt.
 */
export const SEED_EUER: EuerMonat[] = [
  ...[
    [1354.49, 881.87, 416.65, 567.59],
    [1620.91, 876.88, 575.68, 514.01],
    [1921.56, 337.13, 814.98, 312.99],
    [1975.22, 879.5, 813.47, 851.31],
    [2676.53, 1432.07, 386.67, 355.95],
    [2343.17, 755.97, 802.08, 397.36],
    [2429.69, 750.84, 1082.75, 682.07],
    [2337.77, 692.94, 781.62, 241.53],
    [1498.97, 431.06, 372.27, 132.58],
    [2123.73, 1023.71, 819.74, 364.78],
    [2898.54, 664.63, 1659.57, 271.64],
  ].map((v, m) => mk(2026, m, m === 10 ? "vorlaeufig" : "ist", v[0], v[1], v[2], v[3])),
  ...[
    [5109.91, 1191.34, 1868.05, 1420.0],
    [2550.71, 1124.56, 710.1, 555.52],
    [2066.19, 871.11, 171.95, 554.28],
    [2163.14, 1114.63, 719.57, 295.26],
    [1973.29, 964.6, 532.16, 403.24],
    [1422.5, 542.49, 352.93, 438.59],
    [1577.91, 843.58, 562.54, 65.64],
    [1029.12, 339.69, 466.8, 247.64],
    [1176.9, 416.76, 599.01, 379.59],
    [2170.81, 332.29, 960.97, 306.89],
    [1307.08, 491.07, 477.68, 1781.02],
    [1633.63, 424.08, 803.08, 414.45],
  ].map((v, m) => mk(2025, m, m === 11 ? "abgeleitet" : "ist", v[0], v[1], v[2], v[3])),
];

/**
 * Hinweise zu Einmaleffekten und Datenqualität (Stand 01.12.2026), als Warnungen der Stufen info und gelb. Die Warnungen erscheinen nur, solange die
 * Daten sie tragen (`nebenkostenQ4` und `luecke` bis der Dezember 2026 als Ist eingetragen ist, `einmal` bis 2027 vollständig ist), siehe warnings.ts.
 */
export const DATA_NOTES = {
  einmal: "2025: November mit 1.167 € Abschreibung, Nebenkosten Q4 komplett im Dezember. 2026: Nebenkosten schon im Januar, April und Juli gebucht. Monatliche Betriebskosten gegen 2025 nur bereinigt vergleichen.",
  nebenkostenQ4: "Im Oktober sind keine Raumkosten gebucht. Es wird ein Quartal von ca. 300 bis 400 € im Dezember erwartet, das den Dezember-Gewinn drückt.",
  luecke: "Umsatz laut eBay-Tabelle liegt über der EÜR. Aufgeschlüsselt (Stand 23.11.): Privatverkäufe 927 €, nachzubuchende Rechnungen 548 €, Erstattungen ca. 250 €, Verschiebung in den Dezember ca. 300 €. Der Rest ist noch ungeklärt.",
} as const;

/** Der vorläufige November (Einnahmen 2.304,90, Zeile 60 833,67) wurde durch die echte Lexoffice-Zahl ersetzt; darin stecken die nachgebuchten Rechnungen. */
export const NOV_VORLAEUFIG = { umsatz: 2304.9, gebuehren: 833.67 };

/**
 * Versionierte Seed-Korrekturen (Review F6). `seedEuer` legt nur FEHLENDE Monate an; eine Korrektur der Startdaten erreicht eine vorhandene Datenbank
 * deshalb nur hierüber. Sie wird einmalig angewendet (Version in AppSetting `forecast.seedVersion`) und nur, wenn der gespeicherte Wert noch EXAKT einem
 * der alten Seed-Werte entspricht, damit Handeinträge nie überschrieben werden.
 */
export const SEED_VERSION = 4;
export const SEED_KORREKTUREN: { version: number; jahr: number; monat: number; feld: "umsatz" | "wareneinkauf" | "gebuehren" | "betriebskosten"; alt: number[]; neu: number }[] = [
  // November 2026, Zeile 60: 1.427,31 und der Zwischenstand 1.534,41 wurden durch 1.659,57 ersetzt (beide Claude-Belege, +232,26 €), Commit 17a76977c.
  { version: 2, jahr: 2026, monat: 10, feld: "gebuehren", alt: [1427.31, 1534.41], neu: 1659.57 },
];
/** Korrekturen an gespeicherten Stellschrauben, gleiche Regel (nur wenn noch der alte Vorgabewert steht). */
export const SETTING_KORREKTUREN: { version: number; key: keyof Settings; alt: number[]; neu: number }[] = [
  // Porto und Verpackung auf EÜR-Basis (11,4 % gerundet auf 11,5), vorher 10,7 % (eBay-Basis).
  { version: 2, key: "qPV", alt: [10.7], neu: 11.5 },
  // Nebenkosten-Aufschlag aus der Haushaltsplanung (06.12.2026) statt Platzhalter 170.
  { version: 3, key: "auf", alt: [170], neu: 80 },
  // Differenzbesteuerung (08.12.2026): Händler und Displays künftig rund 4.000 von 9.600 € Einkauf = 42 % statt der Annahme 50 %.
  { version: 4, key: "vstWE", alt: [50], neu: 42 },
];
