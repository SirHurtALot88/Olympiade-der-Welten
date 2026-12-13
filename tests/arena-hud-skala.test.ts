import { describe, expect, it } from "vitest";
import {
  HUD_SKALA_MAX,
  HUD_SKALA_MIN,
  HUD_SKALA_STANDARD,
  groessteHudSkalaDiePasst,
  hudSkalaSchluessel,
  liesHudSkala,
  merkeHudSkala,
  normiereHudSkala,
} from "@/lib/foundation/battle-arena/arena-hud-skala";

function speicher() {
  const m = new Map<string, string>();
  return {
    m,
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

describe("HUD-Groesse der Arena", () => {
  it("normiert auf 5er-Schritte zwischen 70 und 140, Unsinn auf 100", () => {
    expect(normiereHudSkala(103)).toBe(105);
    expect(normiereHudSkala("60")).toBe(HUD_SKALA_MIN);
    expect(normiereHudSkala(500)).toBe(HUD_SKALA_MAX);
    expect(normiereHudSkala("abc")).toBe(HUD_SKALA_STANDARD);
    expect(normiereHudSkala(null)).toBe(HUD_SKALA_STANDARD);
  });

  it("speichert und liest je Besitzer getrennt", () => {
    const s = speicher();
    merkeHudSkala("chris-owner", 120, s);
    merkeHudSkala("franky_remote_placeholder", 80, s);
    expect(liesHudSkala("chris-owner", s)).toBe(120);
    expect(liesHudSkala("franky_remote_placeholder", s)).toBe(80);
    expect(liesHudSkala("ramona_local", s)).toBe(HUD_SKALA_STANDARD);
    expect(hudSkalaSchluessel("a")).not.toBe(hudSkalaSchluessel("b"));
  });

  it("Zuruecksetzen (100 %) loescht den Eintrag; ohne Speicher gilt der Standard", () => {
    const s = speicher();
    merkeHudSkala("x", 130, s);
    merkeHudSkala("x", 100, s);
    expect(s.m.size).toBe(0);
    expect(liesHudSkala("x", null)).toBe(HUD_SKALA_STANDARD);
    expect(() => merkeHudSkala("x", 90, null)).not.toThrow();
  });

  it("kaputter Speicher wirft nicht", () => {
    const kaputt = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); }, removeItem: () => { throw new Error("x"); } };
    expect(liesHudSkala("x", kaputt)).toBe(HUD_SKALA_STANDARD);
    expect(() => merkeHudSkala("x", 90, kaputt)).not.toThrow();
  });

  it("Obergrenze je Bildschirm: groesste Stufe ohne neue Maengel, nie unter 100", () => {
    const gesetzt: number[] = [];
    const messe = (grenze: number) => () => (gesetzt[gesetzt.length - 1] > grenze ? 3 : 1);
    expect(groessteHudSkalaDiePasst(140, (p) => gesetzt.push(p), messe(105))).toBe(105);
    expect(groessteHudSkalaDiePasst(140, (p) => gesetzt.push(p), messe(140))).toBe(140);
    expect(groessteHudSkalaDiePasst(140, (p) => gesetzt.push(p), messe(100))).toBe(HUD_SKALA_STANDARD);
    expect(gesetzt[gesetzt.length - 1]).toBe(HUD_SKALA_STANDARD);
    expect(groessteHudSkalaDiePasst(70, (p) => gesetzt.push(p), () => 9)).toBe(70);
    expect(gesetzt[gesetzt.length - 1]).toBe(70);
  });
});
