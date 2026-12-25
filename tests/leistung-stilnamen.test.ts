import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Seiten-CSS bleibt nach dem Seitenwechsel geladen. Spielplan und Reiter „Leistung“ nutzten beide `.spl`, `.spl-kopf`, `.spl-erg` und
 * `.spl-leer`: danach standen die Spaltenköpfe neben ihren Werten (Chris, 25.12.).
 */
const klassen = (pfad: string) => new Set([...readFileSync(pfad, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/\.(spl[a-zA-Z0-9_-]*)/g)].map((m) => m[1]!));

describe("Stilnamen Leistung gegen Spielplan", () => {
  it("der Reiter Leistung benutzt keinen Klassennamen, den der Spielplan global gestaltet", () => {
    const spielplan = klassen("app/foundation/spielplan-modern/spielplan-modern.css");
    const leistung = klassen("app/foundation/spielerprofil/leistung/leistung.css");
    expect([...leistung].filter((k) => spielplan.has(k))).toEqual([]);
  });
});
