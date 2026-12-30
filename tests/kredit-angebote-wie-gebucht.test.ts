/** Probelauf 30.12.: die Seite zeigte „leiht bis 13,2 C“, der Server lehnte ab. Jede angebotene Summe eines Klubs muss buchbar sein. */
import { describe, expect, it } from "vitest";

import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { kreditAngeboteWieBeimBuchen } from "@/lib/finance/kredit-angebote";
import { stempleKreditRegelBeimAnlegen } from "@/lib/finance/kredit-raten";
import { baueKreditVorschau } from "@/lib/finance/kredite-seite-modell";
import { originateLoan } from "@/lib/finance/loan-service";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";

const gs = stempleKreditRegelBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(createFreshSeasonOneGameState()));
const TEAM = "A-A";

describe("Kredit-Angebote: gezeigt = gebucht", () => {
  it("jedes Klub-Angebot vom Server lässt sich buchen", () => {
    const klubs = kreditAngeboteWieBeimBuchen(gs, TEAM, 8, 2).filter((a) => a.lenderTeamId && a.maxAmount >= 8);
    expect(klubs.length).toBeGreaterThan(0);
    for (const a of klubs) {
      const r = originateLoan(gs, { borrowerTeamId: TEAM, principal: 8, termSeasons: 2, lenderType: "team", lenderTeamId: a.lenderTeamId! }, { execute: true });
      expect(r.reason, a.lenderTeamId!).not.toBe("lender_insufficient_cash");
    }
  });

  it("die Seite nimmt die Liste vom Server, nicht ihre eigene", () => {
    const nurBank = kreditAngeboteWieBeimBuchen(gs, TEAM, 8, 2).filter((a) => a.lenderType === "bank");
    const v = baueKreditVorschau(gs, TEAM, { betrag: 8, laufzeit: 2, guvAktuell: null, angebote: nurBank });
    expect(v.angebote.map((a) => a.geberName)).toEqual(["Bank"]);
  });
});
