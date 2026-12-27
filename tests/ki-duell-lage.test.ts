/** Duelle klug spielen (`kiDuell`): Lage, Schonung und Intensitaet. */
import { describe, expect, it } from "vitest";
import {
  auftragAusAbstand,
  bestimmeDuellIntensitaet,
  duellAbstand,
  duellGewichtVon,
  duellSchonAbzug,
  type SpieltagsSeite,
} from "@/lib/ai/spieltags-lage";

const seite = (auftrag: SpieltagsSeite["auftrag"], rest: Partial<SpieltagsSeite> = {}): SpieltagsSeite => ({
  side: "d1",
  disciplineId: "tdm",
  playerCount: 4,
  eigenRang: 8,
  gegnerRang: 9,
  abstand: 1,
  punkte: 2,
  auftrag,
  bluff: null,
  laune: 1,
  ...rest,
});

const lage = (charakter: "ruhig" | "draufgaenger" | "taktiker" | "hitzkopf") => ({
  stufe: "normal" as const,
  charakter,
  naechstesIstSchluessel: false,
  tagesform: 0,
  stehtWasAufDemSpiel: true,
});

function anteil(wert: "push" | "conserve" | "normal", eingabe: Omit<Parameters<typeof bestimmeDuellIntensitaet>[0], "saat">, n = 2000) {
  let treffer = 0;
  for (let i = 0; i < n; i += 1) if (bestimmeDuellIntensitaet({ ...eingabe, saat: `klub-${i}` }) === wert) treffer += 1;
  return treffer / n;
}

const frisch = { avgSideFatigue: 10, maxVerletzungsRisiko: 0, duennerKader: false, kaderBelastung: 0, vorsichtig: 0.8 };

describe("kiDuell: Lage", () => {
  it("Abstand in Liga-Raengen, bei Vierer-Gruppen gegen den staerksten bzw. schwaechsten Gegner", () => {
    expect(duellAbstand(3, [12])).toBe(9);
    expect(duellAbstand(15, [4])).toBe(-11);
    expect(duellAbstand(8, [3, 12, 18])).toBe(0);
    expect(duellAbstand(2, [9, 14, 19])).toBe(7);
  });

  it("bis 4 Raenge offen, ab 5 entschieden, ab 10 klar", () => {
    expect(auftragAusAbstand(4)).toBe("offen");
    expect(auftragAusAbstand(-4)).toBe("offen");
    expect(auftragAusAbstand(5)).toBe("favorit");
    expect(auftragAusAbstand(10)).toBe("favoritKlar");
    expect(auftragAusAbstand(-6)).toBe("aussenseiter");
    expect(auftragAusAbstand(-12)).toBe("aussenseiterKlar");
  });

  it("offene Seite zieht die Besten an, bei 3 Punkten noch mehr; entschiedene schonen die Stammkraefte", () => {
    expect(duellGewichtVon(seite("offen", { punkte: 3 }))).toBeGreaterThan(duellGewichtVon(seite("offen")));
    expect(duellGewichtVon(seite("offen"))).toBeGreaterThan(duellGewichtVon(seite("favorit")));
    expect(duellGewichtVon(seite("aussenseiter"))).toBeGreaterThan(duellGewichtVon(seite("aussenseiterKlar")));
    expect(duellSchonAbzug(seite("offen"), { staerke: 80, erschoepfung: 50 })).toBe(0);
    expect(duellSchonAbzug(seite("aussenseiterKlar"), { staerke: 80, erschoepfung: 0 })).toBeGreaterThan(20);
    expect(duellSchonAbzug(seite("favorit"), { staerke: 80, erschoepfung: 40 })).toBeGreaterThan(10);
  });
});

describe("kiDuell: nicht vorhersehbar (Chris 27.12.)", () => {
  it("offenes Duell: Vollgas ist eine Neigung, kein Automatismus, und haengt am Manager", () => {
    const draufgaenger = anteil("push", { lage: lage("draufgaenger"), seite: seite("offen"), ...frisch });
    const ruhig = anteil("push", { lage: lage("ruhig"), seite: seite("offen"), ...frisch });
    expect(draufgaenger).toBeLessThan(0.9);
    expect(ruhig).toBeGreaterThan(0.4);
    expect(draufgaenger).toBeGreaterThan(ruhig + 0.1);
  });

  it("der Rangabstand allein verraet nichts: ein mutiger Manager an einem guten Tag pusht als Favorit oefter als ein ruhiger an einem schlechten im offenen Duell", () => {
    const mutig = anteil("push", { lage: { ...lage("draufgaenger"), tagesform: 1, stufe: "normal" }, seite: seite("favorit"), ...frisch });
    const muede = { ...frisch, avgSideFatigue: 26, maxVerletzungsRisiko: 12 };
    const zahm = anteil("push", { lage: { ...lage("ruhig"), tagesform: -1, naechstesIstSchluessel: true }, seite: seite("offen"), ...muede });
    expect(mutig).toBeGreaterThan(zahm);
  });

  it("wer oft Vollgas gibt, laesst Muede in entschiedenen Duellen eher draussen", () => {
    const muede = { staerke: 60, erschoepfung: 35 };
    expect(duellSchonAbzug(seite("favorit", { rotation: 1.8 }), muede)).toBeGreaterThan(duellSchonAbzug(seite("favorit"), muede));
    expect(duellSchonAbzug(seite("offen", { rotation: 1.8 }), muede)).toBe(0);
  });

  it("entschiedene Duelle: Vollgas seltener, aber nicht nie; geschont oft, aber nicht immer", () => {
    const eingabe = { lage: lage("taktiker"), seite: seite("favorit"), ...frisch, avgSideFatigue: 25 };
    const push = anteil("push", eingabe);
    expect(push).toBeGreaterThan(0);
    expect(push).toBeLessThan(0.35);
    const geschont = anteil("conserve", eingabe);
    expect(geschont).toBeGreaterThan(0.45);
    expect(geschont).toBeLessThan(0.9);
  });

  it("auch der Draufgaenger bremst, wenn der Kader wegbricht", () => {
    const eingabe = { lage: lage("draufgaenger"), seite: seite("offen"), ...frisch };
    expect(anteil("push", { ...eingabe, kaderBelastung: 0.45 })).toBeLessThan(anteil("push", eingabe) * 0.7);
    expect(anteil("push", { ...eingabe, kaderBelastung: 0.6 })).toBe(0);
  });

  it("zu muede Seite wird immer geschont", () => {
    expect(anteil("conserve", { lage: lage("draufgaenger"), seite: seite("offen"), ...frisch, avgSideFatigue: 45 })).toBe(1);
  });

  it("gleiche Eingabe, gleiche Wahl (Neuladen aendert nichts)", () => {
    const eingabe = { lage: lage("hitzkopf"), seite: seite("offen"), ...frisch, saat: "a|b|c" };
    expect(bestimmeDuellIntensitaet(eingabe)).toBe(bestimmeDuellIntensitaet(eingabe));
  });
});
