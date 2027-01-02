import { afterEach, describe, expect, it } from "vitest";

import { stempleSkillBaumNeuesSpiel } from "@/lib/resolve/skill-baum-regel";
import { NEBENPFAD_SKILLS } from "@/lib/skills/nebenpfad-daten";
import { SKILL_BAEUME } from "@/lib/skills/skill-baum-daten";
import { SKILL_BILDER } from "@/lib/skills/skill-bilder";
import { skillSets, skillStandFuer, startStufe } from "@/lib/skills/skill-stand";

const stempel = { saat: 4711, abSaison: 1 };
const spielstand = () => ({ season: { id: "season-1" }, seasonState: { seasonId: "season-1" } }) as never;
const stand = (playerId: string, alter: number, saison = 1, unterklassen = ["Druid", "Jungle", "Warlock"]) => skillStandFuer({ stempel, playerId, unterklassen, alter, saison })!;

describe("Skill-Baum", () => {
  afterEach(() => {
    delete process.env.OLY_SKILL_BAUM;
  });

  it("stempelt nur ueber den Weg neues Spiel, einmal", () => {
    const gs = stempleSkillBaumNeuesSpiel(spielstand()) as { seasonState: { skillBaum?: unknown } };
    expect(gs.seasonState.skillBaum).toMatchObject({ abSaison: 1 });
    expect(stempleSkillBaumNeuesSpiel(gs as never)).toBe(gs);
    process.env.OLY_SKILL_BAUM = "aus";
    const alt = spielstand();
    expect(stempleSkillBaumNeuesSpiel(alt)).toBe(alt);
  });

  it("startet nach Alter", () => {
    expect([18, 20, 21, 23, 24, 26, 27, 35].map(startStufe)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
    const s = stand("p1", 22);
    expect(s.stufen.reduce((a, b) => a + b, 0)).toBe(2);
    expect(s.stufen[s.hauptPfad]).toBe(2);
  });

  it("bleibt ueber die Saisons fest, auch wenn der Spieler altert", () => {
    expect(stand("p1", 22, 1)).toEqual(stand("p1", 26, 5));
  });

  it("zieht den Nebenpfad aus einer weiteren Unterklasse, sonst aus der eigenen", () => {
    expect(["Jungle", "Warlock"]).toContain(stand("p1", 25).neben.unterklasse);
    const nur = stand("p1", 25, 1, ["Druid"]);
    expect(nur.neben.unterklasse).not.toBe(nur.baum.pfade[nur.hauptPfad].name);
    expect(nur.neben.knoten).toHaveLength(2);
  });

  it("gibt die Ulti erst ab der vierten Stufe ins Kampf-Set", () => {
    expect(skillSets(stand("p1", 24)).kampf.some((k) => k.art === "ulti")).toBe(false);
    expect(skillSets(stand("p1", 30)).kampf.some((k) => k.art === "ulti")).toBe(true);
  });

  it("hat keinen Baum fuer andere Unterklassen", () => {
    expect(skillStandFuer({ stempel, playerId: "p", unterklassen: ["Mage"], alter: 25, saison: 1 })).toBeNull();
  });

  it("jeder Knoten hat sein Bild", () => {
    const druid = SKILL_BAEUME.Druid;
    const namen = [druid.erkennung, ...druid.pfade.flatMap((p) => p.knoten)].flatMap((k) => [k.bild ?? k.name, ...k.ausbauten.map((a) => a.bild)]);
    const neben = Object.values(NEBENPFAD_SKILLS).flatMap((l) => l.map((s) => s[2]));
    expect([...namen, ...neben].filter((n) => !SKILL_BILDER.includes(n))).toEqual([]);
  });
});
