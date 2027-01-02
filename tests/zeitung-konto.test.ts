import { describe, expect, it } from "vitest";

import { frisch } from "@/lib/zeitung/baustein";
import { heissUndKalt, preisschild } from "@/lib/zeitung/bausteine-konto";
import { klartext, klubSatz, satz } from "@/lib/zeitung/sprache";
import { leeresGedaechtnis, mitGelesen } from "@/lib/text/textbausteine";

/** 30.12.: Preisschild, Heiß und kalt, Gedächtnis der Fassungen. */
describe("Arenabote: Fassungen", () => {
  it("nimmt Ungelesenes zuerst, auch über die Saison hinaus", () => {
    const vorrat = [satz`eins`, satz`zwei`, satz`drei`];
    let gedaechtnis = leeresGedaechtnis();
    const gesehen = new Set<string>();
    for (let nr = 1; nr <= 3; nr += 1) {
      const wahl = frisch({ gedaechtnis, nr, saison: { saveId: "s", nummer: 1 } as never }, "t", vorrat);
      gesehen.add(wahl.id);
      gedaechtnis = mitGelesen(gedaechtnis, [wahl.id]);
    }
    expect(gesehen.size).toBe(3);
  });
});

/** Spieler `id` holt an den genannten Spieltagen `pp`; acht Spieler, alle beim selben Klub. */
function lage(nr: number, ppJe: (i: number, spieltag: number) => number | null, abloesen: number[] = []) {
  const ids = Array.from({ length: 8 }, (_, i) => `p${i}`);
  const tage = Array.from({ length: nr }, (_, t) => ({
    nr: t + 1,
    auftritte: ids.flatMap((spielerId, i) => {
      const pp = ppJe(i, t + 1);
      return pp == null ? [] : [{ spielerId, klubId: "k", pp }];
    }),
  }));
  return {
    nr,
    saison: {
      tage,
      klubs: new Map([["k", {}]]),
      spieler: (id: string) => ({ id, name: id, n: [id] }),
      gameState: {
        season: { id: "s1", matchdayIds: Array.from({ length: 20 }, (_, i) => `m${i + 1}`) },
        transferHistory: abloesen.map((fee, i) => ({ seasonId: "s1", transferType: "buy", playerId: `p${i}`, toTeamId: "k", fee, matchdayId: "m1" })),
      },
    },
  } as never;
}

describe("Arenabote: Preisschild", () => {
  const preise = [10, 20, 30, 40, 50, 60, 70, 80];

  it("misst PP je C und hält beide Seiten auseinander", () => {
    const { gut, teuer } = preisschild(lage(6, (i) => (i === 4 ? 10 : i < 6 ? 2 : 0.5), preise));
    expect(gut.map((k) => k.spieler.id)).toEqual(["p4"]);
    expect(teuer.map((k) => k.spieler.id)).toEqual(["p7", "p6"]);
  });

  it("stellt niemanden an den Pranger, der meistens fehlte", () => {
    const { teuer } = preisschild(lage(6, (i, tag) => (i === 7 ? (tag === 1 ? 0 : null) : i < 6 ? 2 : 0.5), preise));
    expect(teuer.map((k) => k.spieler.id)).not.toContain("p7");
  });
});

describe("Arenabote: Heiß und kalt", () => {
  it("vergleicht den Schnitt je Spieltag, nicht die Summen", () => {
    // p0 wird stärker, p1 bricht ein, p2 bleibt gleich (mehr Spieltage davor als danach), p3 bis p7 ebenso.
    const { heiss, kalt } = heissUndKalt(lage(14, (i, tag) => (i === 0 ? (tag > 10 ? 5 : 1) : i === 1 ? (tag > 10 ? 0.5 : 4) : 2)));
    expect(heiss[0]!.spieler.id).toBe("p0");
    expect(kalt.map((k) => k.spieler.id)).toEqual(["p1"]);
  });

  it("sortiert nach Zuwachs, nicht nach dem höchsten Wert", () => {
    // p0 ist oben, legt aber kaum zu; p1 springt; p2 springt, bleibt aber unter der Mindestleistung; p3 bricht ein.
    const werte: [number, number][] = [[4.3, 4.6], [1.3, 3.9], [0.1, 1.2], [4, 0.5]];
    const { heiss } = heissUndKalt(lage(14, (i, tag) => (werte[i] ?? [2, 2])[tag > 10 ? 1 : 0]!));
    expect(heiss.map((k) => k.spieler.id)).toEqual(["p1", "p0"]);
  });

  it("braucht genug Spieltage davor", () => {
    expect(heissUndKalt(lage(7, () => 1)).heiss).toEqual([]);
  });
});
