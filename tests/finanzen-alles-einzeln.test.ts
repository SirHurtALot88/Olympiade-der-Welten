import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { KONTOAUSZUG_ART_TEXT } from "@/lib/finance/kontoauszug-art-text";
import { buildKontoauszuege, kontoauszugReihenfolge, kontoauszugStation, type KontoauszugZeile } from "@/lib/finance/kontoauszug";
import { buildFinanzSeiteModell } from "@/lib/finance/finanzseite-modell";
import { buildGeldflussModell } from "@/lib/finance/geldfluss-modell";
import { laufendeGuvPosten } from "@/lib/finance/guv-laufend";
import { buildFinancesViewModel } from "@/lib/foundation/finances/finances-view-model";
import { spieltagNummer } from "@/lib/season/spieltag-kennung";

const zeile = (art: KontoauszugZeile["art"], phase: KontoauszugZeile["phase"], matchdayId: string | null, zeit: string | null): KontoauszugZeile => ({
  seasonId: "season-1", matchdayId, phase, art, quelle: "test", text: art, betrag: 1, zeit,
});

describe("Kontoauszug: Reihenfolge (Chris, 2.1.)", () => {
  it("Draft und Kaufphase unten, Spieltage nach Nummer, innerhalb des Spieltags nach Buchungszeit", () => {
    const z = [
      zeile("startkasse", "kaufphase", null, ""),
      zeile("klubgespraech_geld", "saison", "matchday-9", null),
      zeile("freundschaftsspiel", "kaufphase", null, null),
      zeile("ereignis", "saison", "matchday-2", null),
      zeile("kaderaufbau", "saison", "matchday-1", "2027-01-01T17:00:00Z"),
      zeile("einsatz_praemie", "saison", "matchday-10", "2027-01-02T10:00:00Z"),
      zeile("einsatz_praemie", "saison", "matchday-2", "2027-01-01T20:00:00Z"),
    ];
    const rang = kontoauszugReihenfolge(z, spieltagNummer);
    const neuesteZuerst = z.map((x, i) => ({ x, r: rang[i]! })).sort((a, b) => b.r - a.r).map(({ x }) => kontoauszugStation(x, spieltagNummer));
    expect(neuesteZuerst).toEqual([10, 9, 2, 2, 0, 0, 0]);
    // Die Startkasse ist die älteste Buchung, der Termin mit Uhrzeit liegt im Spieltag über dem Brief ohne Uhrzeit.
    expect(rang[0]).toBe(0);
    expect(rang[6]!).toBeGreaterThan(rang[3]!);
  });
});

/** Ein Spiel mit Sponsorenabend, Brief (Ausgabe), Klubgespräch (beide Richtungen) und Sponsorentermin; die Kasse ist mitgebucht. */
function spiel(): { gs: GameState; teamId: string } {
  const basis = createFreshSeasonOneGameState();
  const [a, b] = [basis.teams[0]!.teamId, basis.teams[1]!.teamId];
  const matchdayId = basis.season.matchdayIds[1]!;
  const eintrag = (id: string, katalogNr: string, betrag: number) => ({
    id, katalogNr, teamId: a, seasonId: basis.season.id, spieltag: 2, matchdayId, titel: id,
    antwort: { optionId: "x", von: "x", spieltag: 2, wirkung: [{ art: "kasse", betrag: -betrag, an: "x" }] },
  });
  const zahlung = (von: string, an: string, betrag: number) => ({ seasonId: basis.season.id, matchdayId, art: "gespraech", vonTeamId: von, anTeamId: an, betrag });
  const gs = {
    ...basis,
    teams: basis.teams.map((t) => ({ ...t, cash: t.budget + (t.teamId === a ? 1.6 - 1 + 2 - 0.5 + 1.5 : t.teamId === b ? 0.5 - 2 : 0) })),
    seasonState: {
      ...basis.seasonState,
      ereignisBuch: { version: 1, eintraege: [eintrag("abend", "MA-sponsorenabend", 1.6), eintrag("brief", "E-1", -1)] },
      klubZahlungen: [zahlung(b, a, 2), zahlung(a, b, 0.5)],
      sponsorEvents: [{ eventId: "t", saveId: "x", seasonId: basis.season.id, teamId: a, matchday: 2, eventType: "sponsor_termin", sponsorName: "BASK", cashDelta: 1.5, status: "resolved", createdAt: "2026-01-02T00:00:00.000Z", message: "Sponsorentermin" }],
    },
  } as unknown as GameState;
  return { gs, teamId: a };
}

describe("Finanzseite: alles einzeln, eine Zahl (Chris, 2.1.)", () => {
  it("jede Buchungsart hat einen Namen und die Summe der Zeilen ist die Kasse", () => {
    const { gs, teamId } = spiel();
    const a = buildKontoauszuege(gs).get(teamId)!;
    for (const z of a.zeilen) expect(KONTOAUSZUG_ART_TEXT[z.art], z.art).toBeTruthy();
    expect(a.zeilen.reduce((x, z) => x + z.betrag, 0)).toBeCloseTo(gs.teams.find((t) => t.teamId === teamId)!.cash, 2);
    expect(a.zeilen.find((z) => z.art === "sponsor_ereignis")?.matchdayId).toBe(gs.season.matchdayIds[1]);
  });

  it("kein Posten verrechnet Plus mit Minus, der Sponsorenabend steht für sich", () => {
    const { gs, teamId } = spiel();
    const posten = laufendeGuvPosten(gs, teamId);
    expect(Object.fromEntries(posten.map((p) => [p.key, p.amount]))).toEqual({ sponsorenabend: 1.6, ereignisse_aus: -1, klub_ein: 2, klub_aus: -0.5 });
  });

  it("GuV-Zahl = laufendes Geschäft im Geldfluss, ohne Rest unter „Sonstiges“ (Sponsorentermin nicht doppelt)", () => {
    const { gs, teamId } = spiel();
    const m = buildFinanzSeiteModell(gs, teamId, buildFinancesViewModel(gs, teamId));
    const g = buildGeldflussModell(m)!;
    expect(g.kasse!.laufend).toBeCloseTo(m.guvPrognose!, 1);
    expect(Math.abs(g.kasse!.sonstiges)).toBeLessThan(0.15);
  });
});
