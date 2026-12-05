import { describe, expect, it } from "vitest";
import { parseWindowDays } from "./filter";

describe("Zeitfenster der Bestellliste", () => {
  it("mindestens 31 Tage, höchstens 400", () => {
    expect(parseWindowDays(undefined)).toBe(31);
    expect(parseWindowDays("5")).toBe(31);
    expect(parseWindowDays("62")).toBe(62);
    expect(parseWindowDays("9999")).toBe(400);
    expect(parseWindowDays("abc")).toBe(31);
  });
});
