import path from "node:path";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";
import {
  KAMPF_ROLLEN,
  KAMPF_ROLLEN_REIHE,
  kampfFormatBanner,
  kampfKartenZeile,
  kampfProfilGilt,
  kampfRolleSortWert,
  kampfRolleVon,
  kampfSupportText,
  kampfWartetText,
} from "@/lib/foundation/battle-arena/arena-hud-kampf";

/**
 * HUD-Profil „Kampf“ (13.12., TDM-Benchmark P3): reine Anzeige. Der Zugriff auf die Rolle (P2) hat ein neutrales Zurueckfallen,
 * das Profil gilt nur fuer TDM mit aktivem Stempel, Support steht als Strich, solange nichts gezaehlt wird (P6).
 */
describe("HUD-Profil Kampf: Rolle, Gueltigkeit, Support", () => {
  it("fuenf Rollen, jede mit Symbol und Farbe, Reihenfolge vorn zuerst", () => {
    expect(KAMPF_ROLLEN_REIHE.map((r) => r.id)).toEqual(["nahkampf", "fernkampf", "magie", "heiler", "assassine"]);
    for (const r of Object.values(KAMPF_ROLLEN)) {
      expect(r.farbe).toMatch(/^#[0-9a-f]{6}$/i);
      expect(r.name.length).toBeGreaterThan(2);
    }
  });

  it("fehlende oder fremde Rolle gibt keine Rolle (neutrales Symbol), nie ein geratenes", () => {
    for (const roh of [null, undefined, "", "   ", "paladin", 7 as unknown as string]) {
      expect(kampfRolleVon(roh)).toBeNull();
      expect(kampfRolleSortWert(roh)).toBe(99);
    }
    expect(kampfRolleVon(" Heiler ")?.id).toBe("heiler");
    expect(kampfRolleSortWert("nahkampf")).toBeLessThan(kampfRolleSortWert("assassine"));
  });

  it("Profil nur fuer TDM und nur mit aktivem Stempel", () => {
    expect(kampfProfilGilt("tdm", true)).toBe(true);
    expect(kampfProfilGilt("tdm", false)).toBe(false);
    expect(kampfProfilGilt("climbing", true)).toBe(false);
  });

  it("Support: Strich ohne Zaehlung, sonst Komma mit einer Stelle; Kartenzeile", () => {
    expect(kampfSupportText(null)).toBe("–");
    expect(kampfSupportText(undefined)).toBe("–");
    expect(kampfSupportText(Number.NaN)).toBe("–");
    expect(kampfSupportText(12.34)).toBe("12,3");
    expect(kampfKartenZeile({ ko: 2, gefallen: 0 })).toBe("2 Aussch. · 0× gefallen");
  });
});

describe("Motor-Sonde hudKampf", () => {
  it("nur mit Stempel neu: dann je Figur Slot, Ausschaltungen, Support (null oder ab 0); mit alt nichts", async () => {
    const skripte = ladeMotorSkripte(path.resolve(process.cwd(), "public", "mockups"));
    const kontext = baueMotorKontext();
    skripte.rezepte.runInContext(kontext.fenster);
    skripte.engine.runInContext(kontext.fenster);
    for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
    const A = kontext.fenster.__arena as {
      hudKampf: () => { spieler: Array<{ n: string; seite: number; rolle: string | null; ko: number; gefallen: number; support: number | null }> } | null;
      arenaKern: (m: string | null) => unknown;
    };
    expect(typeof A.hudKampf).toBe("function");
    A.arenaKern("alt");
    expect(A.hudKampf()).toBeNull();
    A.arenaKern("neu");
    const stand = A.hudKampf();
    if (stand) {
      expect(stand.spieler.length).toBeGreaterThan(1);
      for (const sp of stand.spieler) {
        // Support: null, solange die Support-Regel aus ist; mit ihr eine Zahl ab 0 (Heilen/Abfangen, PR #2367); vor dem Gefecht immer 0.
        expect(sp.support === null || sp.support >= 0).toBe(true);
        expect(sp.ko).toBeGreaterThanOrEqual(0);
        expect(sp.gefallen).toBeGreaterThanOrEqual(0);
        expect(sp.rolle === null || kampfRolleVon(sp.rolle) !== null).toBe(true);
      }
    }
  });
});

describe("HUD-Profil Kampf, Format Respawn (P7): Banner und Wartezeit", () => {
  it("Banner nur in den letzten 30 Sekunden und in der Verlaengerung", () => {
    expect(kampfFormatBanner(null)).toBeNull();
    expect(kampfFormatBanner(undefined)).toBeNull();
    expect(kampfFormatBanner({ id: "respawn", restSek: 120, phase: "laeuft", tore: "offen" })).toBeNull();
    expect(kampfFormatBanner({ id: "respawn", restSek: 20, phase: "vorbei", tore: "offen" })).toBeNull();
    expect(kampfFormatBanner({ id: "respawn", restSek: 20, phase: "schluss", tore: "zu" })?.titel).toBe("Letzte 30 Sekunden");
    expect(kampfFormatBanner({ id: "respawn", restSek: 20, phase: "verlaengerung", tore: "zu" })?.titel).toBe("Verlängerung");
  });

  it("Wartezeit als Satz, nie negativ, aufgerundet", () => {
    expect(kampfWartetText(3)).toBe("Rückkehr in 3 s");
    expect(kampfWartetText(0.2)).toBe("Rückkehr in 1 s");
    expect(kampfWartetText(-1)).toBe("Rückkehr in 0 s");
  });
});
