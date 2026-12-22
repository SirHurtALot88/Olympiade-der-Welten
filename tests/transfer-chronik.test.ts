import { describe, expect, it } from "vitest";

import type { GameState, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { baueTransferChronik, chronikArt, chronikFenster, chronikFensterSortierwert, herkunftVon, saisonNr } from "@/lib/foundation/transfer-chronik";

function eintrag(p: Partial<TransferHistoryEntry> & Pick<TransferHistoryEntry, "id" | "seasonId" | "transferType">): TransferHistoryEntry {
  return {
    playerId: `p-${p.id}`,
    playerName: `Spieler ${p.id}`,
    matchdayId: "matchday-4",
    phase: "manual_transfer_window",
    source: "manual_transfermarkt_buy",
    seasonLabel: p.seasonId,
    fromTeamId: null,
    toTeamId: null,
    fee: 0,
    salary: 10,
    marketValue: 10,
    remainingContractLength: 2,
    happenedAt: `2026-01-0${p.id}T00:00:00Z`,
    ...p,
  } as TransferHistoryEntry;
}

function spielstand(): GameState {
  return {
    season: { id: "season-3", name: "Season 3", year: 3, currentMatchday: 5, matchdayIds: Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`) },
    teams: [
      { teamId: "t1", name: "Eins", cash: 100, budget: 120 },
      { teamId: "t2", name: "Zwei", cash: 80, budget: 80 },
    ],
    players: [],
    transferHistory: [
      eintrag({ id: "1", seasonId: "season-1", transferType: "buy", toTeamId: "t1", fee: 20, matchdayId: "matchday-1" }),
      eintrag({ id: "2", seasonId: "season-2", transferType: "buy", toTeamId: "t1", fromTeamId: "t2", fee: 12 }),
      eintrag({ id: "3", seasonId: "season-2", transferType: "sell", fromTeamId: "t1", toTeamId: "t2", fee: 15, netCashImpact: 14 }),
      eintrag({ id: "4", seasonId: "season-3", transferType: "buy", toTeamId: "t1", fee: 0 }),
    ],
    seasonState: {
      sponsorPayoutLogs: [
        { teamId: "t1", seasonId: "season-2", phase: "season_end", componentId: "x", cashDelta: 30, createdAt: "2026-02-01T00:00:00Z" },
        { teamId: "t1", seasonId: "season-3", phase: "season_end", componentId: "x", cashDelta: 5, createdAt: "2026-03-01T00:00:00Z" },
      ],
    },
  } as unknown as GameState;
}

describe("Transferchronik: Saisons und Kasse", () => {
  it("eine Kachel je Saison plus Summe; die letzte Kasse ist team.cash, frühere werden rückwärts gerechnet", () => {
    const c = baueTransferChronik(spielstand(), "t1", true);
    expect(c.map((s) => s.seasonId)).toEqual(["season-1", "season-2", "season-3", null]);
    expect(c[2]!.laufend).toBe(true);
    expect(c[2]!.kasseEnde).toBe(100);
    expect(c[2]!.kasseStart).toBe(95); // 100 minus Ergebnis der Saison 3 (+5 Sponsor)
    expect(c[1]!.kasseEnde).toBe(95);
    expect(c[1]!.kasseStart).toBe(95 - (30 - 12 + 14));
    expect(c[0]!.kasseEnde).toBe(c[1]!.kasseStart); // Saison 1 hat nach dem Kaderaufbau kein Ergebnis
  });

  it("Ergebnis und Gruppen kommen aus dem Kontoauszug; Saison 1 trägt den Kaderaufbau", () => {
    const c = baueTransferChronik(spielstand(), "t1", true);
    const s1 = c[0]!.guv;
    expect(s1.kaderaufbau).toBe(20);
    expect(s1.aus.find((z) => z.id === "kaderaufbau")).toBeUndefined();
    expect(s1.ergebnis).toBe(0);
    expect(c[0]!.kasseStart).toBe(c[0]!.kasseEnde); // Kaderaufbau steht schon in der Kasse zum Saisonstart
    const s2 = c[1]!.guv;
    expect(s2.aus.find((z) => z.id === "abloeseKauf")?.wert).toBe(12);
    expect(s2.ein.find((z) => z.id === "abloeseVerkauf")?.wert).toBe(14);
    expect(s2.ein.find((z) => z.id === "sponsoren")?.wert).toBe(30);
    expect(s2.ergebnis).toBe(32);
  });

  it("Käufe des Startkaders vor Saison 1 heißen Draft, spätere Käufe bleiben Kauf", () => {
    const c = baueTransferChronik(spielstand(), "t1", true);
    expect(chronikArt(c[0]!.zeilen[0]!)).toBe("Draft");
    expect(chronikFenster(c[0]!.zeilen[0]!, 10)).toBe("Vor Saison");
    expect(chronikArt(c[1]!.zeilen.find((z) => z.art === "zugang")!)).toBe("Kauf");
  });

  it("die Summe aller Saisons ist die Summe der Saisons", () => {
    const c = baueTransferChronik(spielstand(), "t1", true);
    const summe = c[3]!;
    expect(summe.guv.ergebnis).toBe(Math.round((c[0]!.guv.ergebnis + c[1]!.guv.ergebnis + c[2]!.guv.ergebnis) * 100) / 100);
    expect(summe.zeilen.length).toBe(c[0]!.zeilen.length + c[1]!.zeilen.length + c[2]!.zeilen.length);
    expect(summe.kasseEnde).toBe(100);
    expect(summe.kasseStart).toBe(c[0]!.kasseStart);
  });

  it("fremde Teams zeigen weder Kasse noch Betriebsergebnis, nur die öffentlichen Ablösen", () => {
    const c = baueTransferChronik(spielstand(), "t2", false);
    for (const s of c) {
      expect(s.kasseEnde).toBeNull();
      expect(s.kasseStart).toBeNull();
      expect(s.guv.ein.concat(s.guv.aus).every((z) => z.id === "abloeseKauf" || z.id === "abloeseVerkauf")).toBe(true);
      expect(s.guv.poolKasse).toEqual([]);
    }
    expect(c[1]!.transferSaldo).toBe(-3); // Erlös 12 aus dem Verkauf an t1, Ablöse 15 für den Zugang von t1
  });
});

describe("Transferchronik: Saldo ohne Draft und Startkader (Chris 20.12.)", () => {
  it("Käufe und Verkäufe der Startphase von Saison 1 (vor Spieltag 1) zählen nicht in Saldo und Anzahl", () => {
    const gs = {
      season: { id: "season-2", name: "Season 2", year: 2, currentMatchday: 3, matchdayIds: Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`) },
      teams: [
        { teamId: "t1", name: "Eins", cash: 100, budget: 120 },
        { teamId: "t2", name: "Zwei", cash: 80, budget: 80 },
      ],
      players: [],
      transferHistory: [
        // Kaderauffüllen nach dem Draft, vom Freien Markt, vor Spieltag 1
        eintrag({ id: "1", seasonId: "season-1", transferType: "buy", toTeamId: "t1", fee: 30, matchdayId: "matchday-1", source: "ai_roster_fill" }),
        // Startphase-Verkauf an t2 vor Spieltag 1
        eintrag({ id: "2", seasonId: "season-1", transferType: "sell", fromTeamId: "t1", toTeamId: "t2", fee: 9, netCashImpact: 9, matchdayId: "matchday-1" }),
        // echter Kauf in Saison 2
        eintrag({ id: "3", seasonId: "season-2", transferType: "buy", toTeamId: "t1", fromTeamId: "t2", fee: 12 }),
      ],
      seasonState: {},
    } as unknown as GameState;
    const c = baueTransferChronik(gs, "t1", true);
    expect(c[0]!.zeilen.every((z) => z.kaderaufbau === true)).toBe(true);
    expect(c[0]!.transferSaldo).toBe(0);
    expect(c[1]!.transferSaldo).toBe(-12);
    const summe = c[c.length - 1]!;
    expect(summe.transferSaldo).toBe(-12);
    expect(summe.zeilen.filter((z) => !z.kaderaufbau).length).toBe(1);
  });
});

describe("Transferchronik: Art, Fenster, Herkunft", () => {
  const z = (p: object) => ({ art: "zugang", weg: "Transfermarkt", vonAn: { teamId: "t2", text: "Zwei" }, abloese: 5, spieltag: 4, phaseText: "manual_transfer_window", saisonId: "season-1", ...p }) as never;
  it("Art in Worten", () => {
    expect(chronikArt(z({}))).toBe("Kauf");
    expect(chronikArt(z({ weg: "Draft", abloese: 0, vonAn: { teamId: null, text: "Freier Markt" } }))).toBe("Draft");
    expect(chronikArt(z({ abloese: 0, vonAn: { teamId: null, text: "Freier Markt" } }))).toBe("Ablösefrei");
    expect(chronikArt(z({ art: "abgang" }))).toBe("Verkauf");
    expect(chronikArt(z({ art: "vertragsende" }))).toBe("Vertragsende");
  });
  it("Fenster Vor, Mitte, Nach oder Spieltag", () => {
    expect(chronikFenster(z({ spieltag: 1 }), 10)).toBe("Vor Saison");
    expect(chronikFenster(z({ spieltag: 11 }), 10)).toBe("Mitte · ST 10");
    expect(chronikFenster(z({ spieltag: 6 }), 10)).toBe("ST 6");
    expect(chronikFenster(z({ art: "vertragsende", spieltag: 20 }), 10)).toBe("Nach Saison");
    expect(chronikFensterSortierwert(z({ spieltag: 6 }))).toBeLessThan(chronikFensterSortierwert(z({ art: "vertragsende" })));
    expect(chronikFensterSortierwert(z({ saisonId: "season-2", spieltag: 1 }))).toBeGreaterThan(chronikFensterSortierwert(z({ art: "vertragsende" })));
  });
  it("Herkunft: Team der Olympiade oder ohne Verein", () => {
    const ids = new Set(["t1"]);
    expect(herkunftVon({ vonAn: { teamId: "t1", text: "" } }, ids)).toBe("oly");
    expect(herkunftVon({ vonAn: { teamId: null, text: "Freier Markt" } }, ids)).toBe("ohne");
  });
  it("Saisonnummer aus der Kennung", () => {
    expect(saisonNr("season-12")).toBe(12);
    expect(saisonNr(null)).toBe(0);
  });
});
