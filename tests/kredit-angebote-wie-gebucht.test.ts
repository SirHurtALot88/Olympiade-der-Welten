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

  it("die Vorschau im Browser lehnt ein Server-Angebot nicht ab, nur weil sie die fremde Kasse nicht kennt", () => {
    const angebote = kreditAngeboteWieBeimBuchen(gs, TEAM, 8, 2);
    const klub = angebote.find((a) => a.lenderTeamId && a.maxAmount >= 8)!;
    // So sieht es der Browser: die Kasse des Gebers ist nur eine Stufe (hier: 0).
    const browser = { ...gs, teams: gs.teams.map((t) => (t.teamId === klub.lenderTeamId ? { ...t, cash: 0 } : t)) };
    const v = baueKreditVorschau(browser, TEAM, { betrag: 8, laufzeit: 2, geberId: klub.lenderTeamId, guvAktuell: null, angebote });
    expect(v.sperreGrund).not.toBe("ungueltig");
    expect(v.wirkung.length).toBeGreaterThan(0);
  });

  it("die Seite nimmt die Liste vom Server, nicht ihre eigene", () => {
    const nurBank = kreditAngeboteWieBeimBuchen(gs, TEAM, 8, 2).filter((a) => a.lenderType === "bank");
    const v = baueKreditVorschau(gs, TEAM, { betrag: 8, laufzeit: 2, guvAktuell: null, angebote: nurBank });
    expect(v.angebote.map((a) => a.geberName)).toEqual(["Bank"]);
  });
});
