import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { reputationRegelFuer, reputationRegelSchalter, stempleReputationRegel } from "@/lib/resolve/reputation-regel";

const ENV = ["OLY_REPUTATION", "NEXT_PUBLIC_OLY_REPUTATION"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

describe("reputation-regel: Stempel und Rueckweg", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("Schalter: leer = neu, alt/aus = alt", () => {
    expect(reputationRegelSchalter()).toBe("neu");
    process.env.OLY_REPUTATION = "alt";
    expect(reputationRegelSchalter()).toBe("alt");
    process.env.OLY_REPUTATION = "irgendwas";
    expect(reputationRegelSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleReputationRegel(spielstand());
    expect(gs.seasonState.reputationRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleReputationRegel(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleReputationRegel(spielstand(["md-1"]));
    expect(reputationRegelFuer(gs, "md-1")).toBe("alt");
    expect(reputationRegelFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleReputationRegel(spielstand());
    process.env.OLY_REPUTATION = "alt";
    const mitRueckweg = stempleReputationRegel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(reputationRegelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(reputationRegelFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird wie jeder andere gestempelt (Regel nicht nur Battle)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect((stempleReputationRegel(gs) as { seasonState: { reputationRegel?: unknown } }).seasonState.reputationRegel).toBeTruthy();
  });
});

describe("reputation-regel: Anzeige nur mit Oberschalter UND Stempel", () => {
  const SCHALTER = ["OLY_REPUTATION", "OLY_VERHANDLUNG", "NEXT_PUBLIC_OLY_VERHANDLUNG"] as const;
  const alt: Record<string, string | undefined> = {};
  beforeEach(() => {
    for (const n of SCHALTER) {
      alt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of SCHALTER) {
      if (alt[n] === undefined) delete process.env[n];
      else process.env[n] = alt[n];
    }
  });

  it("Standard: Oberschalter alt, also nichts zu sehen", async () => {
    const { reputationAnzeigeAktiv } = await import("@/lib/resolve/reputation-regel");
    const { stempleVerhandlungRegel } = await import("@/lib/resolve/verhandlung-regel");
    const gs = stempleReputationRegel(stempleVerhandlungRegel(spielstand()));
    expect(reputationAnzeigeAktiv(gs)).toBe(false);
  });

  it("Oberschalter neu und Stempel neu: sichtbar; Notbremse und Rueckweg schalten ab", async () => {
    const { reputationAnzeigeAktiv } = await import("@/lib/resolve/reputation-regel");
    const { stempleVerhandlungRegel } = await import("@/lib/resolve/verhandlung-regel");
    process.env.OLY_VERHANDLUNG = "neu";
    const gs = stempleReputationRegel(stempleVerhandlungRegel(spielstand()));
    expect(reputationAnzeigeAktiv(gs)).toBe(true);
    process.env.OLY_VERHANDLUNG = "alt-sofort";
    expect(reputationAnzeigeAktiv(gs)).toBe(false);
    process.env.OLY_VERHANDLUNG = "neu";
    process.env.OLY_REPUTATION = "alt";
    const mitRueckweg = stempleReputationRegel(stempleVerhandlungRegel(spielstand()));
    expect(reputationAnzeigeAktiv(mitRueckweg)).toBe(false);
  });
});
