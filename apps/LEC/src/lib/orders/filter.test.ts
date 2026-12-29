import { describe, expect, it } from "vitest";
import { parseMonat, parseWindowDays, parseZeige } from "./filter";

describe("Zeitfenster der Bestellliste", () => {
  it("mindestens 31 Tage, höchstens 400", () => {
    expect(parseWindowDays(undefined)).toBe(31);
    expect(parseWindowDays("5")).toBe(31);
    expect(parseWindowDays("62")).toBe(62);
    expect(parseWindowDays("9999")).toBe(400);
    expect(parseWindowDays("abc")).toBe(31);
  });
});

describe("Monat der Bestellliste", () => {
  it("nimmt nur gültige Monate", () => {
    expect(parseMonat("2026-03")).toBe("2026-03");
    expect(parseMonat(["2026-12", "x"])).toBe("2026-12");
    expect(parseMonat("2026-13")).toBeNull();
    expect(parseMonat("2026-3")).toBeNull();
    expect(parseMonat("1999-01")).toBeNull();
    expect(parseMonat(undefined)).toBeNull();
  });
});

describe("Angezeigte Tage der Bestellliste", () => {
  it("zuerst 10 Tage, in Schritten mehr, höchstens das Fenster", () => {
    expect(parseZeige(undefined)).toBe(10);
    expect(parseZeige("3")).toBe(10);
    expect(parseZeige("30")).toBe(30);
    expect(parseZeige("9999")).toBe(400);
    expect(parseZeige("x")).toBe(10);
  });
});
