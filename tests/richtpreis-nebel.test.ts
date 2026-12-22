/**
 * RICHTPREIS IM MARKTWERT-NEBEL (22.12.): der Wunsch des Verkaeufers zeigt bei einem fremden, nicht ausgescouteten Spieler eine Spanne.
 */
import { abloeseImNebel } from "@/lib/market/abloese-modell";
import { describe, expect, it, vi } from "vitest";

const anzeige = vi.hoisted(() => ({ wert: null as null | { von: number; bis: number; exakt: boolean } }));
vi.mock("@/lib/marktwert/marktwert-sicht", () => ({ marktwertAnzeigeFuerTeam: () => anzeige.wert }));
vi.mock("@/lib/marktwert/marktwert-spielstand", () => ({ marktwertFuer: () => 20 }));
const scouting = vi.hoisted(() => ({ stufe: 0, prozent: 0 }));
vi.mock("@/lib/scouting/scout-auftraege", () => ({ scoutFundWissensStufe: () => scouting.stufe }));
vi.mock("@/lib/scouting/scouting-reveal-state", () => ({ getEffectiveRevealConfidence: () => scouting.prozent }));

import { verschleiereWunsch } from "@/lib/market/richtpreis-nebel";

const stand = { players: [{ id: "p1" }] } as never;
const wunsch = { ok: true as const, richtpreis: 30, wunsch: { betrag: 30, sofort: 30, raten: 0 }, lage: "normal" as never, satz: 0.1, geduld: 3, sperreRest: 0 };

describe("verschleiereWunsch", () => {
  it("fremd und nicht gescoutet: Spanne statt Zahl, Regler auf der Mitte, der wahre Preis geht nicht mit", () => {
    anzeige.wert = { von: 14, bis: 30, exakt: false };
    const r = verschleiereWunsch(stand, "T1", "p1", wunsch);
    expect(r).toMatchObject({ ok: true, richtpreisSpanne: { von: 21, bis: 45 }, richtpreis: 33 });
    expect(r.ok && r.wunsch.betrag).toBe(33);
    expect(JSON.stringify(r)).not.toContain("30,");
    expect(r.ok && r.richtpreis).not.toBe(30);
  });

  it("bekannt oder ohne Nebel: unveraendert", () => {
    anzeige.wert = { von: 20, bis: 20, exakt: true };
    expect(verschleiereWunsch(stand, "T1", "p1", wunsch)).toBe(wunsch);
    anzeige.wert = null;
    expect(verschleiereWunsch(stand, "T1", "p1", wunsch)).toBe(wunsch);
  });

  it("voll gescoutet (100 % oder hoechste Stufe): genaue Zahl statt Spanne", () => {
    anzeige.wert = { von: 19, bis: 21, exakt: false };
    scouting.prozent = 100;
    expect(verschleiereWunsch(stand, "T1", "p1", wunsch)).toBe(wunsch);
    scouting.prozent = 0;
    scouting.stufe = 5;
    expect(verschleiereWunsch(stand, "T1", "p1", wunsch)).toBe(wunsch);
    scouting.stufe = 4;
    expect(verschleiereWunsch(stand, "T1", "p1", wunsch)).toMatchObject({ richtpreisSpanne: { von: 28.5, bis: 31.5 } });
    scouting.stufe = 0;
  });

  it("Absage bleibt Absage", () => {
    const nein = { ok: false as const, grund: "nicht_zu_haben" };
    expect(verschleiereWunsch(stand, "T1", "p1", nein)).toBe(nein);
  });
});

describe("Richtpreis in der Akte (abloeseImNebel)", () => {
  const anzeige = { richtpreis: 12, marktwert: 16, abloesefrei: false, hover: "Richtpreis 12,0 C = Marktwert 16,0 C × …" } as never;

  it("zeigt bei verschleiertem Marktwert eine Spanne und keine genaue Zahl im Hover", () => {
    const nebel = abloeseImNebel(anzeige, { von: 9.8, bis: 20.6, exakt: false })!;
    expect(nebel.spanne).toEqual({ von: 7.4, bis: 15.5 });
    expect(nebel.richtpreis).not.toBe(12);
    expect(nebel.marktwert).not.toBe(16);
    expect(nebel.hover).not.toMatch(/\d/);
  });

  it("laesst den genauen Wert stehen, wenn der Marktwert bekannt ist", () => {
    expect(abloeseImNebel(anzeige, { von: 16, bis: 16, exakt: true })).toBe(anzeige);
    expect(abloeseImNebel(anzeige, null)).toBe(anzeige);
  });
});
