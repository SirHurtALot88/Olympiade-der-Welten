import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";

import { pruefeArchivZeilen, pruefeRegeln } from "../scripts/saisonlauf-regeln";
import { ATTRIBUTE } from "../scripts/saisonlauf-bericht";

const spieler = (id: string, wert = 50) => ({ id, rating: 1, marketValue: 10, attributeSheetStats: Object.fromEntries(ATTRIBUTE.map((k) => [k, wert])) });
const stand = (teile: Record<string, unknown>) =>
  ({
    season: { id: "season-1" },
    seasonState: {},
    teams: [{ teamId: "t", cash: 5 }],
    rosters: Array.from({ length: 12 }, (_x, i) => ({ teamId: "t", playerId: `p${i}`, salary: 1 })),
    players: Array.from({ length: 12 }, (_x, i) => spieler(`p${i}`)),
    ...teile,
  }) as unknown as GameState;
const pruefe = (g: GameState, extra: Partial<Parameters<typeof pruefeRegeln>[0]> = {}) => pruefeRegeln({ g, ligaVon: () => "liga1", festeEinnahmen: () => 20, ...extra });

describe("Regelpruefung im Langlauf", () => {
  it("meldet bei einem gesunden Stand nichts", () => {
    expect(pruefe(stand({})).alarme).toEqual([]);
  });

  it("meldet Kasse im Minus, ungueltige Zahlen, doppelte und verschwundene Spieler", () => {
    const basisStand = stand({});
    const g = stand({
      teams: [{ teamId: "t", cash: -1 }],
      players: [...basisStand.players.slice(0, 11), { ...spieler("p11"), marketValue: null, attributeSheetStats: {} }],
      schattenWelt: { teams: [{ id: "k", spieler: [{ p: "p0" }, { p: "weg" }] }] },
    });
    const text = pruefe(g, { vorherIds: ["p0", "fort"] }).alarme.join("\n");
    for (const teil of ["Klubs im Minus", "Attribut ungueltig", "zwei Kadern", "fehlenden Spieler", "verschwunden"]) expect(text).toContain(teil);
  });

  it("meldet Drift gegen den ersten Stand", () => {
    const basis = pruefe(stand({})).zahlen;
    const staerker = stand({ players: Array.from({ length: 12 }, (_x, i) => spieler(`p${i}`, 70)) });
    expect(pruefe(staerker, { basis }).alarme.some((a) => a.startsWith("Staerke liga1"))).toBe(true);
  });
});

describe("Archivpruefung", () => {
  const e = (id: string) => ({ id, playerId: "p", teamId: "t", disciplineId: "d", scoreContribution: 2, finalPlayerScore: 5 });
  const summe = (einsaetze: number) => [{ playerId: "p", teamId: "t", disciplineId: "d", einsaetze, punkte: 2 * einsaetze }];
  it("ist still, wenn alles passt, und meldet fehlende und abweichende Einsaetze", () => {
    expect(pruefeArchivZeilen([e("a")], [e("a"), e("b")], summe(2), [{ playerId: "p", appearances: 2 }])).toEqual([]);
    const text = pruefeArchivZeilen([e("a"), e("c")], [e("a")], summe(2), [{ playerId: "p", appearances: 3 }]).join("\n");
    for (const teil of ["fehlen", "Summen", "Rueckblick"]) expect(text).toContain(teil);
  });
});
