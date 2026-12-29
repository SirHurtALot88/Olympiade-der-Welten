import { describe, expect, it } from "vitest";
import { berlinDayAndHour, dailyRunDue, startLaufTag } from "./dailyRun";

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

describe("startLaufTag", () => {
  it("lässt den heutigen Nachtlauf offen, wenn der Server vor der Laufstunde startet", () => {
    // 01:30 Berliner Zeit (Winterzeit = UTC+1), Billbee-Vollabruf um 4 Uhr.
    const start = new Date("2026-12-29T00:30:00Z");
    expect(startLaufTag(start, 4)).toBeNull();
    expect(dailyRunDue(new Date("2026-12-29T03:05:00Z"), startLaufTag(start, 4), 4)).toEqual({ due: true, day: "2026-12-29" });
  });
  it("gilt ab der Laufstunde als erledigt (der Start-Abgleich holt nach)", () => {
    expect(startLaufTag(new Date("2026-12-29T03:10:00Z"), 4)).toBe("2026-12-29");
    expect(startLaufTag(new Date("2026-12-29T10:00:00Z"), 4)).toBe("2026-12-29");
    expect(startLaufTag(new Date("2026-12-29T10:00:00Z"), 0)).toBe("2026-12-29");
  });
});
