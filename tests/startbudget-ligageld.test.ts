import { describe, expect, it } from "vitest";

import { LIGA_40_TABELLE } from "@/lib/season/liga-format";
import { STARTBUDGET_LIGAGELD_VERHAELTNIS, startbudgetLigageldAnwenden, startbudgetLigageldFaktoren } from "@/lib/resolve/startbudget-ligageld";
import { einnahmenVon } from "@/lib/schatten/schatten-kern";
import { STARTBUDGET_LIGAGELD_AUSLAND_LIGA2 } from "@/lib/resolve/startbudget-ligageld";

const teams = LIGA_40_TABELLE.map((z) => ({ teamId: z.teamId, budget: z.budget }));
const liga = Object.fromEntries(LIGA_40_TABELLE.map((z) => [z.teamId, z.liga])) as Record<string, "liga1" | "liga2">;
const schnitt = (rows: Array<{ teamId: string; budget?: number | null }>, tier: "liga1" | "liga2") => {
  const r = rows.filter((t) => liga[t.teamId] === tier);
  return r.reduce((a, t) => a + (t.budget ?? 0), 0) / r.length;
};

describe("Startbudget je Liga (Gehaltskonzept Schritt 7)", () => {
  it("Liga 1 etwa 320, Liga 2 etwa 170, Summe gleich", () => {
    const { teams: neu, faktoren } = startbudgetLigageldAnwenden(teams, liga);
    expect(faktoren).not.toBeNull();
    expect(schnitt(neu, "liga1")).toBeGreaterThan(315);
    expect(schnitt(neu, "liga1")).toBeLessThan(326);
    expect(schnitt(neu, "liga2")).toBeGreaterThan(165);
    expect(schnitt(neu, "liga2")).toBeLessThan(176);
    const summeAlt = teams.reduce((a, t) => a + t.budget, 0);
    const summeNeu = neu.reduce((a, t) => a + (t.budget ?? 0), 0);
    expect(Math.abs(summeNeu - summeAlt)).toBeLessThan(40);
    expect(schnitt(neu, "liga2") / schnitt(neu, "liga1")).toBeCloseTo(STARTBUDGET_LIGAGELD_VERHAELTNIS, 1);
  });

  it("die Reihenfolge innerhalb einer Liga bleibt, kein harter Deckel", () => {
    const { teams: neu } = startbudgetLigageldAnwenden(teams, liga);
    for (const tier of ["liga1", "liga2"] as const) {
      const alt = teams.filter((t) => liga[t.teamId] === tier).sort((a, b) => b.budget - a.budget || a.teamId.localeCompare(b.teamId));
      const nach = new Map(neu.map((t) => [t.teamId, t.budget ?? 0] as const));
      for (let i = 1; i < alt.length; i += 1) expect(nach.get(alt[i - 1]!.teamId)!).toBeGreaterThanOrEqual(nach.get(alt[i]!.teamId)!);
    }
  });

  it("ohne Liga-Zuordnung oder mit einer leeren Liga bleibt alles wie es ist", () => {
    expect(startbudgetLigageldFaktoren(teams, null)).toBeNull();
    expect(startbudgetLigageldFaktoren(teams, Object.fromEntries(teams.map((t) => [t.teamId, "liga1" as const])))).toBeNull();
    const { teams: gleich, faktoren } = startbudgetLigageldAnwenden(teams, null);
    expect(faktoren).toBeNull();
    expect(gleich.map((t) => t.budget)).toEqual(teams.map((t) => t.budget));
  });

  it("Auslandsklub Liga 2 startet mit dem Ligageld-Verhaeltnis, Liga 1 und die alte Rechnung bleiben", () => {
    const stamm = { id: "x", kontinent: "AUR", ligaStufe: 2, ruf: 50 } as never;
    const stamm1 = { id: "y", kontinent: "AUR", ligaStufe: 1, ruf: 50 } as never;
    expect(einnahmenVon(stamm, 1, STARTBUDGET_LIGAGELD_AUSLAND_LIGA2) / einnahmenVon(stamm1, 1)).toBeCloseTo(STARTBUDGET_LIGAGELD_VERHAELTNIS, 5);
    expect(einnahmenVon(stamm, 1) / einnahmenVon(stamm1, 1)).toBeCloseTo(0.85, 5);
  });
});
