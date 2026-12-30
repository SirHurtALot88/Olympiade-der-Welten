import { describe, expect, it } from "vitest";

import type { BlSaisonSpielerModell } from "@/lib/foundation/bestenlisten/saison-modell";
import { TOP_ANZAHL, topNachPp } from "@/lib/season/saisonstand-top-spieler";

/** 14 Spieler nach PP fallend (wie `baueSaisonSpieler` sie liefert); ungerade in Klub „a“, gerade in „b“, Nr. 14 in der anderen Liga. */
const saison = {
  spieltage: [1, 2, 3, 4, 5, 6, 7],
  zeilen: Array.from({ length: 14 }, (_, i) => {
    const teamId = i === 13 || i === 0 ? "fremd" : i % 2 ? "a" : "b";
    return {
      spieler: {
        playerId: `p${i + 1}`,
        teamId,
        name: `Spieler ${i + 1}`,
        portraitSrc: null,
        initials: "S",
        saisons: [{ nr: 2, teamId, e: 3, pp: 40 - i, disz: new Map([["x", { pp: 3 }], ["y", { pp: 9 }]]) }],
      },
      einsaetze: [
        { spieltag: 2, pp: 4 },
        { spieltag: 7, pp: 1.5 },
        { spieltag: 7, pp: 2 },
      ],
    };
  }),
} as unknown as BlSaisonSpielerModell;

describe("topNachPp", () => {
  const liste = topNachPp(saison, 2, (t) => t !== "fremd");

  it("höchstens zehn, nur die gezeigte Liga, Reihenfolge und PP der Bestenliste", () => {
    expect(liste).toHaveLength(TOP_ANZAHL);
    expect(liste.map((z) => z.playerId).slice(0, 3)).toEqual(["p2", "p3", "p4"]);
    expect(liste.map((z) => z.wert).slice(0, 3)).toEqual([39, 38, 37]);
  });

  it("Form: die letzten fünf Spieltage je Tag summiert, Lücke ohne Einsatz", () => {
    expect(liste[0]!.form).toEqual([
      { spieltag: 3, pp: null },
      { spieltag: 4, pp: null },
      { spieltag: 5, pp: null },
      { spieltag: 6, pp: null },
      { spieltag: 7, pp: 3.5 },
    ]);
  });

  it("beste Disziplin nach PP dieser Saison", () => {
    expect(liste[0]!.beste).toEqual({ disziplinId: "y", pp: 9 });
  });
});

describe("topNachPp: Platzänderung zum letzten Spieltag", () => {
  const zeile = (id: string, pp: number, davor: number | null, danach = 0) => ({
    spieler: { playerId: id, teamId: "a", name: id, portraitSrc: null, initials: "S", saisons: [{ nr: 1, teamId: "a", e: 1, pp, disz: new Map() }] },
    einsaetze: [...(davor == null ? [] : [{ spieltag: 1, pp: davor }]), ...(danach ? [{ spieltag: 2, pp: danach }] : [])],
  });
  // Heute nach PP: A, NEU, B, …; davor: B vor C … vor K (11.), A dahinter (12.).
  const feld = ["B", "C", "D", "E", "F", "G", "H", "I", "J", "K"].map((id, i) => zeile(id, 20 - i, 20 - i));
  const zeilen = [zeile("A", 40, 1, 39), zeile("NEU", 30, null, 30), ...feld];
  const bau = () => topNachPp({ spieltage: [1, 2], zeilen } as unknown as BlSaisonSpielerModell, 1, () => true);

  it("Rang davor aus allen Spielern der Liga, auch jenseits der zehn; ohne früheren Einsatz keine Änderung", () => {
    const [a, neu, b] = bau();
    expect([a!.vorRang, a!.wechsel]).toEqual([11, 10]);
    expect(neu!.wechsel).toBeNull();
    expect([b!.vorRang, b!.wechsel]).toEqual([1, -2]);
  });

  it("nach nur einem Spieltag keine Änderung", () => {
    const eins = topNachPp({ spieltage: [1], zeilen: feld } as unknown as BlSaisonSpielerModell, 1, () => true);
    expect(eins.every((z) => z.wechsel == null)).toBe(true);
  });
});
