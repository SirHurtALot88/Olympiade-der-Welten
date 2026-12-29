import { afterEach, describe, expect, it } from "vitest";
import { handelsklubAktivFuer, stempleHandelsklub, stempleHandelsklubNeuesSpiel } from "@/lib/resolve/handelsklub";

const stand = (gameMode = "battle") => ({ scenarioMeta: { gameMode }, season: { id: "season-1", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-1", matchdayResults: [] } }) as never;

describe("handelsklub: Stempel und Rueckweg", () => {
  afterEach(() => {
    delete process.env.OLY_HANDELSKLUB;
  });

  it("nur neue Spiele bekommen die Regel, laufende nie", () => {
    expect(handelsklubAktivFuer(stempleHandelsklubNeuesSpiel(stand()))).toBe(true);
    expect(handelsklubAktivFuer(stempleHandelsklub(stand()))).toBe(false);
    expect(handelsklubAktivFuer(stempleHandelsklubNeuesSpiel(stand("manager")))).toBe(false);
  });

  it("Rueckweg und Notbremse", () => {
    const neu = stempleHandelsklubNeuesSpiel(stand());
    process.env.OLY_HANDELSKLUB = "alt-sofort";
    expect(handelsklubAktivFuer(neu)).toBe(false);
    process.env.OLY_HANDELSKLUB = "alt";
    expect(handelsklubAktivFuer(stempleHandelsklubNeuesSpiel(stand()))).toBe(false);
  });
});
