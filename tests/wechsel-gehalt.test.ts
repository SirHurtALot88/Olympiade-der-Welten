import { beforeEach, describe, expect, it, vi } from "vitest";

const an = vi.hoisted(() => ({ regel: true }));
const vorschau = vi.hoisted(() => ({ wert: {} as Record<string, number> }));
vi.mock("@/lib/resolve/wechsel-gehalt", () => ({ wechselGehaltAktivFuer: () => an.regel }));
vi.mock("@/lib/marktwert/marktwert-spielstand", () => ({ marktwertFuer: () => 20 }));
vi.mock("@/lib/schatten/auslands-moral", () => ({ gebuchteSpieltage: () => 10 }));
vi.mock("@/lib/market/transfermarkt-local-service", () => ({ previewLocalTransfermarktBuy: () => vorschau.wert }));

import { mindestGehaltImWechsel, mitWechselGehalt } from "@/lib/market/wechsel-gehalt";

const gs = { season: { id: "s1" }, players: [{ id: "p" }], seasonState: {} } as never;
const eintrag = { playerId: "p", teamId: "T", salary: 4 };

describe("Gehalt beim Wechsel zwischen Klubs", () => {
  beforeEach(() => {
    an.regel = true;
    vorschau.wert = { salary: 4, offeredSalary: 4 };
  });
  it("mindestens 15 % mehr, ohne die Regel oder mit ueberhoehtem Vertrag keine Huerde", () => {
    expect(mindestGehaltImWechsel(gs, eintrag)).toBe(4.6);
    expect(mindestGehaltImWechsel(gs, { ...eintrag, salary: 9 })).toBe(0);
    an.regel = false;
    expect(mindestGehaltImWechsel(gs, eintrag)).toBe(0);
  });
  it("der Kaeufer legt nur nach, wenn sein uebliches Gehalt nicht reicht", () => {
    const params = { teamId: "K" } as never;
    expect(mitWechselGehalt(params, 4.6)).toEqual({ teamId: "K", offeredSalary: 4.6 });
    vorschau.wert = { salary: 5, offeredSalary: 5 };
    expect(mitWechselGehalt(params, 4.6)).toBe(params);
    expect(mitWechselGehalt(params, 0)).toBe(params);
  });
  it("kuerzt eine Klausel das gebuchte Gehalt, wird entsprechend mehr geboten", () => {
    vorschau.wert = { salary: 4, offeredSalary: 4, gehaltMitKlausel: 3.6 };
    expect((mitWechselGehalt({} as never, 4.5) as { offeredSalary: number }).offeredSalary).toBe(5);
  });
});
