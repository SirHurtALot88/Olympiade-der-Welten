import { afterEach, describe, expect, it } from "vitest";

import { stempleSkillBaumNeuesSpiel } from "@/lib/resolve/skill-baum-regel";
import { AST_SKILLS } from "@/lib/skills/nebenpfad-daten";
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

  it("startet mit dem ersten Skill jedes Asts, die Mitte nach Alter", () => {
    expect([18, 20, 21, 23, 24, 26, 27, 35].map(startStufe)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
    expect(stand("p1", 22).aeste.map((a) => a.stufe)).toEqual([1, 2, 1]);
  });

  it("bleibt ueber die Saisons fest, auch wenn der Spieler altert", () => {
    expect(stand("p1", 22, 1)).toEqual(stand("p1", 26, 5));
  });

  it("baut je Unterklasse einen Ast, die Haupt-Unterklasse in der Mitte mit Ulti", () => {
    const s = stand("p1", 25);
    expect(s.aeste.map((a) => a.quelle)).toEqual(["Jungle", "Druid", "Warlock"]);
    expect(s.aeste.map((a) => a.knoten.length)).toEqual([3, 4, 3]);
  });

  it("fuellt fehlende Unterklassen mit weiteren eigenen Pfaden", () => {
    const zwei = stand("p1", 25, 1, ["Druid", "Warlock"]);
    expect(zwei.aeste.map((a) => a.quelle)).toEqual(["Warlock", "Druid", "Druid"]);
    const eine = stand("p1", 25, 1, ["Druid"]);
    expect(new Set(eine.aeste.map((a) => a.pfad)).size).toBe(3);
  });

  it("legt drei Skills und erst ab der vierten Stufe die Ulti ins Kampf-Set", () => {
    expect(skillSets(stand("p1", 24)).kampf).toHaveLength(3);
    const alt = skillSets(stand("p1", 30)).kampf;
    expect(alt).toHaveLength(4);
    expect(alt[3].art).toBe("ulti");
  });

  it("hat keinen Baum fuer andere Unterklassen", () => {
    expect(skillStandFuer({ stempel, playerId: "p", unterklassen: ["Mage"], alter: 25, saison: 1 })).toBeNull();
  });

  it("jeder Knoten hat sein Bild", () => {
    const druid = SKILL_BAEUME.Druid;
    const namen = [druid.erkennung, ...druid.pfade.flatMap((p) => p.knoten)].flatMap((k) => [k.bild ?? k.name, ...k.ausbauten.map((a) => a.bild)]);
    const neben = Object.values(AST_SKILLS).flatMap((l) => l.map((s) => s[2]));
    expect([...namen, ...neben].filter((n) => !SKILL_BILDER.includes(n))).toEqual([]);
  });
});
