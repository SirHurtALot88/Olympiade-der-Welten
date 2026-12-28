import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/marktwert/marktwert-spielstand", () => ({ marktwertFuer: (_g: unknown, p: { mw: number } | undefined) => p?.mw ?? 0 }));
vi.mock("@/lib/market/transfermarkt-local-service", () => ({ executeLocalTransfermarktSell: vi.fn() }));
vi.mock("@/lib/finance/vorstand-budgetfreigabe", () => ({ kaufRahmen: () => ({ gedeckelt: true, gehaltFrei: -1 }) }));
vi.mock("@/lib/resolve/ki-angebote", () => ({ kiAngeboteAktivFuer: () => true }));

import { mitTauschAbgang, verkaeuferKapazitaetFuer, waehleTauschAbgang } from "@/lib/ai/ki-tausch";

// 8 Spieler im Team T: Marktwert 80..10, Gehalt = Marktwert / 10.
const spieler = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, mw: 80 - i * 10 }));
const rosters = spieler.map((s) => ({ id: `r${s.id}`, teamId: "T", playerId: s.id, salary: s.mw / 10 }));
const g = { players: spieler, rosters, seasonState: { angebote: [{ id: "a1" }, { id: "a2" }] } } as never;

describe("KI-Tausch", () => {
  it("gibt nie einen der besten sechs her und nimmt den billigsten, dessen Gehalt reicht", () => {
    // Ziel kostet 2,5 Gehalt, frei sind 0: noetig 2,5. Kandidaten ausserhalb der besten 6: p6 (Gehalt 2), p7 (Gehalt 1): keiner reicht.
    expect(waehleTauschAbgang(g, "T", 2.5, 0, new Set())).toBeNull();
    // Ziel 1,5, frei 0: p6 reicht (2), p7 nicht (1).
    expect(waehleTauschAbgang(g, "T", 1.5, 0, new Set())).toEqual({ playerId: "p6", salary: 2 });
    // Ziel 1, frei 0: p7 (Gehalt 1) ist der billigste.
    expect(waehleTauschAbgang(g, "T", 1, 0, new Set())).toEqual({ playerId: "p7", salary: 1 });
  });
  it("rechnet freien Rahmen mit und vergibt jeden Abgang nur einmal", () => {
    expect(waehleTauschAbgang(g, "T", 1.5, 0.6, new Set())).toEqual({ playerId: "p7", salary: 1 });
    expect(waehleTauschAbgang(g, "T", 1, 0, new Set(["p7"]))).toEqual({ playerId: "p6", salary: 2 });
    expect(waehleTauschAbgang(g, "T", 1, 0, new Set(["p6", "p7"]))).toBeNull();
  });
  it("zieht einen Abgang vor, den der Verkaeufer nehmen kann; sonst faellt er auf den billigsten zurueck", () => {
    // Ziel 1, frei 0: p6 (Gehalt 2) und p7 (Gehalt 1) decken; p7 ist billiger. Kann der Verkaeufer nur 1,5 aufnehmen, gewinnt trotzdem p7 (Gehalt 1).
    expect(waehleTauschAbgang(g, "T", 1, 0, new Set(), 1.5)).toEqual({ playerId: "p7", salary: 1 });
    // Ziel 1,5: nur p6 deckt (2). Kann der Verkaeufer nur 1,5 nehmen, bleibt p6 als Rueckfall (freier Markt).
    expect(waehleTauschAbgang(g, "T", 1.5, 0, new Set(), 1.5)).toEqual({ playerId: "p6", salary: 2 });
  });
  it("ueberspringt Abgaenge, fuer die es keinen Abnehmer gibt, und bietet ohne Abnehmer nichts", () => {
    expect(waehleTauschAbgang(g, "T", 1, 0, new Set(), null, null, (id) => id === "p6")).toEqual({ playerId: "p6", salary: 2 });
    expect(waehleTauschAbgang(g, "T", 1, 0, new Set(), null, null, () => false)).toBeNull();
  });
  it("rechnet die Kapazitaet des Verkaeufers aus Rahmen plus Gehalt des Ziels, nie unter 0", () => {
    expect(verkaeuferKapazitaetFuer(g, "V", 3)).toBe(2);
    expect(verkaeuferKapazitaetFuer(g, "V", 0.5)).toBe(0);
  });
  it("haengt den Abgang nur an den genannten Vorgang", () => {
    const neu = mitTauschAbgang(g, "a2", "p7");
    expect((neu.seasonState.angebote as Array<{ id: string; tauschAbgangPlayerId?: string }>)[1]!.tauschAbgangPlayerId).toBe("p7");
    expect((neu.seasonState.angebote as Array<{ id: string; tauschAbgangPlayerId?: string }>)[0]!.tauschAbgangPlayerId).toBeUndefined();
    expect(mitTauschAbgang(g, "a2", null)).toBe(g);
  });
});
