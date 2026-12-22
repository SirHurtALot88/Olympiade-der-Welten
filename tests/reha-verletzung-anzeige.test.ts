/**
 * REHA_VERLETZUNG: die Anzeige am Gebaeude zeigt die Wirkung nur, wo sie auch gebucht wird (gezeigt = gebucht), und mit derselben Zahl wie der Wurf.
 */
import { describe, expect, it } from "vitest";
import { effektMitReha, rehaZusatzFuer } from "@/lib/facilities/reha-wirkung-anzeige";
import { getRecoveryInjuryReductionPct } from "@/lib/facilities/facility-effects";
import { stufenDaten } from "@/app/foundation/facilities-v2/gebaeude-modell";
import { getFacilityLevelDefinition } from "@/lib/facilities/facility-catalog";

const NEU = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
const mitRegel = { season: { id: "season-1", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-1", rehaVerletzung: NEU, verletzungsFolgen: NEU } } as never;
const ohneRegel = { season: { id: "season-1", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-1" } } as never;
const nurReha = { season: { id: "season-1", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-1", rehaVerletzung: NEU } } as never;

describe("Reha-Wirkung am Gebaeude", () => {
  it("mit Regel: Stufe 1 bis 5 zeigt −6 bis −30 %, Stufe 3 genau −18 %", () => {
    expect([1, 2, 3, 4, 5].map((s) => rehaZusatzFuer(mitRegel, "recovery_center", s))).toEqual([
      "−6 % Verletzungsdauer und -chance",
      "−12 % Verletzungsdauer und -chance",
      "−18 % Verletzungsdauer und -chance",
      "−24 % Verletzungsdauer und -chance",
      "−30 % Verletzungsdauer und -chance",
    ]);
  });

  it("ohne Regel, ohne Einsatzverletzungen, bei Stufe 0 und bei anderen Gebaeuden steht nichts da", () => {
    expect(rehaZusatzFuer(ohneRegel, "recovery_center", 5)).toBe("");
    expect(rehaZusatzFuer(nurReha, "recovery_center", 5)).toBe("");
    expect(rehaZusatzFuer(mitRegel, "recovery_center", 0)).toBe("");
    expect(rehaZusatzFuer(mitRegel, "training_center", 5)).toBe("");
    expect(rehaZusatzFuer(null, "recovery_center", 5)).toBe("");
  });

  it("der Katalogtext bleibt, die Wirkung kommt dahinter", () => {
    const text = getFacilityLevelDefinition("recovery_center", 3)?.effectDescription ?? "";
    expect(effektMitReha(mitRegel, "recovery_center", 3, text)).toBe(`${text} · −18 % Verletzungsdauer und -chance`);
    expect(effektMitReha(ohneRegel, "recovery_center", 3, text)).toBe(text);
  });

  it("die Stufenleiter folgt `rehaAktiv` der Zeile", () => {
    expect(stufenDaten("recovery_center", 5, undefined, true).wirkung).toContain("−30 % Verletzungsdauer und -chance");
    expect(stufenDaten("recovery_center", 5, undefined, false).wirkung).not.toContain("Verletzungsdauer");
    expect(stufenDaten("recovery_center", 5).wirkung).not.toContain("Verletzungsdauer");
    expect(stufenDaten("training_center", 5, undefined, true).wirkung).not.toContain("Verletzungsdauer");
  });

  it("die angezeigte Stufenzahl ist die, die der Wurf rechnet (Stufe mal Zustand)", () => {
    const facilities = (level: number, conditionPct: number) => ({ facilities: { recovery_center: { level, enabled: true, conditionPct } } });
    expect(getRecoveryInjuryReductionPct(facilities(3, 100) as never)).toBe(18);
    expect(getRecoveryInjuryReductionPct(facilities(5, 100) as never)).toBe(30);
    expect(getRecoveryInjuryReductionPct(facilities(5, 40) as never)).toBeLessThan(30);
    expect(getRecoveryInjuryReductionPct({ facilities: {} } as never)).toBe(0);
  });
});
