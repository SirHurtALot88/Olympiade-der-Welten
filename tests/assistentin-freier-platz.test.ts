import { describe, expect, it } from "vitest";

import { freierAbstand } from "@/app/foundation/assistentin/freier-platz";

const basis = { breite: 340, hoehe: 220, rechts: 18, ab: 18, bis: 220, fenster: { breite: 1920, hoehe: 1080 } };

describe("Freier Platz für die Assistentin", () => {
  it("bleibt unten, wenn dort nichts ist", () => {
    expect(freierAbstand({ ...basis, belegt: [{ left: 0, right: 500, top: 900, bottom: 1070 }] })).toBe(18);
  });
  it("rückt über eine Fußleiste", () => {
    const abstand = freierAbstand({ ...basis, belegt: [{ left: 1600, right: 1900, top: 1020, bottom: 1056 }] })!;
    expect(abstand).toBeGreaterThanOrEqual(60);
  });
  it("findet keinen Platz, wenn die Spalte voller Knöpfe ist", () => {
    const belegt = [0, 1, 2, 3, 4, 5].map((i) => ({ left: 1360, right: 1900, top: 700 + i * 60, bottom: 750 + i * 60 }));
    expect(freierAbstand({ ...basis, belegt })).toBeNull();
  });
});
