import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import TvGelderAnsicht from "@/app/foundation/sponsors-v2/TvGelderAnsicht";

import type { GameState } from "@/lib/data/olyDataTypes";
import { summeSpieltagBuchungen, stempleFinanzenJeSpieltagBeimAnlegen, tvGeldBuchungsStand } from "@/lib/finance/finanzen-je-spieltag";
import { buildFinanzSeiteModell } from "@/lib/finance/finanzseite-modell";
import { buildFinancesViewModel } from "@/lib/foundation/finances/finances-view-model";
import { bucheSpieltagFinanzen } from "@/lib/finance/finanzen-je-spieltag-buchung";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { stempleTvGeldSpieltagNeuesSpiel } from "@/lib/resolve/tv-geld-spieltag";
import { chooseSponsorOfferForAiTeams, ensureSeasonSponsorOffers, getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-service";
import { applySponsorSettlement, getSeasonSponsorCashByTeam } from "@/lib/sponsor/sponsor-settlement-service";
import { LIGAGELD } from "@/lib/sponsors/ligageld-modell";
import { ligageldLaufendJahr } from "@/lib/sponsors/ligageld-spielstand";
import { sichereSponsorTopf, stempleVorlaeufig } from "@/lib/sponsors/sponsor-topf-stichtag";
import { tvKorrekturStand } from "@/lib/sponsors/tv-geld";
import { baueTvGelderSeite } from "@/lib/sponsors/tv-gelder-seite";

vi.setConfig({ testTimeout: 240_000, hookTimeout: 240_000 });

function neuesSpiel(mitRegel: boolean): GameState {
  const gs = structuredClone(createSingleplayerGameState());
  gs.scenarioMeta = { ...(gs.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  gs.seasonState.leagueByTeamId = Object.fromEntries(gs.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
  let s = stempleLigageldNeuesSpiel(stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(gs))));
  if (mitRegel) s = stempleTvGeldSpieltagNeuesSpiel(s);
  s = chooseSponsorOfferForAiTeams(ensureSeasonSponsorOffers(stempleVorlaeufig(s)));
  // Ein Klub ohne Sponsorvertrag (nach dem Einfrieren des Topfs entfernt): sein TV-Geld muss trotzdem am Ende stimmen.
  const gefroren = sichereSponsorTopf(s);
  const contracts = { ...(gefroren.seasonState.sponsorContractsByTeamId ?? {}) };
  delete contracts[gefroren.teams[0]!.teamId];
  return { ...gefroren, seasonState: { ...gefroren.seasonState, sponsorContractsByTeamId: contracts } };
}

/** Tabelle nach Spieltag `tag`: die Reihenfolge dreht sich mit der Saison, damit frueh und spaet verschiedene Klubs vorne liegen. */
function mitTabelle(gs: GameState, tag: number): GameState {
  const n = gs.season.matchdayIds.length;
  const standings = Object.fromEntries(
    gs.teams.map((t, i) => [t.teamId, { points: (i % 16) * (n - tag) + (15 - (i % 16)) * tag + i / 100 }]),
  );
  return {
    ...gs,
    seasonState: {
      ...gs.seasonState,
      standings,
      matchdayResults: gs.season.matchdayIds.slice(0, tag).map((matchdayId) => ({ seasonId: gs.season.id, matchdayId })),
    },
  } as unknown as GameState;
}

function spieltage(start: GameState, bis = start.season.matchdayIds.length): GameState {
  let gs = start;
  for (let tag = 1; tag <= bis; tag += 1) gs = bucheSpieltagFinanzen(mitTabelle(gs, tag), gs.season.matchdayIds[tag - 1]!);
  return gs;
}

const cash = (gs: GameState, teamId: string) => gs.teams.find((t) => t.teamId === teamId)!.cash;
const tvZeilen = (gs: GameState, teamId: string) => (gs.seasonState.spieltagFinanzen ?? []).filter((z) => z.teamId === teamId);

describe("TV-Geld je Spieltag: Buchung, Korrektur und Saisonabrechnung", () => {
  const start = neuesSpiel(true);
  const n = start.season.matchdayIds.length;
  const voll = spieltage(start);
  const ids = start.teams.map((t) => t.teamId);
  /** Anspruch nach Endtabelle, ohne jede Buchung gerechnet. */
  const anspruch = (id: string) => ligageldLaufendJahr(mitTabelle(start, n), id);

  it("je Spieltag fliesst TV-Geld, am letzten Spieltag kommt genau eine Korrektur, die Summe ist exakt der Anspruch", () => {
    for (const id of ids) {
      const zeilen = tvZeilen(voll, id);
      expect(zeilen).toHaveLength(n);
      expect(zeilen.every((z) => (z.tvGeld ?? 0) > 0)).toBe(true);
      expect(zeilen.filter((z) => z.tvKorrektur != null).map((z) => z.matchdayIndex)).toEqual([n]);
      const gebucht = zeilen.reduce((s, z) => s + (z.tvGeld ?? 0) + (z.tvKorrektur ?? 0), 0);
      expect(gebucht).toBeCloseTo(anspruch(id), 6);
      expect(ligageldLaufendJahr(voll, id)).toBeCloseTo(anspruch(id), 6);
    }
  });

  it("die Korrekturen gleichen sich ueber die Liga aus (Rundung je Klub hoechstens 0,1) und gehen in beide Richtungen", () => {
    const korr = ids.map((id) => tvGeldBuchungsStand(voll, id).korrektur!);
    expect(Math.abs(korr.reduce((a, b) => a + b, 0))).toBeLessThanOrEqual(ids.length * 0.1);
    expect(korr.some((k) => k > 0.5)).toBe(true);
    expect(korr.some((k) => k < -0.5)).toBe(true);
  });

  it("Kasse = Summe der Buchungen", () => {
    for (const id of ids) {
      const delta = tvZeilen(voll, id).reduce((s, z) => s + z.cashDelta, 0);
      expect(cash(voll, id)).toBeCloseTo(cash(start, id) + delta, 6);
    }
  });

  it("Korrektur Stand heute: Anspruch nach heutiger Tabelle auf die bezahlten Spieltage, nach der Buchung der gebuchte Wert", () => {
    const halb = spieltage(start, 4);
    for (const id of ids) {
      const k = tvKorrekturStand(halb, id)!;
      const bisher = tvZeilen(halb, id).reduce((s, z) => s + (z.tvGeld ?? 0), 0);
      expect(k.gebucht).toBe(false);
      expect(k.spieltage).toBe(4);
      expect(k.bisher).toBeCloseTo(bisher, 6);
      expect(k.betrag).toBeCloseTo((ligageldLaufendJahr(halb, id) * 4) / n - bisher, 0);
    }
    const ende = tvKorrekturStand(voll, ids[1]!)!;
    expect(ende.gebucht).toBe(true);
    expect(ende.betrag).toBe(tvGeldBuchungsStand(voll, ids[1]!).korrektur);
  });

  it("die Vorschau (Finanzseite, Saison-Kredit) fuehrt die Korrektur am letzten Spieltag mit", () => {
    const halb = spieltage(start, n - 2);
    let geprueft = 0;
    for (const id of ids) {
      const k = tvKorrekturStand(halb, id)!;
      if (Math.abs(k.betrag) < 0.2) continue;
      const offen = buildFinanzSeiteModell(halb, id, buildFinancesViewModel(halb, id)).verlauf.filter((p) => p.art === "spieltag" && !p.gebucht);
      const letzter = offen[offen.length - 1]!;
      const vorletzter = offen[offen.length - 2]!;
      expect(offen.length).toBeGreaterThanOrEqual(2);
      expect(letzter.bewegung - vorletzter.bewegung).toBeCloseTo(k.betrag, 1);
      geprueft += 1;
    }
    expect(geprueft).toBeGreaterThan(0);
  });

  it("die Saisonabrechnung zahlt kein TV-Geld ein zweites Mal: mit und ohne Regel dieselbe Saisonsumme", () => {
    const ohneStart = neuesSpiel(false);
    const ohne = spieltage(ohneStart);
    const mitEnde = applySponsorSettlement({ gameState: voll, saveId: "test", execute: true, deductSalary: true }).gameState;
    const ohneEnde = applySponsorSettlement({ gameState: ohne, saveId: "test", execute: true, deductSalary: true }).gameState;
    let mitVertrag = 0;
    for (const id of ids) {
      expect(summeSpieltagBuchungen(ohne, id).tvKorrektur).toBe(0);
      if (!getTeamSponsorContract(voll, id)) continue;
      mitVertrag += 1;
      expect(cash(mitEnde, id) - cash(start, id)).toBeCloseTo(cash(ohneEnde, id) - cash(ohneStart, id), 0);
    }
    expect(mitVertrag).toBeGreaterThan(20);
    // Der Klub ohne Vertrag: ohne Regel blieb es bei den Spieltagsraten, mit Regel kommt genau der Anspruch an.
    const id = ids[0]!;
    expect(getTeamSponsorContract(voll, id)).toBeFalsy();
    const tvGesamt = tvZeilen(mitEnde, id).reduce((s, z) => s + (z.tvGeld ?? 0) + (z.tvKorrektur ?? 0), 0);
    expect(tvGesamt).toBeCloseTo(anspruch(id), 6);
    expect(getSeasonSponsorCashByTeam(mitEnde).get(id) ?? 0).toBeCloseTo(anspruch(id), 0);
  });

  it("anderes Verhaeltnis Liga 1 zu Liga 2 (z. B. 2 zu 1,25): Buchung, Korrektur und Text folgen dem Spielstand, nichts steht fest auf 'doppelt'", () => {
    const anteil = LIGAGELD as { liga2Anteil: number };
    const vorher = anteil.liga2Anteil;
    anteil.liga2Anteil = 0.625;
    try {
      const andere = spieltage(start);
      for (const id of ids) {
        const gebucht = tvZeilen(andere, id).reduce((s, z) => s + (z.tvGeld ?? 0) + (z.tvKorrektur ?? 0), 0);
        expect(gebucht).toBeCloseTo(anspruch(id), 6);
      }
      const seite = baueTvGelderSeite(andere, ids[1]!)!;
      expect(seite.ligen[0]!.mitte / seite.ligen[1]!.mitte).toBeCloseTo(1.6, 2);
      const html = renderToStaticMarkup(createElement(TvGelderAnsicht, { s: seite }));
      expect(html).toContain("Liga 1 bekommt je Klub 1,6-mal so viel wie Liga 2");
      expect(html).not.toContain("doppelt so viel");
    } finally {
      anteil.liga2Anteil = vorher;
    }
    const normal = baueTvGelderSeite(voll, ids[1]!)!;
    expect(renderToStaticMarkup(createElement(TvGelderAnsicht, { s: normal }))).toContain("doppelt so viel wie Liga 2");
  });

  it("ohne die Regel: keine TV-Felder in den Buchungen und keine Korrekturanzeige", () => {
    const ohne = spieltage(neuesSpiel(false), 2);
    expect((ohne.seasonState.spieltagFinanzen ?? []).some((z) => z.tvGeld != null || z.tvKorrektur != null)).toBe(false);
    expect(tvKorrekturStand(ohne, ids[1]!)).toBeNull();
  });
});
