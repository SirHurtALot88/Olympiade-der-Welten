import { describe, expect, it } from "vitest";

import {
  berechneKapitaensProfil,
  deckleKapitaensForm,
  fuehrungswertAlt,
  halbiereProfil,
  kombiniereMitVize,
  KAPITAENS_GESAMTDECKEL,
  normalisiereKapitaensTrait,
  profilAusStufen,
  stufenOhneGesamtdeckel,
  teamFarbeAusIdentitaet,
} from "@/lib/morale/kapitaens-profil-rechner";

import { DP, spieler } from "./kapitaens-hilfe";

const p = (name: string) => spieler(DP.find((d) => d[0] === name)!);
const FARBE: Record<string, "red" | "green" | "blue" | "yellow"> = { Mage: "blue", Bard: "yellow", Tactician: "yellow", Sprinter: "green", Hero: "yellow" };
const profil = (name: string) => berechneKapitaensProfil(p(name), { teamFarbe: "yellow", klassenFarbe: FARBE[p(name).className] });

describe("Kapitaens-Profil: eine Rechenstelle (Konzept 07.12., Rechenbeispiel Abschnitt 3)", () => {
  it("Vision: Taktiker, Spielplan und Nervenstaerke am Deckel +5, Summe +18,7", () => {
    const v = profil("Vision");
    expect(v.rolle).toBe("operator");
    expect(v.stufen).toEqual({ rueckhalt: 0.5, aufrichten: 3.8, kabine: 2.6, vorstand: 1.4, strahl: 0.8, plan: 5, nerven: 5, haerte: -0.4 });
    expect(v.summe).toBe(18.7);
    expect(v.wirkungen.find((w) => w.key === "plan")?.deckel).toBe("max");
  });

  it("Seraphene: Antreiber, Strahlkraft +5 mit Teamfarbe, Summe +18,3", () => {
    const s = profil("Seraphene");
    expect(s.rolle).toBe("inspirer");
    expect(s.stufen.strahl).toBe(5);
    expect(s.stufen.rueckhalt).toBe(3);
    expect(s.summe).toBe(18.3);
    expect(s.wirkungen.find((w) => w.key === "rueckhalt")?.teile.some((t) => t.quelle === "teamfarbe")).toBe(true);
  });

  it("Devlish: Zuchtmeister kostet Rueckhalt (−1), Haerte +2; der Tippfehler „Maniupulative“ zaehlt als Manipulative", () => {
    const d = profil("Devlish");
    expect(d.rolle).toBe("enforcer");
    expect(d.stufen.rueckhalt).toBe(-1.1);
    expect(d.stufen.haerte).toBe(2.7);
    expect(d.summe).toBe(6.6);
    expect(normalisiereKapitaensTrait("Maniupulative")).toBe("manipulative");
    expect(d.wirkungen.find((w) => w.key === "kabine")?.teile.find((t) => t.quelle === "trait")?.wert).toBe(-1);
  });

  it("negative Stufen bis −2: Bubblegrim kostet (Summe −1,3, Rueckhalt am Deckel −2)", () => {
    const b = profil("Bubblegrim");
    expect(b.stufen.rueckhalt).toBe(-2);
    expect(b.wirkungen.find((w) => w.key === "rueckhalt")?.deckel).toBe("min");
    expect(b.stufen.nerven).toBe(-0.9);
    expect(b.summe).toBe(-1.3);
  });

  it("Rollen-Bonus: Taktiker +1 Spielplan/Nerven, Zuchtmeister +2 Haerte −1 Rueckhalt, Antreiber +1 Aufrichten/Strahlkraft", () => {
    const teil = (name: string, key: string) => profil(name).wirkungen.find((w) => w.key === key)?.teile.find((t) => t.quelle === "rolle")?.wert ?? 0;
    expect(teil("Vision", "plan")).toBe(1);
    expect(teil("Vision", "nerven")).toBe(1);
    expect(teil("Devlish", "haerte")).toBe(2);
    expect(teil("Devlish", "rueckhalt")).toBe(-1);
    expect(teil("Seraphene", "aufrichten")).toBe(1);
    expect(teil("Seraphene", "strahl")).toBe(1);
  });

  it("Gesamtdeckel 24: positive Stufen werden anteilig gekuerzt, nie multipliziert in die Breite", () => {
    const super_ = spieler(["Max", "Hero", "m", ["Eloquent", "Motivated", "Caring", "Loyal", "Disciplined", "Resourceful", "Fearless", "Sexy"], [], { charisma: 100, will: 100, spirit: 100, determination: 100, awareness: 100, intelligence: 100, stamina: 100, torment: 100 }]);
    const pr = berechneKapitaensProfil(super_, { teamFarbe: "yellow", klassenFarbe: "yellow" });
    expect(pr.positivRoh).toBe(40);
    expect(pr.summe).toBeLessThanOrEqual(KAPITAENS_GESAMTDECKEL + 0.05);
    expect(pr.wirkungen.every((w) => w.stufe <= 5)).toBe(true);
    expect(pr.wirkungen.some((w) => w.deckel === "gesamt")).toBe(true);
  });

  it("Vize gibt die Haelfte der besten Wirkung dazu, innerhalb +5", () => {
    const kombi = kombiniereMitVize(profil("Vision"), profil("Flimmera"), "Flimmera");
    // Flimmeras beste Wirkung ist Rueckhalt (+4,9 mit Teamfarbe, Klassenfarbe gelb im Spiel): +2,45 auf Visions ungerundete +0,47
    expect(kombi.stufen.rueckhalt).toBe(2.9);
    expect(kombi.stufen.plan).toBe(5);
    expect(kombi.wirkungen.find((w) => w.key === "rueckhalt")?.teile.some((t) => t.quelle === "vize")).toBe(true);
  });

  it("Halbieren (erster Spieltag nach einem Wechsel), Form-Deckel −1,4 … +3,0, Schnappschuss ohne Verlust", () => {
    const v = profil("Vision");
    expect(halbiereProfil(v).stufen.plan).toBe(2.5);
    expect(deckleKapitaensForm(3.5)).toBe(3);
    expect(deckleKapitaensForm(-2)).toBe(-1.4);
    const zurueck = profilAusStufen(v.playerId, v.rolle, stufenOhneGesamtdeckel(v));
    expect(zurueck.stufen).toEqual(v.stufen);
    expect(zurueck.summe).toBe(v.summe);
  });

  it("alte Fuehrungsformel bleibt als Rueckweg und Vergleichsspalte (eine Kopie statt drei)", () => {
    expect(fuehrungswertAlt(p("Vision"), 70)).toBeCloseTo(0.32 * 45 + 0.2 * 83 + 0.18 * 55 + 0.16 * 84 + 0.08 * 70 + 12, 1);
  });

  it("Teamfarbe = staerkste Achse der Identitaet", () => {
    expect(teamFarbeAusIdentitaet({ pow: 1, spe: 2, men: 3, soc: 9.65 })).toBe("yellow");
    expect(teamFarbeAusIdentitaet({ pow: 9, spe: 2, men: 3, soc: 1 })).toBe("red");
  });
});
