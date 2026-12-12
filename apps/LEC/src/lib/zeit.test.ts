import { describe, expect, it } from "vitest";
import { berlinTag } from "./zeit";

describe("berlinTag", () => {
  it("rechnet den Berliner Tag wie Intl, auch an Tages- und Umstellungsgrenzen", () => {
    const ref = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(d);
    const start = Date.parse("2026-03-27T00:00:00Z");
    for (let t = start; t < start + 4 * 86_400_000; t += 17 * 60_000) expect(berlinTag(new Date(t))).toBe(ref(new Date(t)));
    const herbst = Date.parse("2026-10-23T00:00:00Z");
    for (let t = herbst; t < herbst + 4 * 86_400_000; t += 13 * 60_000) expect(berlinTag(new Date(t))).toBe(ref(new Date(t)));
    expect(berlinTag(new Date("2026-12-12T22:59:59Z"))).toBe("2026-12-12");
    expect(berlinTag(new Date("2026-12-12T23:00:00Z"))).toBe("2026-12-13");
  });
});
