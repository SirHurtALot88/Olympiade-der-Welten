import { describe, expect, it } from "vitest";
import { hoererArt, pusteMarke, schattenMarke, tafelRufe, teamMarken, wirkungsMarken, zeitMarke, plaetzeMarke, type ZurufBilanzRuf } from "@/lib/foundation/battle-arena/zuruf-bilanz";

const ruf = (extra: Partial<ZurufBilanzRuf> = {}): ZurufBilanzRuf => ({
  art: "zuruf",
  befehl: "angriff",
  hoerer: [{ n: "A", hoert: true }],
  wirkt: true,
  betroffen: { n: "A", zeitS: -6.2, plaetze: 2, pusteProzent: 18, schattenS: 0 },
  team: { zeitS: 0, ergebnisVorher: null, ergebnisNachher: null },
  ...extra,
});

describe("zuruf-bilanz: Formatierung", () => {
  it("positiv: schneller, gewonnen, gespart, gruen", () => {
    expect(wirkungsMarken(ruf())).toEqual([
      { art: "puste", text: "+18 % Puste gespart", ton: "gut" },
      { art: "zeit", text: "6,2 s schneller", ton: "gut" },
      { art: "plaetze", text: "2 Plätze gewonnen", ton: "gut" },
    ]);
  });

  it("negativ: langsamer, verloren, mehr verbraucht, rot", () => {
    expect(zeitMarke(4.1)).toEqual({ art: "zeit", text: "4,1 s langsamer", ton: "schlecht" });
    expect(plaetzeMarke(-1)).toEqual({ art: "plaetze", text: "1 Platz verloren", ton: "schlecht" });
    expect(pusteMarke(-7)).toEqual({ art: "puste", text: "7 % mehr Puste verbraucht", ton: "schlecht" });
    expect(schattenMarke(-3)?.ton).toBe("schlecht");
  });

  it("null und Rundungsnull: keine Wirkung, grau", () => {
    expect(zeitMarke(null)).toBeNull();
    expect(zeitMarke(0.04)).toBeNull();
    const leer = ruf({ wirkt: false, betroffen: { n: "A", zeitS: null, plaetze: 0, pusteProzent: 0.2, schattenS: 0 } });
    expect(wirkungsMarken(leer)).toEqual([{ art: "nichts", text: "keine Wirkung", ton: "grau" }]);
  });

  it("nicht gehört schlaegt alles andere; ein Hoerer im Team reicht zum Gehoertwerden", () => {
    expect(wirkungsMarken(ruf({ hoerer: [{ n: "A", hoert: false, warum: "will selbst gewinnen" }] }))).toEqual([{ art: "nichts", text: "nicht gehört", ton: "grau" }]);
    expect(wirkungsMarken(ruf({ hoerer: [{ n: "A", hoert: false }, { n: "B", hoert: true }] }))[0]!.art).toBe("puste");
  });

  it("Haltung: keine Hoerer, kein Fahrer, Wirkung steht in der Teamzeile", () => {
    const h = ruf({ art: "haltung", hoerer: [], betroffen: null, team: { zeitS: -3.4, ergebnisVorher: "Niederlage", ergebnisNachher: "Sieg" } });
    expect(wirkungsMarken(h)).toEqual([]);
    expect(teamMarken(h)).toEqual([
      { text: "Team 3,4 s schneller", ton: "gut" },
      { text: "Ergebnis Sieg (ohne Zuruf Niederlage)", ton: "gut" },
    ]);
    expect(wirkungsMarken(ruf({ art: "haltung", hoerer: [], betroffen: null }))).toEqual([{ art: "nichts", text: "keine Wirkung", ton: "grau" }]);
  });

  it("Tafel: ohne Ruf oder waehrend des Rechnens nichts, Uebernahme zaehlt nicht", () => {
    expect(tafelRufe(null)).toEqual([]);
    expect(tafelRufe({ stand: "rechnet", fertig: 0, von: 2 })).toEqual([]);
    expect(tafelRufe({ stand: "da", rufe: [ruf({ art: "uebernahme" }), ruf()] })).toHaveLength(1);
  });

  it("gehoert, kann aber nicht: eigenes Zeichen mit Grund, nie ein gruener Haken", () => {
    expect(hoererArt({ n: "A", hoert: true, warum: "zu weit weg", hindert: true })).toEqual({ art: "h", zeichen: "–", grund: "zu weit weg" });
    expect(hoererArt({ n: "A", hoert: true, warum: "Teamspieler" })).toEqual({ art: "1", zeichen: "✓", grund: null });
    expect(hoererArt({ n: "A", hoert: false, warum: "will selbst gewinnen" })).toEqual({ art: "0", zeichen: "✕", grund: "will selbst gewinnen" });
  });
});
