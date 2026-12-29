import { describe, expect, it } from "vitest";

import { alterPreisJeLaufzeit, erwarteteStaerken, laesstNach } from "@/lib/contracts/alter-laufzeit";
import { bewerteLaufzeit, laufzeitFenster, laufzeitForderungsFaktor } from "@/lib/contracts/laufzeit-forderung";
import { laufzeitBand } from "@/lib/contracts/laufzeit-plan";
import { buildContractNegotiationPreview, buildPlayerContractPreference } from "@/lib/market/contract-negotiation-preview";
import { alterLaufzeitAktivFuer, stempleAlterLaufzeit, stempleAlterLaufzeitNeuesSpiel } from "@/lib/resolve/alter-laufzeit";
import { makePlayer, makeTeam, makeTeamIdentity } from "./_fixtures/game-entity-fixtures";

const preis = (alter: number, luecke = 0) => alterPreisJeLaufzeit(erwarteteStaerken(alter, 70, luecke));

describe("Alter und Laufzeit im Preis", () => {
  it("eine Saison kostet den heutigen Wert, nach dem Hoehepunkt wird jede weitere billiger", () => {
    const alt = preis(33);
    expect(alt[0]).toBe(1);
    expect(alt[1]!).toBeLessThan(1);
    expect(alt[3]!).toBeLessThan(alt[1]!);
    expect(laesstNach(erwarteteStaerken(33, 70, 0))).toBe(true);
  });

  it("mit Luft nach oben umgekehrt, in der Hochphase fast unveraendert", () => {
    expect(preis(20, 15)[3]!).toBeGreaterThan(1.05);
    expect(preis(27)[3]!).toBeCloseTo(1, 1);
    expect(laesstNach(erwarteteStaerken(24, 70, 0))).toBe(false);
  });

  it("wer nachlaesst, bekommt von der KI keinen langen Vertrag", () => {
    expect(laufzeitBand({ alter: 30, rang: 1 }).max).toBeGreaterThan(2);
    expect(laufzeitBand({ alter: 30, rang: 1, laesstNach: true }).max).toBe(2);
    expect(laufzeitBand({ alter: 34, rang: 1 }).max).toBe(1);
  });

  it("gilt nur in neu angelegten Spielen", () => {
    const stand = () => ({ season: { id: "season-2" }, seasonState: { seasonId: "season-2" } }) as never;
    expect(alterLaufzeitAktivFuer(stempleAlterLaufzeitNeuesSpiel(stand()))).toBe(true);
    expect(alterLaufzeitAktivFuer(stempleAlterLaufzeit(stand()))).toBe(false);
  });

  it("der Alters-Faktor rechnet in der Forderungs-Funktion mit", () => {
    const fenster = { ...laufzeitFenster({ idealLength: 2, preferredMinLength: 1, preferredMaxLength: 5 }, 0.5), alterPreis: [1, 0.9, 0.85, 0.8, 0.75] };
    expect(laufzeitForderungsFaktor(fenster, 4)).toBeCloseTo(0.8);
    expect(bewerteLaufzeit(fenster, 1).alterFaktor).toBe(1);
  });
});

describe("Star gibt beim Preis nach", () => {
  const player = makePlayer({ id: "s", name: "Star", salaryDemand: 10, marketValue: 40 });
  const pref = buildPlayerContractPreference(player, null)!;
  const vorschau = (laufzeit: number, angebot: number | null, star: boolean) =>
    buildContractNegotiationPreview({
      saveId: "al",
      seasonId: "season-2",
      team: makeTeam({ teamId: "A-A", cash: 300, rosterLimit: 14 }),
      teamIdentity: makeTeamIdentity({ teamId: "A-A" }),
      teamStrategyProfile: null,
      player,
      rosterPlayers: [],
      contractLength: laufzeit,
      contractShape: pref.shapePreference,
      offeredSalary: angebot,
      laufzeitFenster: { ...laufzeitFenster({ idealLength: 4, preferredMinLength: 1, preferredMaxLength: 5 }, 0.5), ...(star ? { star: true } : {}) },
      seasonLabelBase: "Season 2",
    });

  it("unter der Forderung nur 1 bis 2 Saisons, sonst Gegenangebot in voller Hoehe", () => {
    const forderung = vorschau(4, null, true).expectedSalary!;
    const angebot = Math.round(forderung * 0.97 * 100) / 100;
    const ohne = vorschau(4, angebot, false);
    const mit = vorschau(4, angebot, true);
    expect(ohne.warnings).not.toContain("star_nachlass_nur_kurz");
    expect(mit.verdict).toBe("counter_money");
    expect(mit.counterSalary).toBeGreaterThanOrEqual(forderung - 0.02);
    expect(vorschau(4, forderung, true).verdict).toBe("accept");
    expect(vorschau(2, angebot, true).warnings).not.toContain("star_nachlass_nur_kurz");
  });
});
