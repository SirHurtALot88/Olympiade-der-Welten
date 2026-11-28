import { describe, expect, it } from "vitest";
import { berlinDayAndHour, dailyRunDue } from "./dailyRun";

describe("Tageslauf um 0 Uhr Berliner Zeit", () => {
  it("rechnet den Berliner Tag und die Stunde im Winter und im Sommer", () => {
    expect(berlinDayAndHour(new Date("2026-11-28T23:30:00Z"))).toEqual({ day: "2026-11-29", hour: 0 });
    expect(berlinDayAndHour(new Date("2026-07-14T22:05:00Z"))).toEqual({ day: "2026-07-15", hour: 0 });
    expect(berlinDayAndHour(new Date("2026-07-14T21:59:00Z"))).toEqual({ day: "2026-07-14", hour: 23 });
  });
  it("startet einmal je Tag in der Stunde 0", () => {
    const t = new Date("2026-11-28T23:10:00Z");
    expect(dailyRunDue(t, null)).toEqual({ due: true, day: "2026-11-29" });
    expect(dailyRunDue(t, "2026-11-29").due).toBe(false);
    expect(dailyRunDue(t, "2026-11-28").due).toBe(true);
    expect(dailyRunDue(new Date("2026-11-29T09:00:00Z"), null).due).toBe(false);
  });
});
