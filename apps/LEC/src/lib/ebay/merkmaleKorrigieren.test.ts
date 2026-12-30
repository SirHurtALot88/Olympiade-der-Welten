import { describe, expect, it } from "vitest";
import { kartePerName, mitZustand, sollZustandWert, parseDeskriptoren, nameAusTitel, buildReviseMerkmale, diffMerkmale, gleicheMerkmale, mitUrsprungsland, parseMerkmale, sollMerkmale, type KatalogLeicht, type Merkmal } from "./merkmaleKorrigieren";

const referenz: Merkmal[] = [
  { name: "Spiel", werte: ["Yu-Gi-Oh! TCG"] },
  { name: "Kartenname", werte: ["x"] },
  { name: "Kartennummer", werte: ["x"] },
  { name: "Kartentyp", werte: ["x"] },
  { name: "Attribut", werte: ["x"] },
  { name: "Kreaturen-/Monstertyp", werte: ["x"] },
  { name: "Stufe", werte: ["x"] },
  { name: "Angriffsschaden/Stärke", werte: ["x"] },
  { name: "Verteidigungs-Wert/Widerstandskraft", werte: ["x"] },
  { name: "Seltenheit", werte: ["x"] },
  { name: "Sprache", werte: ["x"] },
  { name: "Besonderheiten", werte: ["x"] },
  { name: "Kartenzustand", werte: ["x"] },
  { name: "Ursprungsland", werte: ["Belgien"] },
];
const katalog: KatalogLeicht = {
  namen: new Map([["RA05-EN033", { en: "Ancient Gear Dragon", de: "Urerz Drache Ätherberyll" }]]),
  details: new Map([["RA05-EN033", { set: "Rarity Collection 5", kartentyp: "Effect Monster", attribut: "DARK", monstertyp: "Dragon", stufe: 8, atk: 3000, def: 2200 }]]),
};
const ist: Merkmal[] = [{ name: "Kartenname", werte: ["Sternenstaubdrache"] }, { name: "Kartentyp", werte: ["Effekt"] }];

describe("sollMerkmale", () => {
  it("korrigiert eine Yu-Gi-Oh!-Karte nach Code, Titel und Kartendaten", () => {
    const s = sollMerkmale({ titel: "Yu-Gi-Oh! RA05-DE033 Urerz Drache Ätherberyll Ultra Rare NM 1st", ist, referenz, katalog });
    expect(s.status).toBe("korrigieren");
    const m = Object.fromEntries(s.soll!.map((x) => [x.name, x.werte]));
    expect(m.Kartenname).toEqual(["Urerz Drache Ätherberyll"]);
    expect(m.Kartennummer).toEqual(["RA05-DE033"]);
    expect(m["Kreaturen-/Monstertyp"]).toEqual(["Drache"]);
    expect(m["Angriffsschaden/Stärke"]).toEqual(["3000"]);
    expect(m["Verteidigungs-Wert/Widerstandskraft"]).toEqual(["2200"]);
    expect(m.Seltenheit).toEqual(["Ultra Rare"]);
    expect(m.Ursprungsland).toEqual(["Belgien"]);
  });
  it("lässt unklare Karten unberührt", () => {
    expect(sollMerkmale({ titel: "Yu-Gi-Oh! RA05-DE033 Sternenstaubdrache Ultra Rare NM 1st", ist, referenz, katalog }).status).toBe("unklar");
    expect(sollMerkmale({ titel: "Yu-Gi-Oh! ZZZZ-DE001 Foo Ultra Rare NM 1st", ist, referenz, katalog }).status).toBe("unklar");
  });
  it("Pokémon: nur Ursprungsland, nichts sonst; Zubehör wird ausgelassen", () => {
    const p = sollMerkmale({ titel: "Pokemon 086/189 Guardevoir ex Holo NM DE", ist, referenz, katalog });
    expect(p.status).toBe("nur_ursprung");
    expect(p.soll).toEqual([...ist, { name: "Ursprungsland", werte: ["Belgien"] }]);
    expect(sollMerkmale({ titel: "Space Hulk Todesengel Kartenspiel", ist, referenz, katalog }).status).toBe("ausgelassen");
  });
});

describe("Name ohne deutschen Katalogeintrag", () => {
  it("nimmt den Namen aus dem Titel", () => {
    expect(nameAusTitel("Yu-Gi-Oh! DUAD-DE035 Urerz Drache Nieder-Berzelius Ultra Rare NM 1st", "DUAD-DE035", "Ultra Rare")).toBe("Urerz Drache Nieder-Berzelius");
    expect(nameAusTitel("3x Yu-Gi-Oh! RA03-DE266 Palladiumorakel Mahad 25th QCSCR NM 1st", "RA03-DE266", "Quarter Century Secret Rare")).toBe("Palladiumorakel Mahad");
    const k: KatalogLeicht = { namen: new Map([["DUAD-EN035", { en: "Primite Dragon Nether Berzelius", de: null }]]), details: new Map([["DUAD-EN035", { set: "x", kartentyp: "Fusion Monster", attribut: "DARK", monstertyp: "Dragon", stufe: 8, atk: 1600, def: 0 }]]) };
    const s = sollMerkmale({ titel: "Yu-Gi-Oh! DUAD-DE035 Urerz Drache Nieder-Berzelius Ultra Rare NM 1st", ist: [], referenz, katalog: k });
    expect(s.soll!.find((m) => m.name === "Kartenname")!.werte).toEqual(["Urerz Drache Nieder-Berzelius"]);
  });
});

describe("alte Titel ohne Seltenheit oder Auflage", () => {
  it("behält die Seltenheit des Angebots und setzt unlimitiert ohne 1st", () => {
    const s = sollMerkmale({ titel: "Yu-Gi-Oh! RA05-DE033 Urerz Drache Ätherberyll NM", ist: [{ name: "Seltenheit", werte: ["Ultra Rare"] }], referenz, katalog });
    expect(s.status).toBe("korrigieren");
    const m = Object.fromEntries(s.soll!.map((x) => [x.name, x.werte]));
    expect(m.Seltenheit).toEqual(["Ultra Rare"]);
    expect(m.Besonderheiten).toBeUndefined();
  });
});

describe("Hilfen", () => {
  it("mitUrsprungsland ersetzt einen vorhandenen Wert", () => {
    expect(mitUrsprungsland([{ name: "Ursprungsland", werte: ["Deutschland"] }])).toEqual([{ name: "Ursprungsland", werte: ["Belgien"] }]);
  });
  it("parst und baut Merkmale, Diff und Gleichheit", () => {
    const xml = `<Item><ItemSpecifics><NameValueList><Name>Kartenname</Name><Value>A &amp; B</Value></NameValueList><NameValueList><Name>Sprache</Name><Value>Deutsch</Value><Value>X</Value></NameValueList></ItemSpecifics></Item>`;
    const l = parseMerkmale(xml);
    expect(l).toEqual([{ name: "Kartenname", werte: ["A & B"] }, { name: "Sprache", werte: ["Deutsch", "X"] }]);
    expect(buildReviseMerkmale("123456789012", l)).toContain("<Value>A &amp; B</Value>");
    expect(gleicheMerkmale(l, [...l].reverse())).toBe(true);
    expect(diffMerkmale(l, [{ name: "Kartenname", werte: ["Z"] }])).toEqual({ Kartenname: [["A & B"], ["Z"]], Sprache: [["Deutsch", "X"], null] });
  });
});

describe("Kartenzustand aus dem Titel", () => {
  it("EX, GD, LP, PL im Titel geben nie Near Mint", () => {
    expect(sollZustandWert("Yu-Gi-Oh! X-DE001 Foo Rare NM 1st")).toBe("400010");
    expect(sollZustandWert("Yu-Gi-Oh! X-DE001 Foo Rare EX 1st")).toBe("400015");
    expect(sollZustandWert("Yu-Gi-Oh! X-DE001 Foo Rare LP 1st")).toBe("400015");
    expect(sollZustandWert("Yu-Gi-Oh! X-DE001 Foo Rare GD 1st")).toBe("400016");
    expect(sollZustandWert("Yu-Gi-Oh! X-DE001 Foo Rare PL 1st")).toBe("400017");
    expect(sollZustandWert("Yu-Gi-Oh! X-DE001 Foo Rare 1st")).toBeNull();
  });
  it("ändert nur bei Abweichung", () => {
    const xml = "<ConditionDescriptors><ConditionDescriptor><Name>40001</Name><Value>400010</Value></ConditionDescriptor></ConditionDescriptors>";
    const ist = parseDeskriptoren(xml);
    expect(mitZustand(ist, "400010")).toBeNull();
    expect(mitZustand(ist, "400015")).toEqual([{ name: "40001", wert: "400015" }]);
  });
});

describe("Karte über den Namen finden (Code unbekannt)", () => {
  const k: KatalogLeicht = {
    namen: new Map([["SDP-EN001", { en: "Relinquished", de: "Aufgegeben" }], ["MRD-EN090", { en: "Shadow Ghoul", de: "Schatten-Leichenfledderer" }]]),
    details: new Map([["SDP-EN001", { set: "x", kartentyp: "Ritual Effect Monster", attribut: "DARK", monstertyp: "Spellcaster", stufe: 1, atk: 0, def: 0 }]]),
  };
  it("findet die Karte bei passendem Set-Kürzel und lehnt fremde Kürzel ab", () => {
    expect(kartePerName(k, "Aufgegeben", "SDP-G001")?.namen.en).toBe("Relinquished");
    expect(kartePerName(k, "Aufgegeben", "XYZ-DE001")).toBeNull();
    expect(kartePerName(k, "Aufgegeben", "XYZ-DESE1")?.namen.en).toBe("Relinquished");
    expect(kartePerName(k, "Unbekannt", "SDP-G001")).toBeNull();
  });
  it("füllt das Soll für einen alten G-Code", () => {
    const s = sollMerkmale({ titel: "Yu-Gi-Oh! SDP-G001 Aufgegeben Ultra Rare NM 1st Ed", ist: [], referenz, katalog: k });
    expect(s.status).toBe("korrigieren");
    expect(s.soll!.find((m) => m.name === "Kartenname")!.werte).toEqual(["Aufgegeben"]);
    expect(s.soll!.find((m) => m.name === "Kartennummer")!.werte).toEqual(["SDP-G001"]);
  });
});

describe("Fragezeichen-Werte", () => {
  it("setzt keinen Angriff -1", () => {
    const k: KatalogLeicht = { namen: new Map([["RA05-EN033", { en: "Slifer", de: "Slifer der Himmelsdrache" }]]), details: new Map([["RA05-EN033", { set: "x", kartentyp: "Effect Monster", attribut: "DIVINE", monstertyp: "Divine-Beast", stufe: 10, atk: -1, def: -1 }]]) };
    const s = sollMerkmale({ titel: "Yu-Gi-Oh! RA05-DE033 Slifer der Himmelsdrache Ultra Rare NM 1st", ist: [], referenz, katalog: k });
    expect(s.soll!.find((m) => m.name === "Angriffsschaden/Stärke")).toBeUndefined();
  });
});

describe("Englische Sonderauflage am Foto", () => {
  it("nimmt den englischen Namen und Sprache Englisch", () => {
    const k: KatalogLeicht = { namen: new Map([["IOC-EN001", { en: "Gemini Elf", de: "Elfenzwillinge" }]]), details: new Map([["IOC-EN001", { set: "x", kartentyp: "Effect Monster", attribut: "EARTH", monstertyp: "Spellcaster", stufe: 4, atk: 1900, def: 900 }]]) };
    const s = sollMerkmale({ titel: "Yu-Gi-Oh! IOC-SE1 Gemini Elf Ultra Rare NM", ist: [], referenz, katalog: k, foto: { name: "Gemini Elf", englisch: true } });
    const m = Object.fromEntries(s.soll!.map((q) => [q.name, q.werte]));
    expect(m.Kartenname).toEqual(["Gemini Elf"]);
    expect(m.Sprache).toEqual(["Englisch"]);
  });
});

describe("TITEL_KORREKTUREN", () => {
  it("alle neuen Titel ≤ 80 Zeichen, verschieden vom alten, mit Präfix, eindeutige Nummern", async () => {
    const { TITEL_KORREKTUREN } = await import("./merkmaleKorrigieren");
    expect(new Set(TITEL_KORREKTUREN.map((z) => z.itemId)).size).toBe(TITEL_KORREKTUREN.length);
    for (const z of TITEL_KORREKTUREN) {
      expect(z.neu.length).toBeLessThanOrEqual(80);
      expect(z.neu).not.toBe(z.alt);
      expect(z.neu.startsWith("Yu-Gi-Oh! ")).toBe(true);
    }
  });
});
