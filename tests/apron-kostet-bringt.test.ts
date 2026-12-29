/**
 * Apron in Worten (19.12.): Zone, Kosten-/Nutzen-Satz und Kurzbeschriftung. Nur Anzeige, die Zahlen kommen
 * aus der Hochrechnung; hier wird geprueft, dass der Text sie richtig benennt.
 */
import { describe, expect, it } from "vitest";

import { apronHoverText, apronKostetBringtText, apronKurz, apronZoneAusAbstand } from "@/lib/finance/apron-kostet-bringt";

const basis = {
  gebucht: false,
  line1: 77.3,
  line2: 90.2,
  topf: 51,
  zahlerCount: 9,
  empfaengerCount: 20,
  konjunkturhebel: 1,
  capAnteil: 0.5,
  satzZone1: 0.8,
  satzZone2: 1.6,
};

describe("Apron in Worten", () => {
  it("Zone folgt den Abstaenden, genau auf der Linie ist noch Zone darunter", () => {
    expect(apronZoneAusAbstand(-3, -16)).toBe("unter_linie_1");
    expect(apronZoneAusAbstand(0, -13)).toBe("unter_linie_1");
    expect(apronZoneAusAbstand(5, -8)).toBe("zwischen_den_linien");
    expect(apronZoneAusAbstand(20, 7)).toBe("ueber_linie_2");
  });

  it("Empfaenger: nennt den Anteil am Topf", () => {
    const t = apronKostetBringtText({ ...basis, zone: "unter_linie_1", abgabe: 0, ausgleich: 2.5, gedeckelt: false, distanceLine1: -10, distanceLine2: -23 });
    expect(t).toContain("unter dem 1st Apron");
    expect(t).toContain("2,5 C");
  });

  it("Empfaenger mit winzigem Anteil: sagt klein statt leer, wenn der Topf nicht leer ist", () => {
    const klein = apronKostetBringtText({ ...basis, topf: 1, zahlerCount: 1, empfaengerCount: 31, zone: "unter_linie_1", abgabe: 0, ausgleich: 0, gedeckelt: false, distanceLine1: -25, distanceLine2: -42 });
    expect(klein).toContain("klein");
    expect(klein).not.toContain("leer");
    const leer = apronKostetBringtText({ ...basis, topf: 0, zahlerCount: 0, zone: "unter_linie_1", abgabe: 0, ausgleich: 0, gedeckelt: false, distanceLine1: -25, distanceLine2: -42 });
    expect(leer).toContain("leer");
  });

  it("Zahler zwischen den Linien: 80 % auf den Ueberschuss", () => {
    const t = apronKostetBringtText({ ...basis, zone: "zwischen_den_linien", abgabe: 4, ausgleich: 0, gedeckelt: false, distanceLine1: 5, distanceLine2: -8 });
    expect(t).toContain("zahlst 4,0 C");
    expect(t).toContain("80 % auf 5,0 C zwischen den Linien");
  });

  it("Zahler ueber Linie 2: beide Saetze, Deckel wird genannt", () => {
    const t = apronKostetBringtText({ ...basis, zone: "ueber_linie_2", abgabe: 30, ausgleich: 0, gedeckelt: true, distanceLine1: 20, distanceLine2: 7 });
    expect(t).toContain("80 % auf 12,9 C zwischen den Linien");
    expect(t).toContain("160 % auf 7,0 C über dem 2nd Apron");
    expect(t).toContain("Deckel greift");
  });

  it("Ueber der Linie ohne Abgabe: erklaert die Konjunktur statt eine Null zu zeigen", () => {
    const t = apronKostetBringtText({ ...basis, konjunkturhebel: 0, zone: "zwischen_den_linien", abgabe: 0, ausgleich: 0, gedeckelt: false, distanceLine1: 5, distanceLine2: -8 });
    expect(t).toContain("zahlst aber nichts");
  });

  it("Kurzbeschriftung und Hover benennen Rolle und Betrag", () => {
    expect(apronKurz({ distanceLine1: 5, distanceLine2: -8, abgabe: 4, empfaenger: false })).toEqual({ zone: "1st–2nd Apron", rolle: "zahler" });
    expect(apronKurz({ distanceLine1: -2, distanceLine2: -15, abgabe: 0, empfaenger: true }).rolle).toBe("empfaenger");
    const h = apronHoverText({ name: "Lava Lords", eigen: false, gehaltsbasis: 85, line1: 77.3, line2: 90.2, abgabe: 6.2, ausgleich: 0, empfaenger: false, gedeckelt: false });
    expect(h).toContain("Lava Lords zahlt hochgerechnet 6,2 C");
    expect(h).toContain("1st Apron 77,3 C");
  });
});
