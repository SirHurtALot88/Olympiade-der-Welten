import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { bereinigeRollen } from "@/lib/rollen/rollen-plan";
import { ZF_ETAPPENPUNKTE, ZF_ROLLEN_IDS, ZF_SKILL_REZEPT, loeseRollenPlan, schlageRollenVor, zfFolgtChance, type ZfFahrer } from "@/lib/rollen/time-trial";
import { rollenZeichen } from "@/lib/rollen/rollen-plan";
import { zfSatz, zfUrteil } from "@/lib/rollen/time-trial";

const lese = (p: string) => readFileSync(p, "utf8");
const fahrer = (id: string, eignung: number, teamgeist = 50, attribute: ZfFahrer["attribute"] = {}): ZfFahrer => ({ id, name: id, eignung, attribute, teamgeist, profi: 50 });

describe("Anzeige und Motor rechnen gleich", () => {
  it("die Sub-Skill-Mischung ist die des Motors", () => {
    const motor = lese("arena-engine/62-03-zeitfahren-art.js");
    const namen = { berg: "ENDTEMPO", sprint: "ANTRITT", dirt: "GESPUER", spez: "ROBUST", ausdauer: "STEHEN" } as const;
    for (const [k, name] of Object.entries(namen)) {
      const zeile = new RegExp(`\\n\\s*${name}:\\s*\\{([^}]*)\\}`).exec(motor)![1]!;
      const ausMotor = Object.fromEntries(zeile.split(",").map((t) => t.split(":").map((x) => x.trim())).map(([a, w]) => [a, Number(w)]));
      expect(ausMotor, name).toEqual(ZF_SKILL_REZEPT[k as keyof typeof namen]);
    }
  });

  it("die Etappenpunkte sind die des Motors", () => {
    const motor = lese("arena-engine/61-12c-zeitfahren-rollen.js");
    const block = /const ZF_RO_FELD=Object\.freeze\(\{([\s\S]*?)\}\);/.exec(motor)![1]!;
    for (const [n, punkte] of Object.entries(ZF_ETAPPENPUNKTE)) expect(block).toContain(`${n}:[${punkte.join(",")}]`);
  });

  it("die Hoer-Kurve ist die der Anweisungen", () => {
    expect(lese("arena-engine/20-06-kern-charakter.js")).toContain("folge:Object.freeze({grund:1.3, teamgeist:14, profi:28})");
    expect(zfFolgtChance(50, 50)).toBeCloseTo(1 / (1 + Math.exp(-1.3)), 10);
  });
});

describe("Vorschlag und eigene Wahl", () => {
  const team = [fahrer("a", 80), fahrer("b", 70, 90), fahrer("c", 60, 20), fahrer("d", 55, 40)];

  it("steht ohne Klick: Kapitaen ist der Beste, ein Helfer arbeitet fuer ihn", () => {
    const plan = schlageRollenVor(team, "kapitaen");
    expect(plan.a!.rolle).toBe("kapitaen");
    expect(Object.values(plan).filter((p) => p.rolle === "helfer")).toHaveLength(1);
    expect(Object.values(plan).find((p) => p.rolle === "helfer")!.fuer).toBe("a");
  });

  it("die Binde geht vor der Eignung", () => {
    const plan = schlageRollenVor(team.map((f) => (f.id === "c" ? { ...f, kapitaen: true } : f)));
    expect(plan.c!.rolle).toBe("kapitaen");
  });

  it("'Auf Angriff' hat keine Helfer", () => {
    expect(Object.values(schlageRollenVor(team, "angriff")).some((p) => p.rolle === "helfer")).toBe(false);
  });

  it("eine eigene Wahl gewinnt, es bleibt hoechstens ein Kapitaen, Helfer helfen keinem Helfer", () => {
    const plan = loeseRollenPlan(team, "kapitaen", { c: { rolle: "kapitaen" }, b: { rolle: "helfer", fuer: "d" }, d: { rolle: "helfer", fuer: "b" } });
    expect(plan.c!.rolle).toBe("kapitaen");
    expect(Object.values(plan).filter((p) => p.rolle === "kapitaen")).toHaveLength(1);
    expect(plan.b!.fuer).toBe("c");
    expect(plan.d!.fuer).toBe("c");
  });

  it("bereinigt fremde Spieler, unbekannte Rollen und sich selbst als Ziel", () => {
    const sauber = bereinigeRollen({ a: { rolle: "helfer", fuer: "a", gehtMit: "gegner" }, x: { rolle: "helfer" }, b: { rolle: "nix" } }, new Set(["a", "b"]), ZF_ROLLEN_IDS);
    expect(sauber).toEqual({ a: { rolle: "helfer", gehtMit: "gegner" } });
  });
});

describe("die Rolle kommt beim Motor an", () => {
  it("die Aufstellung wird samt Rolle in place uebernommen", () => {
    expect(lese("arena-engine/50-01-ui-werte-aufstellung-ki-spaehen.js")).toContain("place[n].rolle=e.rolle");
  });
});

describe("Ein Zeichen je Rolle", () => {
  it("Koennen ist der Start, ungern senkt, Teambedarf hebt oder senkt", () => {
    expect(rollenZeichen({ koennen: "gut" })).toBe("hoch");
    expect(rollenZeichen({ koennen: "gut", ungern: true })).toBe("gleich");
    expect(rollenZeichen({ koennen: "mittel", bedarf: 1 })).toBe("hoch");
    expect(rollenZeichen({ koennen: "schlecht" })).toBe("runter");
  });
  it("ein Helfer, der viel schwaecher als sein Schuetzling ist, wird gewarnt", () => {
    const basis = { attribute: {}, teamgeist: 90, profi: 90 };
    const schwach = { ...basis, id: "a", name: "A", eignung: 47 };
    const stark = { ...basis, id: "b", name: "B", eignung: 73 };
    expect(zfSatz(schwach, "helfer", stark, false).rot).toMatch(/Zu langsam/);
    expect(zfSatz(stark, "helfer", schwach, false).rot).toMatch(/Kostet Puste/);
  });
});

describe("Der Vorschlag setzt nichts Rotes", () => {
  const berg = { speed: 80, stamina: 80, intelligence: 80, dexterity: 80, power: 80, awareness: 80 };
  const team = [fahrer("jin", 73, 1, berg), fahrer("ripper", 64, 60, berg), fahrer("zyra", 55, 43, berg), fahrer("veit", 47, 76, { stamina: 55, intelligence: 55, awareness: 55, dexterity: 55 })];
  it("Helfer fuer den Kapitaen wird nur, wer mithalten kann; der Langsame faehrt fuer den Bergfahrer", () => {
    const plan = schlageRollenVor(team, "kapitaen");
    expect(plan.jin!.rolle).toBe("kapitaen");
    expect(plan.veit).toMatchObject({ rolle: "helfer" });
    expect(plan.veit!.fuer).not.toBe("jin");
    expect(Object.values(plan).some((p) => p.rolle === "helfer" && p.fuer === "jin")).toBe(true);
    for (const f of team) expect(rollenZeichen(zfUrteil(f, plan[f.id]!.rolle, plan, team)), f.id).not.toBe("runter");
    expect(loeseRollenPlan(team, "kapitaen", null)).toEqual(plan);
  });
  it("wer nur ungern und schlecht helfen wuerde, wird nicht Helfer, sondern behaelt seine gute Rolle", () => {
    const plan = schlageRollenVor([team[0]!, fahrer("ripper", 64, 1, berg), team[2]!, team[3]!], "kapitaen");
    expect(plan.ripper!.rolle).toBe("bergfahrer");
    expect(Object.values(plan).some((p) => p.fuer === "jin")).toBe(false);
    expect(zfSatz(team[0]!, "kapitaen", undefined, false, true).rot).toMatch(/Keiner kann/);
  });
  it("kann keiner mithalten, bekommt ein Kapitaen mit Binde keinen Helfer", () => {
    const solo = [{ ...fahrer("a", 90, 50, berg), kapitaen: true }, fahrer("b", 60, 80), fahrer("c", 55, 80), fahrer("d", 50, 80)];
    expect(Object.values(schlageRollenVor(solo, "kapitaen")).some((p) => p.rolle === "helfer" && p.fuer === "a")).toBe(false);
  });
});
