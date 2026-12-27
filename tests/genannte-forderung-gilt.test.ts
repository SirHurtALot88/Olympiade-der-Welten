/**
 * „Gegenforderung genau angenommen (2,44) ergibt Absage, erst 2,60 klappt“ (27.12.): bei wenig Wechselwille liegt die Zahl, die er nennt,
 * an der Stolz-Kappe und wurde durch das Runden auf Cent als „am Geld liegt es nicht“ abgewiesen. Eine genannte Forderung muss gelten.
 */
import { describe, expect, it } from "vitest";

import { buildContractNegotiationDraft, buildContractNegotiationPreview, istVerdiktAblehnung } from "@/lib/market/contract-negotiation-preview";
import { makePlayer, makeTeam, makeTeamIdentity } from "./_fixtures/game-entity-fixtures";

const TEAM = makeTeam({ teamId: "A-A", cash: 300 });
const IDENTITY = makeTeamIdentity({ teamId: "A-A", ambition: 2, popularity: 2 });

function vorschau(id: string, offeredSalary: number | null, extra: Record<string, unknown> = {}) {
  return buildContractNegotiationPreview({
    saveId: "forderung-check",
    seasonId: "season-1",
    team: TEAM,
    teamIdentity: IDENTITY,
    teamStrategyProfile: null,
    player: makePlayer({ id, name: `Spieler ${id}`, traitsPositive: ["ambitious"], traitsNegative: [], displaySalary: 2.35, displayMarketValue: 12 }),
    rosterPlayers: [],
    contractLength: 2,
    contractShape: "balanced",
    offeredSalary,
    scoutingLevel: 0,
    priorBadExperience: true,
    seasonLabelBase: "Season 1",
    ...extra,
  });
}

/** Viele Spieler: die Tagesform streut je Kennung, so kommen alle Rundungslagen vor. */
const SPIELER = Array.from({ length: 60 }, (_, i) => `p${i}`);

describe("eine genannte Forderung gilt", () => {
  it("die Testspieler liegen wirklich in der Lage aus dem Fehler (Geld-Schwelle über der Stolz-Kappe)", () => {
    expect(SPIELER.some((id) => (vorschau(id, null).moneyThresholdSalary as number) > (vorschau(id, null).prideCapSalary as number))).toBe(true);
  });

  it("wer genau die genannte Zahl bietet, bekommt nie eine Absage, auch ohne Gedächtnis", () => {
    let gegen = 0;
    for (const id of SPIELER) {
      const D = vorschau(id, null).expectedSalary as number;
      for (const anteil of [0.92, 0.96, 1, 1.02]) {
        const erste = vorschau(id, Math.round(D * anteil * 100) / 100);
        if (erste.verdict !== "counter_money") continue;
        gegen += 1;
        expect(istVerdiktAblehnung(vorschau(id, erste.counterSalary as number).verdict)).toBe(false);
      }
    }
    expect(gegen).toBeGreaterThan(20);
  });

  it("nach dem Einschlagen bleibt das Paket eine Zusage, auch über den gespeicherten Entwurf", () => {
    for (const id of SPIELER) {
      const D = vorschau(id, null).expectedSalary as number;
      const erste = vorschau(id, Math.round(D * 0.96 * 100) / 100);
      if (erste.verdict !== "counter_money") continue;
      const basis = { saveId: "s", seasonId: "season-1", teamId: "A-A", playerId: id, playerName: id };
      const gegen = buildContractNegotiationDraft({ ...basis, preview: { ...erste, status: "countered" } });
      const eingeschlagen = buildContractNegotiationDraft({ ...basis, preview: { ...erste, status: "accepted_pending_confirm" }, priorGenannteZusage: gegen.genannteZusage });
      expect(eingeschlagen.genannteZusage).toEqual({ gehalt: erste.counterSalary, contractLength: 2, contractShape: "balanced" });
      const zahl = eingeschlagen.genannteZusage!.gehalt;
      expect(vorschau(id, zahl, { genannteForderungGehalt: zahl }).verdict).toBe("accept");
      expect(vorschau(id, zahl + 0.15, { genannteForderungGehalt: zahl }).verdict).toBe("accept");
    }
  });

  it("„beim Gehalt einig“: seine Wunsch-Laufzeit und -Form gehören zum Paket", () => {
    const basis = vorschau("p1", 3);
    const draft = buildContractNegotiationDraft({
      saveId: "s", seasonId: "season-1", teamId: "A-A", playerId: "p1", playerName: "p1",
      preview: { ...basis, status: "countered", verdict: "counter_conditions", offeredSalary: 3, counterConditions: { contractLength: 3, contractShape: "front_loaded" } },
    });
    expect(draft.genannteZusage).toEqual({ gehalt: 3, contractLength: 3, contractShape: "front_loaded" });
  });

  it("eine Absage löscht die Zahl wieder", () => {
    const draft = buildContractNegotiationDraft({
      saveId: "s", seasonId: "season-1", teamId: "A-A", playerId: "p1", playerName: "p1",
      preview: { ...vorschau("p1", 0.5), status: "rejected_bad_experience" },
      priorGenannteZusage: { gehalt: 3, contractLength: 2, contractShape: "balanced" },
    });
    expect(draft.genannteZusage).toBeNull();
  });

  it("ein Rückzieher und eine zu kurze Laufzeit gehen vor", () => {
    expect(vorschau("p1", 3, { genannteForderungGehalt: 2, affrontRetreat: true }).verdict).toBe("reject_affront");
    const zuKurz = vorschau("p1", 3, { genannteForderungGehalt: 2, contractLength: 1, laufzeitFenster: { mindest: 4, wunsch: 4, hoechst: 5, festigkeit: 1 } });
    expect(zuKurz.verdict).toBe("reject_not_about_money");
  });
});
