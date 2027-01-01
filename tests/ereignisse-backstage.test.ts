import { describe, expect, it } from "vitest";

import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege } from "@/lib/ereignisse/buch";

import { BACKSTAGE_VORLAGEN } from "@/lib/ereignisse/katalog-backstage";
import { stelleBriefZu } from "@/lib/ereignisse/takt";
import { backstageKiOption, rechneBackstageAb } from "@/lib/ereignisse/takt-backstage";
import { EREIGNIS_VORLAGEN } from "@/lib/ereignisse/katalog";
import { MENSCHEN_ALTSTAND, MENSCHEN_TEILE } from "@/lib/resolve/menschen-regel";
import { backstageSzene } from "./helpers-backstage-szene";

describe("Backstage-Vorfälle S94 bis S98", () => {
  it("sind im Katalog und in laufenden Spielen nachrüstbar", () => {
    for (const nr of Object.keys(BACKSTAGE_VORLAGEN)) expect(EREIGNIS_VORLAGEN).toHaveProperty(nr);
    expect(MENSCHEN_TEILE).toContain("backstage");
    expect(MENSCHEN_ALTSTAND).toContain("backstage");
  });

  it("kommen ohne die Regel nicht", () => {
    const ctx = { gameState: { seasonState: {}, season: { matchdayIds: [] } }, teamId: "A", saveId: "s", seasonId: "x", spieltag: 5, halbserie: 1 } as never;
    for (const vorlage of Object.values(BACKSTAGE_VORLAGEN)) expect(vorlage.baue(ctx)).toBeNull();
  });

  it("KI und delegierte Manager geben weder Geld noch ihr Wort", () => {
    const eintrag = (katalogNr: string, ids: string[]) => ({ katalogNr, optionen: ids.map((id) => ({ id })) }) as never;
    const team = { teamId: "A", cash: 100 } as never;
    const gs = {} as never;
    expect(backstageKiOption(gs, eintrag("S94", ["laufen", "preis", "verbot", "still"]), team, false, 8)).toBe("verbot");
    expect(backstageKiOption(gs, eintrag("S94", ["laufen", "preis", "verbot", "still"]), team, false, 2)).toBe("laufen");
    expect(backstageKiOption(gs, eintrag("S96", ["zusagen", "begruenden", "abwinken"]), team, true, 5)).toBe("begruenden");
    expect(backstageKiOption(gs, eintrag("S98", ["zusagen", "erklaeren", "ueberhoeren"]), team, false, 5)).toBe("erklaeren");
    expect(backstageKiOption(gs, eintrag("S01", []), team, false, 5)).toBeNull();
  });
});

describe("Backstage-Vorfälle in einem Spielstand", () => {
  const ctx = (gameState: ReturnType<typeof backstageSzene>) => ({ gameState, teamId: "t", saveId: "save", seasonId: "s1", spieltag: 6, halbserie: 1 as const });
  const zustellen = (nr: "S94" | "S95" | "S96" | "S97" | "S98") => {
    const gs = backstageSzene();
    const stand = stelleBriefZu(gs, ctx(gs), nr, "spieler", gs.teams[0]!);
    expect(stand, nr).not.toBeNull();
    return { stand: stand!, brief: ereignisEintraege(stand!)[0]! };
  };
  const moralVon = (gs: ReturnType<typeof backstageSzene>, id: string) => gs.playerMoraleState!.find((m) => m.playerId === id)!.morale;

  it("jeder Anlass bringt einen Brief mit ganzen Sätzen und ohne lange Gedankenstriche", () => {
    for (const nr of ["S94", "S95", "S96", "S97", "S98"] as const) {
      const { brief } = zustellen(nr);
      expect(brief.optionen!.length).toBeGreaterThanOrEqual(3);
      expect(JSON.stringify([brief.titel, brief.text, brief.optionen!.map((o) => [o.label, o.detail])])).not.toMatch(/[–—]|undefined|NaN/);
    }
  });

  it("Wette: der Bessere gewinnt, die Abrechnung passiert einmal", () => {
    const { stand, brief } = zustellen("S94");
    const gesagt = beantworteEreignis(stand, { eintragId: brief.id, optionId: "laufen", von: "mensch", saveId: "save", spieltag: 6 }).gameState;
    const s = gesagt.seasonState;
    const nach = {
      ...gesagt,
      seasonState: {
        ...s,
        matchdayResults: [...s.matchdayResults!, { id: "r6", seasonId: "s1", matchdayId: "s1-md-6" }],
        playerDisciplinePerformances: [...s.playerDisciplinePerformances!, { matchdayResultId: "r6", teamId: "t", playerId: "p3", scoreContribution: 6 }, { matchdayResultId: "r6", teamId: "t", playerId: "p4", scoreContribution: 3 }],
      },
    } as unknown as typeof gesagt;
    const input = { saveId: "save", gewertet: 6, spieltag: 7, istKi: () => false };
    const fertig = rechneBackstageAb(nach, input);
    expect(moralVon(fertig, "p3")).toBe(65);
    expect(moralVon(fertig, "p4")).toBe(56);
    expect(rechneBackstageAb(fertig, input)).toBe(fertig);
  });

  it("Formkarte: ein gebrochenes Wort kostet, erst nach der Frist", () => {
    const { stand, brief } = zustellen("S96");
    const gesagt = beantworteEreignis(stand, { eintragId: brief.id, optionId: "zusagen", von: "mensch", saveId: "save", spieltag: 6 }).gameState;
    const input = { saveId: "save", spieltag: 7, istKi: () => false };
    expect(rechneBackstageAb(gesagt, { ...input, gewertet: 7 })).toBe(gesagt);
    expect(moralVon(rechneBackstageAb(gesagt, { ...input, gewertet: 8 }), "p1")).toBe(52);
  });
});
