/** Probelauf 30.12.: Suche ohne Treffer → „Rang 0.“ in jeder Disziplin. Der eigene Rang hängt nicht von der Suche ab. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Transfermarkt, Kaderstärke ohne gewählten Spieler", () => {
  const quelle = readFileSync("app/foundation/transfermarkt-modern/TransfermarktModern.tsx", "utf8");

  it("fällt ohne Wirkung auf den eigenen Liga-Rang zurück, nie auf 0", () => {
    expect(quelle).toContain("w?.vorher ?? staerkeRaenge[d]!");
    expect(quelle).not.toContain("w?.vorher ?? 0");
  });
});
