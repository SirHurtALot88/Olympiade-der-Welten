import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SPONSOR_LOS_CHANCEN, STERNE_LISTE, losSterne } from "@/lib/sponsors/sponsor-sterne-modell";
import type { SponsorSterne } from "@/lib/sponsors/sponsor-topf-typen";
import { sponsorLosFuer, sponsorLosSaat, sponsorLosSchalter, stempleSponsorLos } from "@/lib/resolve/sponsor-los";

const ENV = ["OLY_SPONSOR_LOS", "NEXT_PUBLIC_OLY_SPONSOR_LOS"] as const;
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

describe("sponsor-los: Stempel und Rueckweg", () => {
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
    expect(sponsorLosSchalter()).toBe("neu");
    process.env.OLY_SPONSOR_LOS = "alt";
    expect(sponsorLosSchalter()).toBe("alt");
    process.env.OLY_SPONSOR_LOS = "irgendwas";
    expect(sponsorLosSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleSponsorLos(spielstand());
    expect(gs.seasonState.sponsorLos).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleSponsorLos(gs)).toBe(gs);
  });

  it("laufender Spielstand bleibt die ganze Saison alt, die naechste Saison wechselt", () => {
    const gs = stempleSponsorLos(spielstand(["md-1"]));
    expect(sponsorLosFuer(gs, "md-1")).toBe("alt");
    expect(sponsorLosFuer(gs, "md-2")).toBe("alt");
    const neueSaison = { ...gs, season: { ...gs.season, id: "season-2" }, seasonState: { ...gs.seasonState, seasonId: "season-2" } } as never;
    expect(sponsorLosFuer(stempleSponsorLos(neueSaison), "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleSponsorLos(spielstand());
    process.env.OLY_SPONSOR_LOS = "alt";
    const mitRueckweg = stempleSponsorLos({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(sponsorLosFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(sponsorLosFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Spiel-Schluessel: beim ersten Stempeln gesetzt, bleibt danach und ueber den Saisonwechsel", () => {
    const gs = stempleSponsorLos(spielstand(), "save-a");
    expect(sponsorLosSaat(gs)).toBe("save-a");
    expect(stempleSponsorLos(gs, "save-b")).toBe(gs);
    const neueSaison = { ...gs, season: { ...gs.season, id: "season-2" }, seasonState: { ...gs.seasonState, seasonId: "season-2" } } as never;
    expect(sponsorLosSaat(stempleSponsorLos(neueSaison))).toBe("save-a");
  });
});

describe("sponsor-los: Ziehung", () => {
  it("Tabelle: jede Zeile ergibt 100, kein Wert ist 0, 5 Sterne von 1 % bis 35 % steigend", () => {
    for (const stufe of STERNE_LISTE) {
      const zeile = SPONSOR_LOS_CHANCEN[stufe];
      expect(zeile.reduce((a, b) => a + b, 0)).toBe(100);
      expect(Math.min(...zeile)).toBeGreaterThan(0);
      if (stufe > 1) expect(zeile[4]).toBeGreaterThan(SPONSOR_LOS_CHANCEN[(stufe - 1) as SponsorSterne][4]);
    }
    expect(SPONSOR_LOS_CHANCEN[1][4]).toBe(1);
    expect(SPONSOR_LOS_CHANCEN[5][4]).toBe(35);
  });

  it("fest je Spiel, Saison und Team; anderes Spiel zieht anders", () => {
    expect(losSterne("save-a", "season-1", "T1", 3)).toEqual(losSterne("save-a", "season-1", "T1", 3));
    const reihe = (saat: string, saison: string) => Array.from({ length: 40 }, (_, i) => losSterne(saat, saison, `T${i}`, 3).join("")).join(" ");
    expect(reihe("save-a", "season-1")).not.toBe(reihe("save-b", "season-1"));
    expect(reihe("save-a", "season-1")).not.toBe(reihe("save-a", "season-2"));
  });

  it("Haeufigkeiten folgen der Tabelle und die drei Zuege sind unabhaengig", () => {
    const n = 10000;
    for (const stufe of STERNE_LISTE) {
      const zaehler = [0, 0, 0, 0, 0];
      let alleGleichFuenf = 0;
      for (let i = 0; i < n; i += 1) {
        const z = losSterne(`save-${i}`, "season-1", "T1", stufe);
        for (const s of z) zaehler[s - 1]! += 1;
        if (z[0] === 5) alleGleichFuenf += 1;
      }
      zaehler.forEach((c, k) => expect(Math.abs((100 * c) / (3 * n) - SPONSOR_LOS_CHANCEN[stufe][k]!)).toBeLessThan(1));
      // unabhaengig: dreimal 5 Sterne hat die Wahrscheinlichkeit p^3
      const p = SPONSOR_LOS_CHANCEN[stufe][4]! / 100;
      expect(Math.abs(alleGleichFuenf / n - p ** 3)).toBeLessThan(0.008);
    }
  });
});
