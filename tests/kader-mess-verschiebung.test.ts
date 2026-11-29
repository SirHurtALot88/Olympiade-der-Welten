/**
 * MESS-SCHALTER KADERGROESSE (28.11., lib/foundation/kader-mess-verschiebung.ts): ohne `OLY_MESS_KADER_PLUS` bleibt alles wie heute.
 * Der Schalter ist nur fuer Messlaeufe (docs/design/form-last-kadergroesse-28-11.md Teil B, docs/design/kadergroesse-messung2-29-11.md);
 * der Server setzt ihn nicht.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { ROSTER_MAX, ROSTER_MIN } from "@/lib/ai/organic-squad/types";
import { LIGA_DRAFT_MAX_PICKS_JE_TEAM, LIGA_DRAFT_MAX_RUNDEN, LIGA_DRAFT_MIN_KADER } from "@/lib/draft/liga-draft-modell";
import { kaderpflichtZuschlag, VORSTAND_PFLICHT_KADER } from "@/lib/finance/vorstand-budgetfreigabe";
import {
  KADER_MESS_STARTKASSE_PLUS,
  KADER_MESS_VERSCHIEBUNG,
  kaderMessFuelltBisOpt,
  kaderMessStartkassePlusFuer,
  verschiebeIdentitaetsOpt,
} from "@/lib/foundation/kader-mess-verschiebung";
import { DEFAULT_ROSTER_MAX, FIXED_ROSTER_MIN } from "@/lib/foundation/roster-limits";
import { loadDefaultTeamIdentities } from "@/lib/foundation/team-identity-settings";
import { startbudgetStaffelFuerNeuesSpiel } from "@/lib/resolve/startbudget-staffel";

const TEAMS = [
  { teamId: "A", budget: 300 },
  { teamId: "B", budget: 200 },
  { teamId: "C", budget: 250 },
];

describe("Mess-Schalter Kadergroesse", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("ohne Variable: heutige Grenzen 8 / 14, Draft 14 Picks und 16 Runden", () => {
    expect(process.env.OLY_MESS_KADER_PLUS ?? "").toBe("");
    expect(KADER_MESS_VERSCHIEBUNG).toBe(0);
    expect([FIXED_ROSTER_MIN, DEFAULT_ROSTER_MAX, ROSTER_MIN, ROSTER_MAX, VORSTAND_PFLICHT_KADER]).toEqual([8, 14, 8, 14, 8]);
    expect([LIGA_DRAFT_MIN_KADER, LIGA_DRAFT_MAX_PICKS_JE_TEAM, LIGA_DRAFT_MAX_RUNDEN]).toEqual([8, 14, 16]);
  });

  it("ohne Variable: Team-Opt der Matrix unveraendert, gleiche Referenz", () => {
    const zeilen = [{ playerOpt: 11, playerMin: 8 }];
    expect(verschiebeIdentitaetsOpt(zeilen)).toBe(zeilen);
    const opts = loadDefaultTeamIdentities().map((i) => i.playerOpt);
    expect(Math.min(...opts)).toBeGreaterThanOrEqual(8);
    expect(Math.max(...opts)).toBeLessThanOrEqual(14);
  });

  it("ohne Variable: kein Startkassen-Zuschlag, kein Auffuellen bis Opt, Staffel-Stempel ohne Messfeld", () => {
    expect(KADER_MESS_STARTKASSE_PLUS).toBe(0);
    expect(kaderMessFuelltBisOpt()).toBe(false);
    const stempel = startbudgetStaffelFuerNeuesSpiel(TEAMS);
    expect(stempel).not.toHaveProperty("messStartkasse");
    expect(stempel.aufschlag).toEqual({ A: 20 + 2 * 2, C: 20 + 2 * 1, B: 20 });
  });

  it("Zuschlag je Stufe (Chris 29.11.): +2 -> 40 C, +4 -> 80 C, sonst 0", () => {
    expect([0, 2, 4, 3, -2].map(kaderMessStartkassePlusFuer)).toEqual([0, 40, 80, 0, 0]);
  });

  it("Startkassen-Zuschlag laeuft ueber die Staffel: jeder bekommt denselben Betrag obendrauf, Reihenfolge bleibt", () => {
    const ohne = startbudgetStaffelFuerNeuesSpiel(TEAMS, 0);
    const mit = startbudgetStaffelFuerNeuesSpiel(TEAMS, 40);
    expect(mit.messStartkasse).toBe(40);
    for (const t of TEAMS) expect(mit.aufschlag[t.teamId]).toBe((ohne.aufschlag[t.teamId] ?? 0) + 40);
    vi.stubEnv("OLY_STARTBUDGET_STAFFEL", "alt");
    const alt = startbudgetStaffelFuerNeuesSpiel(TEAMS, 80);
    expect(alt).toEqual({ regel: "alt", aufschlag: { A: 80, B: 80, C: 80 }, messStartkasse: 80 });
  });

  it("mit OLY_MESS_KADER_PLUS=2 / 4: Grenzen verschoben, Zuschlag 40 / 80 C, bis Opt an; OLY_MESS_KADER_AUFFUELLEN=0 schaltet das Auffuellen ab", async () => {
    for (const [plus, kasse] of [["2", 40], ["4", 80]] as const) {
      vi.resetModules();
      vi.stubEnv("OLY_MESS_KADER_PLUS", plus);
      const m = await import("@/lib/foundation/kader-mess-verschiebung");
      const grenzen = await import("@/lib/foundation/roster-limits");
      expect(m.KADER_MESS_VERSCHIEBUNG).toBe(Number(plus));
      expect(m.KADER_MESS_STARTKASSE_PLUS).toBe(kasse);
      expect(m.kaderMessFuelltBisOpt()).toBe(true);
      expect([grenzen.FIXED_ROSTER_MIN, grenzen.DEFAULT_ROSTER_MAX]).toEqual([8 + Number(plus), 14 + Number(plus)]);
      const staffel = await import("@/lib/resolve/startbudget-staffel");
      expect(staffel.startbudgetStaffelFuerNeuesSpiel(TEAMS).messStartkasse).toBe(kasse);
      vi.stubEnv("OLY_MESS_KADER_AUFFUELLEN", "0");
      expect(m.kaderMessFuelltBisOpt()).toBe(false);
      vi.unstubAllEnvs();
    }
  });

  it("Auffuellen bis Opt (bisOpt): Plaetze bis Opt nur aus der Kasse UEBER der Notruecklage, ohne bisOpt nur der Pflichtkader", () => {
    const basis = { kaderIst: 10, kaderMin: 10, kaderOpt: 13, platzAbloese: 25, platzGehalt: 8, cash: 100, notruecklage: 40 };
    expect(kaderpflichtZuschlag({ ...basis, bisOpt: false })).toEqual({ abloese: 0, gehalt: 0 });
    expect(kaderpflichtZuschlag({ ...basis, bisOpt: true })).toEqual({ abloese: 60, gehalt: 24 });
    // Die Ruecklage nach Finanzwert bleibt geschuetzt: unter der Notruecklage gibt es nichts frei.
    expect(kaderpflichtZuschlag({ ...basis, cash: 35, bisOpt: true })).toEqual({ abloese: 0, gehalt: 24 });
    // Am Opt endet die Freigabe.
    expect(kaderpflichtZuschlag({ ...basis, kaderIst: 13, bisOpt: true })).toEqual({ abloese: 0, gehalt: 0 });
  });
});
