import { describe, expect, it } from "vitest";

import { beziehungenAnzeigeFuer, hatBeziehungen, leistenPosition, zusammenhaltFuer } from "@/lib/beziehungen/beziehungen-anzeige";
import { bucheBeziehung, bucheBeziehungPaar } from "@/lib/beziehungen/spieler-beziehungen";

function spiel(stand: unknown) {
  return {
    seasonState: { spielerBeziehungen: stand },
    teams: [
      { teamId: "T1", name: "Death Peaches" },
      { teamId: "T2", name: "Armageddon Aftermath" },
    ],
    players: [
      { id: "p-camille", name: "Camille" },
      { id: "p-alyssa", name: "Alyssa" },
      { id: "p-gear", name: "Gearstrike" },
      { id: "p-bubble", name: "Bubblegrim" },
      { id: "p-fremd", name: "Fremd" },
    ],
    rosters: [
      { teamId: "T1", playerId: "p-camille" },
      { teamId: "T1", playerId: "p-alyssa" },
      { teamId: "T1", playerId: "p-bubble" },
      { teamId: "T2", playerId: "p-gear" },
    ],
  } as never;
}

describe("Beziehungen-Anzeige (B3)", () => {
  it("liefert ohne Stand null (Regel aus: nichts zeigen)", () => {
    expect(beziehungenAnzeigeFuer(spiel(null), "p-camille")).toBeNull();
    expect(zusammenhaltFuer(spiel(undefined), ["p-camille", "p-alyssa"])).toBeNull();
  });

  it("trennt Freunde und Rivalen, Stufe als Wort, Narbe, Gegenseite", () => {
    let stand = bucheBeziehungPaar(null, "p-camille", "p-alyssa", { laufend: 25, narbe: 40 }, { laufend: 25, narbe: 40 });
    stand = bucheBeziehung(stand, "p-camille", "p-gear", { laufend: -35, narbe: -30 });
    stand = bucheBeziehung(stand, "p-camille", "p-bubble", { laufend: -15 });
    stand = bucheBeziehung(stand, "p-camille", "p-fremd", { laufend: 5 });
    const a = beziehungenAnzeigeFuer(spiel(stand), "p-camille")!;
    expect(a.verdeckt).toBe(false);
    expect(a.freunde.map((z) => z.name)).toEqual(["Alyssa"]);
    expect(a.freunde[0].stufeName).toBe("Bund");
    expect(a.freunde[0].farbe).toBe("#4da3ff");
    expect(a.freunde[0].imEigenenTeam).toBe(true);
    expect(a.rivalen.map((z) => z.name)).toEqual(["Gearstrike", "Bubblegrim"]);
    expect(a.rivalen[0].stufeName).toBe("Erzfeind");
    expect(a.rivalen[0].narbe).toBe("alt");
    expect(a.rivalen[1].stufeName).toBe("Reibung");
    expect(a.rivalen.some((z) => z.name === "Fremd")).toBe(false);
    expect(hatBeziehungen(a)).toBe(true);
  });

  it("zeigt eingehende Sicht nur, wo der Spieler es nicht erwidert", () => {
    const stand = bucheBeziehung(null, "p-gear", "p-camille", { laufend: -40 });
    const a = beziehungenAnzeigeFuer(spiel(stand), "p-camille")!;
    expect(a.freunde).toHaveLength(0);
    expect(a.eingehend.map((z) => z.name)).toEqual(["Gearstrike"]);
    expect(a.eingehend[0].stufeName).toBe("Rivale");
  });

  it("verdeckt bei Nebel, ohne Daten zu verraten", () => {
    const stand = bucheBeziehung(null, "p-camille", "p-gear", { laufend: -50 });
    const a = beziehungenAnzeigeFuer(spiel(stand), "p-camille", { nebel: true })!;
    expect(a).toEqual({ verdeckt: true, familie: [], freunde: [], rivalen: [], eingehend: [] });
  });

  it("Zusammenhalt zaehlt nur deutliche Paare der gelisteten Spieler", () => {
    let stand = bucheBeziehungPaar(null, "p-camille", "p-alyssa", { laufend: 25, narbe: 40 }, { laufend: 25, narbe: 40 });
    stand = bucheBeziehung(stand, "p-camille", "p-bubble", { laufend: -15 });
    stand = bucheBeziehung(stand, "p-camille", "p-gear", { laufend: -50 });
    const z = zusammenhaltFuer(spiel(stand), ["p-camille", "p-alyssa", "p-bubble"])!;
    expect(z.freundespaare).toBe(1);
    expect(z.reibungspaare).toBe(1);
    expect(z.paare.find((p) => p.freund)?.stufeName).toBe("Bund");
    expect(z.paare.some((p) => p.aName === "Gearstrike" || p.bName === "Gearstrike")).toBe(false);
  });

  it("Leiste: Bund +3, Erzfeind -3, Fremd 0", () => {
    expect(leistenPosition("bund")).toBe(3);
    expect(leistenPosition("erzfeind")).toBe(-3);
    expect(leistenPosition("fremd")).toBe(0);
  });
});
