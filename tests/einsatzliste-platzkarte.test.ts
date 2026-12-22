import { describe, expect, it } from "vitest";

import { rechneArenaWert } from "@/lib/foundation/battle-arena/arena-wert-rechnung";
import { formkartenReihen, platzBausteine, platzZahl } from "@/lib/lineups/einsatzliste-platzkarte";

/** Platzkarte und Formkarten-Reihen (Umbau 22.12.). Reine Anzeige. */
describe("Platzkarte: woraus die große Zahl besteht", () => {
  const rechne = (extra: Partial<Parameters<typeof rechneArenaWert>[0]> = {}) =>
    rechneArenaWert({
      disciplineId: "time-trial",
      basis: 45,
      formMoral: { multiplier: 1.04, formPct: 3, moralePct: 1 },
      formkarte: 24,
      rolle: { label: "Tempomacher", aufschlag: 6 },
      ...extra,
    });

  it("die Kacheln summieren sich zur großen Zahl, auch mit Kapitän, Verletzung, Mutator und Ausrüstung", () => {
    for (const a of [
      rechne(),
      rechne({ kapitaen: 16.9, kapitaenAnzeige: 13.5, mutatorTreffer: 1, ausruestung: 2, saisonKapitaen: 1.5 }),
      rechne({ heuteVerletzt: true, rolle: null }),
    ]) {
      const summe = platzBausteine(a).reduce((s, b) => s + b.wert, 0);
      expect(summe).toBeCloseTo(platzZahl(a), 1);
    }
  });

  it("Stärke, Rolle, Form, Moral und Karten stehen immer da, der Rest nur, wenn er etwas ändert", () => {
    const ids = platzBausteine(rechne({ formMoral: null, formkarte: 0, rolle: null })).map((b) => b.id);
    expect(ids).toEqual(["staerke", "rolle", "form", "moral", "formkarte"]);
    expect(platzBausteine(rechne({ kapitaen: 10 })).map((b) => b.wort)).toContain("Kapitän");
  });

  it("nie mehr als sechs Kacheln: die Kapitän-Kachel bleibt rein, die Binde geht zur Form, sonst „Sonst“", () => {
    const mitKapitaen = platzBausteine(rechne({ kapitaen: 16.9, kapitaenAnzeige: 16.9, saisonKapitaen: 0.2 }));
    expect(mitKapitaen.map((b) => b.wort)).toEqual(["Stärke", "Rolle", "Form", "Moral", "Karten", "Kapitän"]);
    expect(mitKapitaen.at(-1)!.wert).toBeCloseTo(16.9, 5);
    expect(mitKapitaen[2]!.satz).toContain("Binde +0,2");

    const viele = platzBausteine(rechne({ mutatorTreffer: 1, saisonKapitaen: 0.2 }));
    expect(viele).toHaveLength(6);
    expect(viele[2]!.satz).toContain("Binde +0,2");

    const alles = rechne({ kapitaen: 16.9, kapitaenAnzeige: 16.9, mutatorTreffer: 1, ausruestung: 2, saisonKapitaen: 0.2 });
    const voll = platzBausteine(alles);
    expect(voll.map((b) => b.wort)).toEqual(["Stärke", "Rolle", "Form+Moral", "Karten", "Kapitän", "Sonst"]);
    expect(voll.reduce((s, b) => s + b.wert, 0)).toBeCloseTo(platzZahl(alles), 1);
  });
});

describe("Formkarten in zwei Reihen", () => {
  const k = (farbe: string, wert: number, passt: boolean, spielerName = "A") => ({ farbe, wert, passt, spielerName });

  it("Plus: Disziplinfarbe zuerst, sonst Power, Speed, Mental, Social; Minus: Disziplinfarbe ganz hinten", () => {
    const { plus, minus } = formkartenReihen([
      k("yellow", 6, false),
      k("green", 2, true),
      k("red", 4, false),
      k("blue", 4, false),
      k("green", 8, true),
      k("green", -4, true),
      k("yellow", -2, false),
      k("red", -6, false),
    ]);
    expect(plus.map((x) => `${x.farbe}${x.wert}`)).toEqual(["green8", "green2", "red4", "blue4", "yellow6"]);
    expect(minus.map((x) => `${x.farbe}${x.wert}`)).toEqual(["red-6", "yellow-2", "green-4"]);
  });
});
