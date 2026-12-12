import { describe, expect, it } from "vitest";

import { kapitaensMomentText } from "@/lib/morale/kapitaens-moment-text";
import {
  abgesetztFolgeSatz,
  abgesetztText,
  aufDemPlatzSatz,
  autoErnanntText,
  kapitaensErnennenText,
  kapitaensGeschlecht,
  kapitaensIstText,
  kapitaensTitel,
  vertretungSatz,
  vizeSatz,
} from "@/lib/morale/kapitaens-sprache";

/** Chris 07.12.: „Bitte auch darauf achten dass "SEIN/IHR" korrekt genutzt wird da wir einige weibliche charaktere haben!“ */
const sie = { name: "Vision", gender: "f" };
const er = { name: "Runo", gender: "m" };
const neutral = { name: "Nim", gender: "n" };

const PRONOMEN_M = /\b(er|sein|seine|seiner|seinem|seinen|ihn|ihm)\b/;
const PRONOMEN_F = /\b(sie|ihr|ihre|ihrer|ihrem|ihren)\b/;

describe("Kapitaens-Texte geschlechtsrichtig", () => {
  it("Geschlecht aus den Spielerdaten (m/f/n, Rueckfall neutral)", () => {
    expect(kapitaensGeschlecht("f")).toBe("f");
    expect(kapitaensGeschlecht("female")).toBe("f");
    expect(kapitaensGeschlecht("m")).toBe("m");
    expect(kapitaensGeschlecht("n")).toBe("n");
    expect(kapitaensGeschlecht("x")).toBe("n");
    expect(kapitaensGeschlecht(null)).toBe("n");
  });

  it("Titel und Knopf: Kapitänin / Kapitän / neutral ohne Pronomen", () => {
    expect(kapitaensTitel(sie)).toBe("Kapitänin");
    expect(kapitaensTitel(er)).toBe("Kapitän");
    expect(kapitaensErnennenText(sie)).toBe("Vision zur Kapitänin machen");
    expect(kapitaensErnennenText(er)).toBe("Runo zum Kapitän machen");
    expect(kapitaensErnennenText(neutral)).toBe("Nim die Binde geben");
    expect(kapitaensIstText(sie)).toBe("Vision ist Kapitänin");
    expect(autoErnanntText(sie)).toContain("zur Kapitänin");
    expect(abgesetztText(sie)).toBe("Als Kapitänin abgesetzt");
  });

  it("Vize-Satz: ihrer/seiner/ohne Pronomen, sie/er traegt die Binde", () => {
    const f = vizeSatz({ name: "Flimmera", gender: "f" }, er, "Rückhalt", "+2,2");
    expect(f).toContain("ihrer besten Wirkung");
    expect(f).toContain("trägt sie die Binde");
    expect(f).not.toMatch(PRONOMEN_M);
    const m = vizeSatz(er, sie, "Rückhalt", "+1,0");
    expect(m).toContain("seiner besten Wirkung");
    expect(m).toContain("trägt er die Binde");
    const n = vizeSatz(neutral, sie, "Rückhalt", "+1,0");
    expect(n).not.toMatch(PRONOMEN_M);
    expect(n).not.toMatch(PRONOMEN_F);
    expect(n).toContain("trägt Nim die Binde");
  });

  it("Bank, Vertretung, Abgesetzt: Pronomen passen zum Spieler", () => {
    expect(aufDemPlatzSatz(sie, false)).toContain("sie wirkt");
    expect(aufDemPlatzSatz(er, false)).toContain("er wirkt");
    expect(aufDemPlatzSatz(neutral, false)).not.toMatch(PRONOMEN_F);
    expect(vertretungSatz({ name: "Flimmera", gender: "f" }, sie, "verletzt")).toContain("für die verletzte Vision");
    expect(vertretungSatz({ name: "Flimmera", gender: "f" }, er, "verletzt")).toContain("für den verletzten Runo");
    expect(abgesetztFolgeSatz(sie, -5)).toContain("weil sie");
    expect(abgesetztFolgeSatz(er, -5)).toContain("weil er");
    expect(abgesetztFolgeSatz(neutral, -5)).not.toMatch(PRONOMEN_M);
  });

  it("Kapitaens-Moment: Titel der Bauchbinde fuer Kapitänin", () => {
    const t = kapitaensMomentText({ art: "nerven", ton: "plus", traegerId: "v", traegerName: "Vision", stufe: 5, form: 1.5, kapitaenAufgestellt: false, gegnerTeamIds: ["A-A"] }, sie, "Armageddon Aftermath");
    expect(t.titel).toBe("Vision hält die Kabine ruhig");
    expect(t.satz).toContain("Rivalen-Duell gegen Armageddon Aftermath");
    expect(t.satz).toContain("sie wirkt von der Bank");
    expect(t.chips).toContain("Kapitänin auf der Bank: halb");
  });
});
