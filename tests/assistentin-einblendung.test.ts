import { describe, expect, it } from "vitest";

import { EINBLENDUNG_LEER, anliegenFuer, ergaenze, leseEinblendungMerker, mitEinsatzliste } from "@/lib/assistent/einblendung";
import type { GameState } from "@/lib/data/olyDataTypes";

describe("Assistentin als Einblendung", () => {
  it("bietet in Spielen ohne Saisonkalender nichts an", () => {
    const alt = { season: { id: "season-1", matchdayIds: [] }, seasonState: {}, matchdayState: {}, teams: [], players: [], rosters: [] } as unknown as GameState;
    expect(anliegenFuer(alt, "T1")).toEqual([]);
  });

  it("liest einen kaputten oder leeren Merker als leer", () => {
    expect(leseEinblendungMerker(null)).toEqual(EINBLENDUNG_LEER);
    expect(leseEinblendungMerker("{")).toEqual(EINBLENDUNG_LEER);
    expect(leseEinblendungMerker('{"zu":true,"gesehen":["a",1]}')).toEqual({ zu: true, gesehen: ["a"], abgetan: [] });
  });

  it("merkt Schlüssel einmal und begrenzt die Liste", () => {
    expect(ergaenze(["a"], ["a", "b"])).toEqual(["a", "b"]);
    expect(ergaenze(Array.from({ length: 80 }, (_, i) => `s${i}`), ["neu"])).toHaveLength(80);
  });

  it("bietet auf der Taktik-Seite „Lücken füllen“ an, erst für die gewählte, dann für die andere Disziplin", () => {
    const nichts = () => {};
    const stand = (frei: number, andere: number, bedienbar = true) => ({
      aktiv: { name: "Mini DM", frei },
      andere: { name: "Takeshi", frei: andere },
      bedienbar,
      fuellen: nichts,
      wechseln: nichts,
      karten: nichts,
    });
    expect(mitEinsatzliste([], stand(2, 6), "m1")[0]).toMatchObject({ satz: "In Mini DM sind noch 2 Plätze offen. Soll ich sie füllen?", knopf: { art: "luecken" } });
    expect(mitEinsatzliste([], stand(0, 6), "m1")[0]!.knopf).toMatchObject({ art: "andere_disziplin", label: "Zu Takeshi" });
    expect(mitEinsatzliste([], stand(0, 0), "m1")).toEqual([]);
    expect(mitEinsatzliste([], stand(2, 6, false), "m1")).toEqual([]);
  });
});
