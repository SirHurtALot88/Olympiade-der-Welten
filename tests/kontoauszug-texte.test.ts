import { describe, expect, it } from "vitest";

import type { TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import {
  apronText, baueSpielerNamen, gebaeudeName, ledgerText, lesbarerSchluessel, notfallKasseText, sponsorAuszahlungText,
  spielerNameAusId, transferQuelleText, transferZeilenText,
} from "@/lib/finance/kontoauszug-texte";

/** O39: der Kontoauszug zeigt Namen und deutsche Texte statt roher Schlüssel. Nur Anzeige. */
function eintrag(teil: Partial<TransferHistoryEntry>): TransferHistoryEntry {
  return {
    id: "t1", playerId: "player-0606-lilithara", seasonId: "season-1", seasonLabel: "S1", transferType: "buy",
    fromTeamId: null, toTeamId: "team-a", fee: 5, salary: 1, marketValue: 5, remainingContractLength: 3, happenedAt: "2026-01-01",
    source: "manual_transfermarkt_buy", ...teil,
  };
}
const teamName = (id: string | null | undefined) => ({ "team-a": "Alpha", "team-b": "Beta" } as Record<string, string>)[id ?? ""] ?? null;

describe("Kontoauszug-Texte (O39)", () => {
  it("Name aus der Spielerliste, dann aus dem Verlauf, dann lesbar aus der ID", () => {
    const namen = baueSpielerNamen({
      players: [{ id: "player-0606-lilithara", name: "Lilithara Vex" } as never],
      transferHistory: [eintrag({ playerId: "player-9", playerName: "Verkaufter Spieler" })],
    });
    expect(transferZeilenText(eintrag({}), namen, teamName)).toBe("Lilithara Vex · Kauf vom Transfermarkt");
    expect(transferZeilenText(eintrag({ playerId: "player-9" }), namen, teamName)).toContain("Verkaufter Spieler");
    expect(transferZeilenText(eintrag({ playerId: "player-0777-grom-der-alte" }), new Map(), teamName)).toContain("Grom Der Alte");
    expect(spielerNameAusId("")).toBe("Unbekannter Spieler");
  });

  it("Transferart übersetzt, alle vorkommenden source-Werte, kein Unterstrich", () => {
    const quellen = [
      "manual_transfermarkt_buy", "manual_transfermarkt_sell", "ai_roster_fill", "ai_organic_squad_buy", "ai_organic_squad_sell",
      "ai_preseason_market_buy", "ai_preseason_market_sell", "ai_injury_depth_topup", "preseason_roster_repair_buy",
      "nula_mascot_rule_buy", "ai_contract_expiry", "contract_dissolution_accepted", "manual_player_release", "irgendwas_neues_buy",
    ];
    for (const q of quellen) expect(transferQuelleText({ source: q, transferType: "buy" })).not.toMatch(/_/);
    expect(transferQuelleText({ source: "ai_roster_fill", transferType: "buy" })).toBe("Kaderaufbau");
    expect(transferQuelleText({ source: "nula_mascot_rule_buy", transferType: "buy" })).toBe("Nula-Sonderregel");
    expect(transferQuelleText({ source: "ai_contract_expiry", transferType: "contract_exit" })).toBe("Vertragsende");
    expect(transferQuelleText({ source: null, transferType: "sell" })).toBe("Verkauf");
    expect(transferQuelleText({ source: "irgendwas_neues_buy", transferType: "buy" })).toBe("Irgendwas neues buy");
  });

  it("Gegenpartei nur, wenn ein Team beteiligt ist", () => {
    expect(transferZeilenText(eintrag({ fromTeamId: "team-b", playerName: "X" }), new Map(), teamName)).toBe("X · Kauf vom Transfermarkt · von Beta");
    expect(
      transferZeilenText(eintrag({ transferType: "sell", fromTeamId: "team-a", toTeamId: "team-b", playerName: "X", source: "manual_transfermarkt_sell" }), new Map(), teamName),
    ).toBe("X · Verkauf am Transfermarkt · an Beta");
  });

  it("übrige Zeilenarten ohne rohe Schlüssel", () => {
    expect(gebaeudeName("recovery_center")).toBe("Recovery Center");
    expect(gebaeudeName("unbekannt_haus")).toBe("Unbekannt haus");
    expect(apronText("levy")).toBe("Apron-Abgabe");
    expect(notfallKasseText("preseason_roster_repair_cash_floor")).toBe("Notfall-Kasse (Kader-Auffüllung)");
    expect(sponsorAuszahlungText("season_end", "offer-1:v3:rank")).toBe("Sponsor Saisonende: Tabellenplatz");
    expect(sponsorAuszahlungText("season_end", "salary_deduct")).toBe("Gehaltsabzug (Saisonende)");
    expect(ledgerText("transferHistory")).toBe("Transferverlauf");
    expect(lesbarerSchluessel(null)).toBe("Transfer");
  });
});
