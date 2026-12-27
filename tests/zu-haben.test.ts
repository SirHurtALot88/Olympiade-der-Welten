import { describe, expect, it } from "vitest";

import { schwacheDisziplinen, waehleZuHaben, zuHabenGrundLang, zuHabenHaken, type ZuHabenKandidat, zuBilligOhneHaken, zuHabenWochenSatz } from "@/lib/market/zu-haben";
import { fensterNummer } from "@/lib/market/schnaeppchen-weiterverkauf";

const k = (playerId: string, sprung: number, extra: Partial<ZuHabenKandidat> = {}, disziplinId = `d-${playerId}`): ZuHabenKandidat => ({
  playerId,
  preis: 6,
  marktwert: 6,
  spruenge: [{ disziplinId, vorher: 14, nachher: 14 - sprung }],
  bezahlbar: true,
  mitErloes: false,
  weg: false,
  ...extra,
});

describe("zu-haben: Auswahl", () => {
  it("höchstens drei, die größten Sprünge zuerst", () => {
    expect(waehleZuHaben([k("a", 3), k("b", 6), k("c", 4), k("d", 5)]).map((w) => w.playerId)).toEqual(["b", "d", "c"]);
  });

  it("lieber keiner als ein beliebiger: ein Rang reicht nicht", () => {
    expect(waehleZuHaben([k("a", 1), k("b", 0)])).toEqual([]);
  });

  it("nur einer darf erst mit einem Angebot auf dem Tisch bezahlbar sein", () => {
    const teuer = { bezahlbar: false, mitErloes: true };
    expect(waehleZuHaben([k("a", 9, teuer), k("b", 8, teuer), k("c", 3)]).map((w) => w.playerId)).toEqual(["a", "c"]);
  });

  it("wer weder bezahlbar ist noch mit Erlös, fehlt", () => {
    expect(waehleZuHaben([k("a", 9, { bezahlbar: false })])).toEqual([]);
  });

  it("verschiedene Disziplinen gehen vor", () => {
    expect(waehleZuHaben([k("a", 8, {}, "x"), k("b", 7, {}, "x"), k("c", 6, {}, "x"), k("d", 2, {}, "y")]).map((w) => w.playerId)).toEqual(["a", "b", "d"]);
  });

  it("die schwächsten Disziplinen sind die mit den schlechtesten Rängen", () => {
    expect([...schwacheDisziplinen([{ disziplinId: "a", rang: 1 }, { disziplinId: "b", rang: 18 }, { disziplinId: "c", rang: 12 }], 2)]).toEqual(["b", "c"]);
  });
});

describe("zu-haben: Grund und Haken", () => {
  const fakten = { klub: "Well Done", spieler: "Vadash", kader: 16, einsaetze: { gespielt: 3, moeglich: 13 }, restSaisons: 2 };

  it("nennt nur Tatsachen aus dem Spielstand", () => {
    expect(zuHabenGrundLang("ueberzaehlig", fakten)).toBe("Bei Well Done stehen 16 Spieler im Kader, einer muss gehen. Vadash kam diese Saison auf 3 von 13 Einsätzen.");
    expect(zuHabenGrundLang("geld", { ...fakten, einsaetze: null })).toBe("Well Done braucht Geld in der Kasse.");
  });

  const haken = { zuege: [], verdeckt: 0, verletzt: false, gehaltBis: null, gehaltFrei: null, restSaisons: 2 };

  it("ohne Kenntnis steht „unbekannt“, sonst „Kein Haken bekannt“", () => {
    expect(zuHabenHaken({ ...haken, verdeckt: 2 }).titel).toBe("unbekannt");
    expect(zuHabenHaken(haken).titel).toBe("Kein Haken bekannt");
    expect(zuHabenHaken({ ...haken, zuege: ["Diva"] }).titel).toBe("Diva");
    expect(zuHabenHaken({ ...haken, gehaltBis: 3.1, gehaltFrei: 4 }).titel).toBe("3,1 C Gehalt");
    expect(zuHabenHaken({ ...haken, restSaisons: 1 }).titel).toBe("Wenig Vertrag");
  });
});

describe("zu-haben: Fenster für den Weiterverkauf", () => {
  it("je Saison zwei Fenster; nach dem letzten Spieltag zählt der nächste Sommer", () => {
    expect(fensterNummer(1, -1, 20)).toBe(2);
    expect(fensterNummer(1, 0, 20)).toBe(2);
    expect(fensterNummer(1, 9, 20)).toBe(3);
    expect(fensterNummer(1, 19, 20)).toBe(4);
    expect(fensterNummer(2, -1, 20)).toBe(4);
  });
});

describe("zu billig und Wochensatz", () => {
  const ohne = { titel: "Kein Haken bekannt", text: "" };
  it("zeigt weit unter Marktwert nur mit echtem Haken", () => {
    expect(zuBilligOhneHaken(10, 22, ohne)).toBe(true);
    expect(zuBilligOhneHaken(10, 22, { titel: "unbekannt", text: "" })).toBe(true);
    expect(zuBilligOhneHaken(10, 22, { titel: "Verletzt", text: "" })).toBe(false);
    expect(zuBilligOhneHaken(17, 22, ohne)).toBe(false);
  });
  it("nennt die Anzahl in Worten", () => {
    expect(zuHabenWochenSatz(0)).toBeNull();
    expect(zuHabenWochenSatz(1)).toBe("Du musst nichts entscheiden, aber ein Spieler ist zu haben.");
    expect(zuHabenWochenSatz(3)).toBe("Du musst nichts entscheiden, aber drei Spieler sind zu haben.");
  });
});
