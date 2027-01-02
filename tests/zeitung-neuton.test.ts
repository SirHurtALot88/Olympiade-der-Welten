import { describe, expect, it } from "vitest";

import { klartext, klubSatz } from "@/lib/zeitung/sprache";
import { spitzenTexte, spitzenTitel, type SpitzenLage } from "@/lib/zeitung/sport-saetze";
import { anlaesse } from "@/lib/zeitung/vorschau";

const A = klubSatz("a", "Hell Raisers");
const B = klubSatz("b", "Well Done");
const LAGEN: SpitzenLage[] = ["viele", "gleich", "neu", "start", "geloest", "waechst", "schrumpft", "gleichbleibt"];

describe("Arenabote, neuer Ton", () => {
  it("rechnet die Tabellen-Meldung in allen Lagen ohne Gedankenstrich und mit richtiger Beugung", () => {
    for (const art of LAGEN)
      for (const d of [1, 3]) {
        const s = { A, B, d, davor: d + 1, punkte: 12, alle: [A, B, A] };
        for (const t of [...spitzenTitel(art, s), ...spitzenTexte(art, s)]) expect(klartext(t)).not.toMatch(/[—–]|undefined|object Object|ein Punkt aufholen|sind \w+ Punkten|(liegt|liegen) ein Punkt|(waren|lagen|bleiben) (es )?ein Punkt|[Aa]us ein Punkt|ein Punkt fehlen/);
      }
  });

  it("druckt eine Vorschau nur mit Anlass und nennt ihn", () => {
    const lage = (auftritte: unknown[], verletzt: unknown[]) =>
      ({
        nr: 2,
        tabelle: [],
        saison: {
          tage: [{ nr: 1, alleAuftritte: auftritte, paarungen: [] }],
          spieler: (id: string) => ({ ...klubSatz(id, "Mino"), id, name: "Mino", n: "Mino" }),
          gameState: { season: { id: "s", matchdayIds: ["m1", "m2", "m3"] }, rosters: [{ playerId: "p", teamId: "a" }], seasonState: { injuryEvents: verletzt } },
        },
      }) as unknown as Parameters<typeof anlaesse>[0];
    const H = { ...A, id: "a" } as unknown as Parameters<typeof anlaesse>[1];
    const G = { ...B, id: "b" } as unknown as Parameters<typeof anlaesse>[2];
    expect(anlaesse(lage([], []), H, G)).toEqual([]);
    const ausfall = anlaesse(
      lage([{ klubId: "a", spielerId: "p", pp: 4.5 }], [{ seasonId: "s", result: "injured", matchdayId: "m2", playerId: "p", unavailableForMatchdays: 2 }]),
      H,
      G,
    );
    expect(ausfall.map((x) => x.art)).toEqual(["ausfall"]);
    expect(klartext(ausfall[0]!.titel)).toBe("Die Hell Raisers müssen bei Well Done ohne Mino ran.");
  });
});
