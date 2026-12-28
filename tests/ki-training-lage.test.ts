import { describe, expect, it } from "vitest";

import { KI_TRAINING_WERTE, trainingsLageAus, waehleStufeNachLage, type TrainingsLageSpieler } from "@/lib/ai/ki-training-lage";
import { entscheideKiReha } from "@/lib/ai/ki-schonung-reha-regeln";

const spiel = (stufe: "normal" | "wichtig" | "schluessel", offen: number, seiten = 2) => ({ stufe, offen, seiten });
const spieler = (teil: Partial<TrainingsLageSpieler> = {}): TrainingsLageSpieler => ({
  rosterRank: 1,
  talent: false,
  fatigue: 10,
  hartRisiko: 5,
  alter: 24,
  moral: 70,
  halten: false,
  needsLineupRest: false,
  wunsch: null,
  rehaStufe: 0,
  ...teil,
});

describe("KI-Training nach Lage", () => {
  it("schont vor wichtigen Spielen, baut vor klaren Duellen auf", () => {
    expect(trainingsLageAus(spiel("normal", 0), spiel("schluessel", 0), null, "ruhig")).toBe("schonen");
    expect(trainingsLageAus(spiel("normal", 1), spiel("normal", 2), null, "ruhig")).toBe("schonen");
    expect(trainingsLageAus(spiel("normal", 1), spiel("normal", 0), null, "ruhig")).toBe("aufbauen");
    expect(trainingsLageAus(spiel("normal", 2), spiel("normal", 0), null, "ruhig")).toBe("normal");
    expect(trainingsLageAus(spiel("schluessel", 0), null, null, "ruhig")).toBe("normal");
  });

  it("nur der Taktiker schaut einen Spieltag weiter", () => {
    const [heute, danach, spaeter] = [spiel("normal", 1), spiel("normal", 1), spiel("schluessel", 0)];
    expect(trainingsLageAus(heute, danach, spaeter, "taktiker")).toBe("schonen");
    expect(trainingsLageAus(heute, danach, spaeter, "ruhig")).toBe("normal");
  });

  it("geht hoechstens eine Stufe und hebt nur Frische an", () => {
    const aufbau = { lage: "aufbauen", charakter: "draufgaenger" } as const;
    expect(waehleStufeNachLage(aufbau, "mittel", spieler(), 0.5).modus).toBe("hart");
    expect(waehleStufeNachLage(aufbau, "mittel", spieler({ fatigue: 60 }), 0.5).modus).toBe("mittel");
    expect(waehleStufeNachLage(aufbau, "leicht", spieler({ wunsch: "leicht" }), 0.5).modus).toBe("leicht");
    expect(waehleStufeNachLage({ lage: "schonen", charakter: "ruhig" }, "hart", spieler(), 0.5).modus).toBe("mittel");
  });

  it("der Draufgaenger trainiert Stammkraefte leichter, ausser sie fordern mehr und sind unzufrieden", () => {
    const klub = { lage: "normal", charakter: "draufgaenger" } as const;
    expect(waehleStufeNachLage(klub, "mittel", spieler(), 0.1).modus).toBe("leicht");
    expect(waehleStufeNachLage(klub, "mittel", spieler({ rosterRank: 9 }), 0.1).modus).toBe("mittel");
    expect(waehleStufeNachLage(klub, "mittel", spieler({ wunsch: "hart", moral: 30 }), 0.1).modus).toBe("hart");
    expect(waehleStufeNachLage({ ...klub, charakter: "ruhig" }, "mittel", spieler(), 0.1).modus).toBe("mittel");
    // Mit Reha-Zentrum braucht er das Sparen seltener.
    const wurf = KI_TRAINING_WERTE.leichtNeigung.draufgaenger * 0.8;
    expect(waehleStufeNachLage(klub, "mittel", spieler({ rehaStufe: 2 }), wurf).modus).toBe("mittel");
  });

  it("der Hart-Wunsch: Unzufriedene bekommen ihn (auch beim Halten-Wunsch), nicht vor wichtigen Spielen, und nie zwei Stufen darunter", () => {
    const klub = { lage: "normal", charakter: "draufgaenger" } as const;
    expect(waehleStufeNachLage(klub, "mittel", spieler({ wunsch: "hart", moral: 25, halten: true }), 0.9).modus).toBe("hart");
    expect(waehleStufeNachLage({ ...klub, lage: "schonen" }, "mittel", spieler({ wunsch: "hart", moral: 25 }), 0.9).modus).toBe("mittel");
    expect(waehleStufeNachLage(klub, "mittel", spieler({ wunsch: "hart" }), 0.01).modus).toBe("mittel");
  });

  it("wer gern pusht, baut am Reha-Zentrum, aber nur mit Geld", () => {
    const basis = {
      kaderGroesse: 14,
      spitzenbedarf: 10,
      fatigueAvg: 10,
      verletzungenDieseSaison: 0,
      verletzungenVorsaison: 0,
      aktuelleStufe: 0,
      finanzwert: 4,
      naechsteStufeKosten: 10,
    };
    expect(entscheideKiReha({ ...basis, freiesGeldNachRuecklage: 40 }).zielStufe).toBe(0);
    expect(entscheideKiReha({ ...basis, freiesGeldNachRuecklage: 40, pushtGern: true })).toMatchObject({ zielStufe: 2, bauen: true });
    expect(entscheideKiReha({ ...basis, freiesGeldNachRuecklage: 5, pushtGern: true })).toMatchObject({ zielStufe: 1, bauen: false });
  });
});
