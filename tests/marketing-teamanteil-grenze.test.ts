import { describe, expect, it } from "vitest";

import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { MARKETING_KONFIG, berechneTeamAnteil } from "@/lib/marketing/marketing-modell";
import { stempleMarketingBeimAnlegen, stempleMarketingNachLaden, teamAnteilMaxFuer } from "@/lib/marketing/marketing-regel";
import { marketingStempelFuerSaisonwechsel } from "@/lib/marketing/marketing-team";

/** Team-Anteil hoechstens 70 % (Chris, 28.11.), Spieler-Standard 60 % (Basis 40). Neues Spiel sofort, laufender Spielstand ab dem naechsten Saisonwechsel. */
const KADIS = { traits: ["Loyal", "Diligent", "Caring"], moralOhne: 78, restlaufzeit: 3, klausel: 0, istGesicht: true } as const;
const ERFOLG = { erfolgPunkte: 6, erfolgGrund: "Farb-Meister" };

describe("Team-Anteil: Grenze 70, Standard 40 (Spieler 60)", () => {
  it("Standard-Anteil fuer den Spieler bleibt 60 % (Basis Team 40)", () => {
    expect(MARKETING_KONFIG.teamAnteilBasis).toBe(40);
  });
  it("mit Stempel 70: Kadis werden bei 70 geklemmt, ohne Stempelfeld bei 65", () => {
    const neu = berechneTeamAnteil(KADIS, { ...ERFOLG, teamAnteilMax: 70 });
    expect(neu.roh).toBeGreaterThan(70);
    expect(neu.prozent).toBe(70);
    expect(neu.grenze).toBe(70);
    const alt = berechneTeamAnteil(KADIS, ERFOLG);
    expect(alt.prozent).toBe(65);
    expect(alt.grenze).toBe(65);
  });
  it("Stempel: neues Spiel 70, laufender Spielstand 65 bis zum Saisonwechsel, danach 70", () => {
    const gs = stempleMarketingBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(createFreshSeasonOneGameState()));
    expect(gs.seasonState.marketingRegel?.teamAnteilMax).toBe(70);
    expect(teamAnteilMaxFuer(gs)).toBe(70);
    const laufend = stempleMarketingNachLaden({ ...gs, seasonState: { ...gs.seasonState, marketingRegel: null } });
    expect(teamAnteilMaxFuer(laufend)).toBe(65);
    const neu = marketingStempelFuerSaisonwechsel(laufend, laufend.seasonState.seasonId, "season-2");
    expect(neu.teamAnteilMax).toBe(70);
  });
});
