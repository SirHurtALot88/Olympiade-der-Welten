import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { bereinigeRollen } from "@/lib/rollen/rollen-plan";
import { ZF_ETAPPENPUNKTE, ZF_ROLLEN_IDS, ZF_SKILL_REZEPT, loeseRollenPlan, schlageRollenVor, zfFolgtChance, type ZfFahrer } from "@/lib/rollen/time-trial";
import { rollenZeichen } from "@/lib/rollen/rollen-plan";
import { zfBalken, zfSkillWert, zfUrteil } from "@/lib/rollen/time-trial";
import { zfSatz } from "@/lib/rollen/time-trial-saetze";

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

describe("Vorschlag mit Charakter und Helfern", () => {
  const berg = { speed: 80, stamina: 80, intelligence: 80, dexterity: 80, power: 80, awareness: 80 };
  const wesen = (p: Partial<NonNullable<ZfFahrer["wesen"]>>) => ({ agg: 50, ner: 50, ehr: 50, ram: 50, fue: 50, egoman: false, ...p });
  const jin = { ...fahrer("jin", 73, 1, berg), wesen: wesen({ ehr: 100, egoman: true }) };
  const ripper = { ...fahrer("ripper", 64, 19, berg), wesen: wesen({ agg: 72, ner: 33 }) };
  const zyra = { ...fahrer("zyra", 55, 43, berg), wesen: wesen({ fue: 87 }) };
  const veit = fahrer("veit", 47, 76, { stamina: 55, intelligence: 55, awareness: 55, dexterity: 55 });
  it("ohne Helfer, der mithaelt, gibt es keinen Kapitaen: das grosse Ego reisst aus, der Ungeduldige klettert", () => {
    const team = [jin, ripper, zyra, veit];
    const plan = schlageRollenVor(team, "kapitaen");
    expect(Object.values(plan).some((p) => p.rolle === "kapitaen")).toBe(false);
    expect([plan.jin!.rolle, plan.ripper!.rolle, plan.zyra!.rolle, plan.veit!.rolle]).toEqual(["ausreisser", "bergfahrer", "sprinter", "frei"]);
    for (const f of team) expect(rollenZeichen(zfUrteil(f, plan[f.id]!.rolle, plan, team)), f.id).not.toBe("runter");
    expect(loeseRollenPlan(team, "kapitaen", null)).toEqual(plan);
  });
  it("Ego, Geduld und ein Helfer ergeben den Kapitaen; eigene Wahl bleibt Kapitaen", () => {
    const team = [jin, fahrer("h", 70, 80, berg), zyra, veit];
    const plan = schlageRollenVor(team, "kapitaen");
    expect(plan.jin!.rolle).toBe("kapitaen");
    expect(plan.h).toMatchObject({ rolle: "helfer", fuer: "jin" });
    expect(loeseRollenPlan([jin, ripper, zyra, veit], "kapitaen", { ripper: { rolle: "kapitaen" } }).ripper!.rolle).toBe("kapitaen");
  });
  it("der Satz beschreibt Typ und Rolle, ohne Pronomen, je Fahrer fest", () => {
    for (const f of [jin, ripper, zyra, veit]) {
      for (const r of ["kapitaen", "helfer", "bergfahrer", "ausreisser", "sprinter", "spezialist", "frei"]) {
        const s = zfSatz(f, r, jin, false);
        expect(s.text).toBe(zfSatz(f, r, jin, false).text);
        expect(s.text).not.toMatch(/(?<!\p{L})(er|ihn|ihm|sein|seine|sie|ihr)(?!\p{L})/iu);
      }
    }
  });
});

describe("Balken heissen wie die Rollen", () => {
  it("der Spezialist-Balken ist der Wert, mit dem der Motor Pflaster und Dirt angreift", () => {
    expect(lese("arena-engine/61-12-zeitfahren-rundfahrt.js")).toContain('spez:"ROBUST"');
    const f = fahrer("a", 60, 50, { awareness: 90, dexterity: 90, stamina: 90, intelligence: 90 });
    expect(zfBalken(f, "spezialist", schlageRollenVor([f]), [f]).wert).toBe(zfSkillWert(f.attribute, "spez"));
  });
  it("der Helfer-Balken ist rot, wenn er zu langsam ist, auch mit viel Teamgeist", () => {
    const team = [fahrer("jin", 73, 50), fahrer("veit", 47, 95, { stamina: 80, intelligence: 80, awareness: 80, dexterity: 80 })];
    expect(zfBalken(team[1]!, "helfer", schlageRollenVor(team), team).ton).toBe("schlecht");
  });
});
