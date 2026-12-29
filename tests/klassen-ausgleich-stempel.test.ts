import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { klassenAusgleichFuer, klassenAusgleichSchalter, stempleKlassenAusgleich, stempleKlassenAusgleichNurRegel, verankereKlassenWennNeu } from "@/lib/resolve/klassen-ausgleich";

const ENV = ["OLY_KLASSEN_AUSGLEICH", "NEXT_PUBLIC_OLY_KLASSEN_AUSGLEICH"] as const;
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

describe("klassen-ausgleich: Stempel und Rueckweg", () => {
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
    expect(klassenAusgleichSchalter()).toBe("neu");
    process.env.OLY_KLASSEN_AUSGLEICH = "alt";
    expect(klassenAusgleichSchalter()).toBe("alt");
    process.env.OLY_KLASSEN_AUSGLEICH = "irgendwas";
    expect(klassenAusgleichSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKlassenAusgleich(spielstand());
    expect(gs.seasonState.klassenAusgleich).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKlassenAusgleich(gs)).toBe(gs);
  });

  it("laufender Spielstand: ab dem naechsten Spieltag, damit schon dieses Saisonende ausgleicht", () => {
    const gs = stempleKlassenAusgleich(spielstand(["md-1"]));
    expect(klassenAusgleichFuer(gs, "md-1")).toBe("alt");
    expect(klassenAusgleichFuer(gs, "md-2")).toBe("neu");
    expect(klassenAusgleichFuer(gs)).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKlassenAusgleich(spielstand());
    process.env.OLY_KLASSEN_AUSGLEICH = "alt";
    const mitRueckweg = stempleKlassenAusgleich({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(klassenAusgleichFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(klassenAusgleichFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt dort nicht", () => {
    const gs = stempleKlassenAusgleich({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(klassenAusgleichFuer(gs)).toBe("alt");
  });

  it("Lade-Migration: nur die Regel, die Spieler bleiben unberuehrt; den Anker holt erst der komplette Spieltag nach", () => {
    const players = [{ id: "p", className: "Warlord" }];
    const gs = { ...(spielstand() as object), players } as never as Parameters<typeof stempleKlassenAusgleich>[0];
    const geladen = stempleKlassenAusgleichNurRegel(gs);
    expect(klassenAusgleichFuer(geladen)).toBe("neu");
    expect((geladen as { players?: unknown }).players).toBe(players);
    expect(verankereKlassenWennNeu(geladen).seasonState.klassenBuch).toBeTruthy();
  });
});
