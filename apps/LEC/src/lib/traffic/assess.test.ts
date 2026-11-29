import { describe, expect, it } from "vitest";
import { assessTraffic, type TrafficInput } from "./assess";

const NOW = new Date("2026-12-01T12:00:00Z");
const base: TrafficInput = { views: 50, impressions: 1000, sold: 0, at: new Date("2026-11-29T12:00:00Z"), now: NOW, active: true, stock: 2, listedDays: 200, vk: 9.99, marketValue: 6 };

describe("assessTraffic", () => {
  it("angesehen, nicht gekauft, Preis zu hoch -> Preisvorschlag", () => {
    const r = assessTraffic(base)!;
    expect(r.kind).toBe("angesehen");
    expect(r.action).toBe(true);
    expect(r.text).toMatch(/67 % über dem Marktwert/);
  });
  it("angesehen bei Marktpreis -> Foto/Titel prüfen", () => {
    expect(assessTraffic({ ...base, vk: 6 })!.text).toMatch(/Foto/);
  });
  it("keine Aufrufe seit langem gelistet -> unsichtbar", () => {
    const r = assessTraffic({ ...base, views: 0 })!;
    expect(r.kind).toBe("unsichtbar");
    expect(r.action).toBe(true);
  });
  it("keine Aufrufe, aber neu -> ruhig, keine Aufgabe", () => {
    const r = assessTraffic({ ...base, views: 0, listedDays: 5 })!;
    expect(r.kind).toBe("ruhig");
    expect(r.action).toBe(false);
  });
  it("ohne Bestand keine Aufgabe", () => {
    expect(assessTraffic({ ...base, stock: 0 })!.action).toBe(false);
  });
  it("verkauft -> läuft", () => {
    const r = assessTraffic({ ...base, sold: 3 })!;
    expect(r.kind).toBe("laeuft");
    expect(r.text).toMatch(/6 %/);
  });
  it("veralteter Bericht zählt nicht", () => {
    expect(assessTraffic({ ...base, at: new Date("2026-06-01T12:00:00Z") })).toBeNull();
  });
  it("ohne Bericht null", () => {
    expect(assessTraffic({ ...base, views: null })).toBeNull();
  });
});
