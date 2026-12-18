import { describe, expect, it } from "vitest";
import { erzeugeDrossel, passwortStimmt, absenderSchluessel } from "./login-schutz";

describe("passwortStimmt", () => {
  it("erkennt richtig und falsch, auch bei unterschiedlicher Laenge", () => {
    expect(passwortStimmt("geheim", "geheim")).toBe(true);
    expect(passwortStimmt("geheim", "geheim2")).toBe(false);
    expect(passwortStimmt("", "geheim")).toBe(false);
  });
});

describe("Drossel", () => {
  it("sperrt nach 5 Fehlversuchen und gibt nach 15 Minuten frei", () => {
    const d = erzeugeDrossel(5, 15 * 60 * 1000);
    for (let i = 0; i < 4; i++) d.fehlversuch("a", 1000 + i);
    expect(d.gesperrtFuerSekunden("a", 2000)).toBe(0);
    d.fehlversuch("a", 1004);
    expect(d.gesperrtFuerSekunden("a", 2000)).toBeGreaterThan(0);
    expect(d.gesperrtFuerSekunden("b", 2000)).toBe(0);
    expect(d.gesperrtFuerSekunden("a", 1000 + 15 * 60 * 1000 + 10)).toBe(0);
  });
  it("Erfolg setzt zurueck", () => {
    const d = erzeugeDrossel(2, 1000);
    d.fehlversuch("a", 1);
    d.fehlversuch("a", 2);
    d.erfolg("a");
    expect(d.gesperrtFuerSekunden("a", 3)).toBe(0);
  });
});

describe("absenderSchluessel", () => {
  it("nimmt die erste Adresse aus x-forwarded-for", () => {
    expect(absenderSchluessel(new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" }))).toBe("1.2.3.4");
    expect(absenderSchluessel(new Headers())).toBe("unbekannt");
  });
});
