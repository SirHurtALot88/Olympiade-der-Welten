import { describe, expect, it } from "vitest";

import { erzeugeTaktSchutz, istGehalteneLeertaste, knopfDarfPicken, taktSchutzSchluessel, TAKT_SPERRE_MS } from "@/app/foundation/draft-modern/draft-takt-schutz";

/** Der goldene Draft-Knopf darf durch eine gehaltene oder nachgedrückte Leertaste nicht zweimal auslösen. */
describe("Draft-Taktgeber: Schutz vor der doppelten Leertaste", () => {
  const lage = { binDran: true, draftStand: 7, antwort: null, beschaeftigt: false, vorwahl: "p1" };
  const baue = () => {
    let zeit = 10_000;
    const schutz = erzeugeTaktSchutz(() => zeit);
    schutz.merke(taktSchutzSchluessel(lage));
    zeit += TAKT_SPERRE_MS + 1;
    return { schutz, warte: (ms: number) => (zeit += ms) };
  };

  it("gehaltene Taste zählt nicht, außer in Textfeldern", () => {
    const knopf = { tagName: "BUTTON" } as unknown as EventTarget;
    const suche = { tagName: "INPUT" } as unknown as EventTarget;
    expect(istGehalteneLeertaste({ code: "Space", repeat: true, target: knopf })).toBe(true);
    expect(istGehalteneLeertaste({ code: "Space", repeat: false, target: knopf })).toBe(false);
    expect(istGehalteneLeertaste({ code: "ArrowDown", repeat: true, target: knopf })).toBe(false);
    expect(istGehalteneLeertaste({ code: "Space", repeat: true, target: suche })).toBe(false);
  });

  it("zwei eigene Picks hintereinander: nach dem Pick bleibt der Knopf kurz zu", () => {
    const { schutz, warte } = baue();
    expect(schutz.frei()).toBe(true);
    // Angebot unterwegs, dann neuer Stand mit dem nächsten vorgewählten Spieler; du bist weiter dran.
    schutz.merke(taktSchutzSchluessel({ ...lage, beschaeftigt: true }));
    warte(2_000);
    schutz.merke(taktSchutzSchluessel({ ...lage, draftStand: 8, vorwahl: "p2" }));
    expect(schutz.frei()).toBe(false);
    warte(TAKT_SPERRE_MS + 1);
    expect(schutz.frei()).toBe(true);
  });

  it("Gegenangebot: dieselbe Taste nimmt es nicht gleich an", () => {
    const { schutz, warte } = baue();
    const gegen = { art: "gegen", text: "Er will 2,7 C." };
    schutz.merke(taktSchutzSchluessel({ ...lage, beschaeftigt: true }));
    schutz.merke(taktSchutzSchluessel({ ...lage, antwort: gegen, beschaeftigt: true }));
    warte(TAKT_SPERRE_MS + 1);
    // Erst wenn die Antwort fertig gebucht ist, beginnt die Sperre neu.
    schutz.merke(taktSchutzSchluessel({ ...lage, antwort: gegen }));
    expect(schutz.frei()).toBe(false);
    warte(TAKT_SPERRE_MS + 1);
    expect(schutz.frei()).toBe(true);
  });

  it("dein eigener Wechsel der Liste bei gleichem Stand sperrt nicht", () => {
    const { schutz } = baue();
    schutz.merke(taktSchutzSchluessel({ ...lage, vorwahl: "p1" }));
    expect(schutz.frei()).toBe(true);
  });
});

describe("Draft-Taktgeber: im Nachzug gibt es kein „am Zug“", () => {
  it("bietet im Nachzug trotzdem an, in der laufenden Reihenfolge nur am eigenen Zug", () => {
    expect(knopfDarfPicken({ darfPicken: true, amZug: false, status: "nachzug" })).toBe(true);
    expect(knopfDarfPicken({ darfPicken: true, amZug: true, status: "aktiv" })).toBe(true);
    expect(knopfDarfPicken({ darfPicken: false, amZug: false, status: "nachzug" })).toBe(false);
    expect(knopfDarfPicken({ darfPicken: true, amZug: false, status: "aktiv" })).toBe(false);
  });
});
