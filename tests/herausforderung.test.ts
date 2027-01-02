import { describe, expect, it } from "vitest";

import { ansageTeilAktiv } from "@/lib/ansage/ansage";
import type { GameState, HerausforderungEintrag } from "@/lib/data/olyDataTypes";
import {
  herausforderungFolge,
  herausforderungAusgang,
  herausforderungOffen,
  herausforderungPflicht,
  schliesseHerausforderung,
  setzeHerausforderungAntwort,
  wagemut,
} from "@/lib/herausforderung/herausforderung";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { herausforderungSpruch } from "@/lib/herausforderung/sprueche";
import { MENSCHEN_NACHRUESTBAR, MENSCHEN_TEILE, stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";

const eintrag: HerausforderungEintrag = {
  seasonId: "season-1",
  matchdayId: "md-2",
  disciplineId: "tdm",
  anlass: "derby",
  art: "augenhoehe",
  abstand: 3,
  forderer: { teamId: "A", playerId: "a" },
  gefordert: { teamId: "B", playerId: "b" },
};

function stand(teile: readonly string[] = MENSCHEN_TEILE, aus?: string[]): GameState {
  const gs = stempleSaisonKalenderNeuesSpiel(stempleMenschenRegelNeuesSpiel(
    {
      season: { id: "season-1", matchdayIds: ["md-1", "md-2"], currentMatchday: 2 },
      seasonState: { seasonId: "season-1", herausforderungen: [eintrag], schedule: [] },
      matchdayState: { matchdayId: "md-2" },
      rosters: [],
      players: [],
      teams: [],
    } as unknown as GameState,
    teile,
  ));
  return aus ? ({ ...gs, seasonState: { ...gs.seasonState, menschenRegel: { ...gs.seasonState.menschenRegel!, aus } } } as GameState) : gs;
}

const einsatz = (playerId: string, points: number) => ({ matchdayId: "md-2", playerId, disciplineId: "tdm", points });

describe("Herausforderungen", () => {
  it("nur neue Spiele: eigener Teil, nichts zum Nachrüsten", () => {
    expect(MENSCHEN_TEILE).toContain("herausforderung");
    expect(MENSCHEN_NACHRUESTBAR).not.toContain("herausforderung");
  });

  it("ersetzt die Ansage; der Rückweg bringt sie zurück", () => {
    const mit = stand();
    const ohneKalender = ansageTeilAktiv(stand(MENSCHEN_TEILE.filter((t) => t !== "herausforderung")), "md-2");
    expect(ansageTeilAktiv(mit, "md-2")).toBe(false);
    expect(ansageTeilAktiv(stand(MENSCHEN_TEILE, ["herausforderung"]), "md-2")).toBe(ohneKalender);
  });

  it("der Charakter entscheidet: Ruhe schlägt Wildheit", () => {
    expect(wagemut({ traitsPositive: ["Ambitious"], traitsNegative: [] })).toBe("wild");
    expect(wagemut({ traitsPositive: ["Relaxed"], traitsNegative: ["Egomaniac"] })).toBe("nie");
    expect(wagemut({ traitsPositive: [], traitsNegative: ["Lazy"] })).toBe("nie");
    expect(wagemut({ traitsPositive: ["Loyal"], traitsNegative: [] })).toBe("normal");
  });

  it("Startwerte aus dem Konzept, Rücken stärken mal 1,5", () => {
    expect(herausforderungFolge(eintrag, "forderer", "forderer", false)).toEqual({ fans: 3, moral: 3 });
    expect(herausforderungFolge(eintrag, "gefordert", "forderer", true)).toEqual({ fans: -4.5, moral: -4.5 });
    const david = { art: "david" as const, abstand: 25 };
    expect(herausforderungFolge(david, "forderer", "forderer", false)).toEqual({ fans: 16, moral: 8 });
    expect(herausforderungFolge({ ...david, abstand: 14 }, "forderer", "forderer", false)).toEqual({ fans: 10, moral: 8 });
    expect(herausforderungFolge(david, "forderer", "dagegen", false)).toEqual({ fans: 2, moral: 2 });
    expect(herausforderungFolge(david, "gefordert", "forderer", false)).toEqual({ fans: -3, moral: -4 });
    expect(herausforderungFolge(david, "gefordert", "gefordert", false)).toEqual({ fans: 0, moral: 0 });
  });

  it("wertet nach PP; wer nicht läuft, lässt verfallen; David darf knapp dagegenhalten", () => {
    const gs = stand();
    const urteil = (e: HerausforderungEintrag, a: number | null, b: number | null) =>
      herausforderungAusgang(gs, e, [...(a == null ? [] : [einsatz("a", a)]), ...(b == null ? [] : [einsatz("b", b)]), einsatz("x", 1)])?.ausgang;
    expect(urteil(eintrag, 3, 2)).toBe("forderer");
    expect(urteil(eintrag, 2, 2)).toBe("remis");
    expect(urteil(eintrag, null, 2)).toBe("verfallen");
    const david = { ...eintrag, art: "david" as const };
    expect(urteil(david, 2.4, 4)).toBe("dagegen");
    expect(urteil(david, 2.3, 4)).toBe("gefordert");
    expect(urteil({ ...david, gefordert: { ...david.gefordert, antwort: "bremsen" } }, 4, 1)).toBe("gebremst");
  });

  it("jeder greift nur beim eigenen Klub ein, bis die Arena offen ist", () => {
    const gs = stand();
    expect(herausforderungOffen(gs, "A", "md-2")).toBe(true);
    const ergebnis = setzeHerausforderungAntwort(gs, { teamId: "B", matchdayId: "md-2", antwort: "staerken" });
    expect(ergebnis.ok).toBe(true);
    const neu = (ergebnis as { gameState: GameState }).gameState.seasonState.herausforderungen![0]!;
    expect(neu.gefordert.antwort).toBe("staerken");
    expect(neu.forderer.antwort).toBeUndefined();
    const zu = schliesseHerausforderung(gs, "A", "md-2");
    expect(herausforderungOffen(zu, "A", "md-2")).toBe(false);
    expect(herausforderungOffen(zu, "B", "md-2")).toBe(true);
  });

  it("die KI stellt Beteiligte auf, gebremst nicht", () => {
    const gs = stand();
    expect(herausforderungPflicht(gs, "B", "md-2")).toEqual({ playerId: "b", disciplineId: "tdm" });
    const gebremst = (setzeHerausforderungAntwort(gs, { teamId: "A", matchdayId: "md-2", antwort: "bremsen" }) as { gameState: GameState }).gameState;
    expect(herausforderungPflicht(gebremst, "B", "md-2")).toBeNull();
  });

  it("Sprüche füllen den Namen ein", () => {
    for (let wurf = 0; wurf < 24; wurf += 1) {
      const s = herausforderungSpruch({ anlass: "lauf", david: wurf % 3 === 0, wild: wurf % 2 === 0, name: "Gargonth", wurf });
      expect(s).not.toContain("{n}");
      expect(s.length).toBeGreaterThan(5);
    }
  });
});
