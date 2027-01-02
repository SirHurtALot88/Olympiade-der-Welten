/**
 * Sponsorziele auf einen Blick (24.12.): Zielsatz mit Zahl, Stufen mit echten Betraegen. Gezeigt = gebucht: die Leiter rechnet mit derselben
 * Funktion wie die Zeile „Sponsorziel“ am Saisonende.
 */
import { describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import { stempleEigeneSponsorenNeuesSpiel } from "@/lib/resolve/eigene-sponsoren";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorOhneRangNeuesSpiel } from "@/lib/resolve/sponsor-ohne-rang";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { chooseSponsorOfferForAiTeams, ensureSeasonSponsorOffers, getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-service";
import { baueSterneUebersicht } from "@/lib/sponsors/sponsor-sterne-uebersicht";
import { messeSterneZiel } from "@/lib/sponsors/sponsor-sterne-ziele";
import { sterneZielStand, topfSaisonendeZeilen } from "@/lib/sponsors/sponsor-topf-buchung";
import { sichereSponsorTopf, stempleVorlaeufig } from "@/lib/sponsors/sponsor-topf-stichtag";
import type { SponsorZielTyp } from "@/lib/sponsors/sponsor-topf-typen";
import { naechsteStufeSatz, zielAuszahlung, zielLeiter } from "@/lib/sponsors/sponsor-ziel-leiter";

vi.setConfig({ testTimeout: 240_000 });

const ZIEL_TYPEN: SponsorZielTyp[] = ["farbplatz", "aushaengeschild", "entwicklung", "saisonergebnis", "termine", "werbegeld"];

function spiel(): GameState {
  const gs = structuredClone(createSingleplayerGameState());
  gs.scenarioMeta = { ...(gs.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  gs.seasonState.leagueByTeamId = Object.fromEntries(gs.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
  let g = stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(gs)));
  g = stempleSponsorOhneRangNeuesSpiel(stempleEigeneSponsorenNeuesSpiel(stempleLigageldNeuesSpiel(g)));
  return stempleVorlaeufig(ensureSeasonSponsorOffers(g));
}

const alleKi = (gs: GameState) => stempleVorlaeufig(chooseSponsorOfferForAiTeams(gs, Object.fromEntries(gs.teams.map((t) => [t.teamId, { controlMode: "ai" }])) as never));

describe("Sponsorziel-Leiter", () => {
  it("Farb-Platz: jede Stufe mit echtem Betrag, dann nichts", () => {
    const l = zielLeiter("farbplatz", 13, { ziel: 4, null: 9 })!;
    expect(l.stufen.map((s) => [s.text, s.betrag])).toEqual([
      ["Platz 4 oder besser", 13],
      ["Platz 5", 10.4],
      ["Platz 6", 7.8],
      ["Platz 7", 5.2],
      ["Platz 8", 2.6],
    ]);
    expect(l.nichts.text).toBe("ab Platz 9");
    expect(l.gekuerzt).toBe(false);
  });

  it("Entwicklung zeigt bei 16 Spielern jede Stufe, weite Plaetze werden gekuerzt", () => {
    const e = zielLeiter("entwicklung", 13, { ziel: 14, null: 7 })!;
    expect(e.stufen.map((s) => s.wert)).toEqual([14, 13, 12, 11, 10, 9, 8]);
    expect(e.stufen[0]!.betrag).toBe(13);
    expect(e.nichts.text).toBe("bis 7 Spieler");
    const a = zielLeiter("aushaengeschild", 10, { ziel: 8, null: 20 })!;
    expect(a.gekuerzt).toBe(true);
    expect(a.stufen.map((s) => s.wert)).toEqual([8, 12, 16]);
    expect(a.stufen.map((s) => s.betrag)).toEqual([10, 6.7, 3.3]);
    const s = zielLeiter("saisonergebnis", 10, { ziel: 30, null: -5 })!;
    expect(s.stufen.map((x) => x.wert)).toEqual([30, 12.5]);
    expect(s.stufen.map((x) => x.betrag)).toEqual([10, 5]);
    expect(zielLeiter("farbplatz", 0, { ziel: 4, null: 9 })).toBeNull();
  });

  it("nennt, was bis zur naechsten Stufe fehlt", () => {
    expect(naechsteStufeSatz("farbplatz", { ziel: 4, null: 9 }, 11)).toBe("Noch 3 Plätze bis zur ersten Stufe.");
    expect(naechsteStufeSatz("farbplatz", { ziel: 4, null: 9 }, 6)).toBe("Noch 2 Plätze bis zum vollen Bonus.");
    expect(naechsteStufeSatz("farbplatz", { ziel: 4, null: 9 }, 3)).toBeNull();
    expect(naechsteStufeSatz("entwicklung", { ziel: 14, null: 7 }, 0)).toBe("Noch 8 Spieler bis zur ersten Stufe.");
  });

  it("Angebote: Zielsatz mit Zahl, keine Platzhalter; die Zahl der Karte gilt nach der Unterschrift weiter", () => {
    const g = spiel();
    const team = g.teams[0]!.teamId;
    const u = baueSterneUebersicht(g, team)!;
    for (const a of u.angebote) {
      if (!a.ziel) continue;
      expect(a.ziel.aufgabe).not.toMatch(/undefined|NaN|null/);
      expect(a.ziel.standSatz).not.toMatch(/undefined|NaN|null/);
      expect(a.ziel.leiter!.stufen[0]!.betrag).toBe(a.ziel.zielMax);
    }
    const nach = sichereSponsorTopf(alleKi(g), "2026-12-24T00:00:00.000Z");
    const c = getTeamSponsorContract(nach, team)!;
    const karte = u.angebote.find((a) => a.parentId === c.sponsorParentBrandId)!;
    const z = sterneZielStand(nach, c);
    if (karte.ziel && z && karte.ziel.typ !== "saisonergebnis") expect([z.ziel, z.nullWert]).toEqual([karte.ziel.ziel, karte.ziel.nullWert]);
  });

  it("gezeigt = gebucht: die Leiter am heutigen Stand ist die Zeile am Saisonende", () => {
    const g = sichereSponsorTopf(alleKi(spiel()), "2026-12-24T00:00:00.000Z");
    let geprueft = 0;
    for (const t of g.teams) {
      const c = getTeamSponsorContract(g, t.teamId)!;
      const z = sterneZielStand(g, c);
      if (!z) continue;
      const zeile = topfSaisonendeZeilen(g, c).find((x) => x.key === "special")!;
      expect(zielAuszahlung(z.zielMax, { ziel: z.ziel, null: z.nullWert }, z.stand)).toBe(zeile.cashDelta);
      expect(z.bonusHeute).toBe(zeile.cashDelta);
      geprueft += 1;
    }
    expect(geprueft).toBeGreaterThan(10);
  });

  it("vor dem Draft: Regel statt erfundener Zahl", () => {
    const g = spiel();
    const team = g.teams[0]!.teamId;
    const leer: GameState = { ...g, rosters: g.rosters.filter((r) => r.teamId !== team) };
    for (const typ of ZIEL_TYPEN) {
      const z = messeSterneZiel(leer, team, { zielTyp: typ, zielMax: 13, hausfarbe: "pow", termine: 2 })!;
      expect(z.aufgabe).not.toMatch(/undefined|NaN|null|Platz 7\d|Platz 8\d/);
      expect(z.kaderOffen).toBe(typ !== "farbplatz" && typ !== "termine");
    }
    const e = messeSterneZiel(leer, team, { zielTyp: "entwicklung", zielMax: 13, hausfarbe: "pow", termine: 2 })!;
    expect(e.aufgabe).toContain("85 % deines Kaders");
    expect(e.aufgabe).toContain("bei 16 Spielern: 14");
    expect(e.leiter!.stufen[0]!.wert).toBe(14);
    expect(messeSterneZiel(leer, team, { zielTyp: "aushaengeschild", zielMax: 13, hausfarbe: "pow", termine: 2 })!.leiter).toBeNull();
  });

  it("„erfüllt“ nur, wenn es nicht mehr verloren gehen kann: Saison zu Ende oder Zählziel, das nur steigt", () => {
    const g = spiel();
    const team = g.teams[0]!.teamId;
    const latte = { start: 0, ziel: 20, null: 40 };
    const platz = (gs: GameState) => messeSterneZiel(gs, team, { zielTyp: "farbplatz", zielMax: 10, hausfarbe: "pow", termine: 2 }, { ...latte, ziel: 99, null: 100 })!;
    expect(platz(g).erfuellung).toBe(1);
    expect(platz(g).sicher).toBe(false);
    const id = g.seasonState.seasonId ?? g.season.id;
    const zuEnde: GameState = { ...g, seasonState: { ...g.seasonState, matchdayResults: Array.from({ length: 40 }, (_, i) => ({ id: `mr-${i}`, seasonId: id, matchdayId: `md-${i}`, status: "complete" })) as never } };
    expect(platz(zuEnde).sicher).toBe(true);
    const termine = messeSterneZiel(g, team, { zielTyp: "termine", zielMax: 10, hausfarbe: "pow", termine: 2 }, { start: 0, ziel: 0, null: -1 })!;
    expect(termine.sicher).toBe(termine.erfuellung >= 1);
  });
});
