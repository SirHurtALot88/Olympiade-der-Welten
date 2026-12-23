import { describe, expect, it } from "vitest";
import { stempleWechselGehalt, stempleWechselGehaltNeuesSpiel, wechselGehaltAktivFuer } from "@/lib/resolve/wechsel-gehalt";

const spielstand = () => ({ season: { id: "season-1", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-1", matchdayResults: [] } }) as never;

describe("wechsel-gehalt: Stempel", () => {
  it("nur ein neues Spiel stempelt neu, ein laufender Stand bleibt alt", () => {
    expect(wechselGehaltAktivFuer(stempleWechselGehaltNeuesSpiel(spielstand()))).toBe(true);
    expect(wechselGehaltAktivFuer(stempleWechselGehalt(spielstand()))).toBe(false);
  });
});
