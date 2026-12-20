import { describe, expect, it } from "vitest";
import { ruhmVerlaufText, spieltagNummerFuerId, verlaufAnzeige } from "@/lib/ausruestung/ausruestung-verlauf";

const IDS = Array.from({ length: 20 }, (_, i) => `season-2-matchday-${i + 1}`);

describe("Ausruestung-Verlauf: Spieltag-Nummer statt roher ID", () => {
  it("nimmt die Nummer aus matchdayIds und faellt auf die ID-Zahl zurueck", () => {
    expect(spieltagNummerFuerId(IDS, "season-2-matchday-7")).toBe(7);
    expect(spieltagNummerFuerId(IDS, "matchday-20")).toBe(20);
    expect(spieltagNummerFuerId(undefined, "matchday-12")).toBe(12);
    expect(spieltagNummerFuerId(IDS, "irgendwas")).toBeNull();
  });

  it("schreibt neue Zeilen ohne rohe ID", () => {
    expect(ruhmVerlaufText(IDS, "season-2-matchday-3", 2, false)).toBe("Spieltag 3: +2 Ruhm");
    expect(ruhmVerlaufText(IDS, "season-2-matchday-3", 2, true)).toBe("Spieltag 3: +2 Ruhm, Holztruhe für den ersten Sieg");
  });

  it("zeigt alte Zeilen mit roher ID als Nummer, einmal", () => {
    const a = verlaufAnzeige({ spieltag: 9, text: "Spieltag matchday-20: +2 Ruhm" }, IDS);
    expect(a).toEqual({ kopf: "Spieltag 20", text: "+2 Ruhm" });
    expect(JSON.stringify(a)).not.toContain("matchday");
  });

  it("neue Zeile und Zeile ohne Spieltag im Text", () => {
    expect(verlaufAnzeige({ spieltag: 4, text: "Spieltag 3: +2 Ruhm" }, IDS)).toEqual({ kopf: "Spieltag 3", text: "+2 Ruhm" });
    expect(verlaufAnzeige({ spieltag: 4, text: "Holztruhe geöffnet: x" }, IDS)).toEqual({ kopf: "Spieltag 4", text: "Holztruhe geöffnet: x" });
    expect(verlaufAnzeige({ spieltag: 0, text: "Start" }, IDS).kopf).toBe("Vor dem ersten Spieltag");
  });

  it("zeigt alte Umlaut-Ersatzschreibung im Verlauf deutsch (Runde 5), der Spielstand bleibt", () => {
    const eintrag = { spieltag: 3, text: "Ausgeruestet: Verstärkte Robe des Pfaus an Elythra" };
    expect(verlaufAnzeige(eintrag, IDS).text).toBe("Ausgerüstet: Verstärkte Robe des Pfaus an Elythra");
    expect(eintrag.text.startsWith("Ausgeruestet")).toBe(true);
  });
});
