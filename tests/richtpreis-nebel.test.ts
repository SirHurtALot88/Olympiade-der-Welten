/**
 * RICHTPREIS IM MARKTWERT-NEBEL (22.12.): der Wunsch des Verkaeufers zeigt bei einem fremden, nicht ausgescouteten Spieler eine Spanne.
 */
import { describe, expect, it, vi } from "vitest";

const anzeige = vi.hoisted(() => ({ wert: null as null | { von: number; bis: number; exakt: boolean } }));
vi.mock("@/lib/marktwert/marktwert-sicht", () => ({ marktwertAnzeigeFuerTeam: () => anzeige.wert }));
vi.mock("@/lib/marktwert/marktwert-spielstand", () => ({ marktwertFuer: () => 20 }));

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

  it("Absage bleibt Absage", () => {
    const nein = { ok: false as const, grund: "nicht_zu_haben" };
    expect(verschleiereWunsch(stand, "T1", "p1", nein)).toBe(nein);
  });
});
