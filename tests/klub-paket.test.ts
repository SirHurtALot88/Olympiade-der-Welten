import { describe, expect, it, vi } from "vitest";

import type { GameState, LineupDraftModifiers } from "@/lib/data/olyDataTypes";
import { deckt, postenWert } from "@/lib/klub/klub-handel-bewertung";
import { klubHandelVon } from "@/lib/klub/klub-handel-lesen";
import { schlageVor } from "@/lib/klub/klub-gespraech";
import { klubHandelFortschreiben } from "@/lib/klub/klub-handel-folgen";
import { legeSchuetzenhilfeKarte, schuetzenhilfeZiele, wortGehalten } from "@/lib/klub/klub-schuetzenhilfe";

// An md1 spielt T-G (ich) auf d1 gegen C-K; H-T und C-K sind verfeindet.
vi.mock("@/lib/season/mini-dm-pod-schedule", () => ({
  getSpieltagsGegnerFuerTeam: (_gs: unknown, teamId: string) => (teamId === "T-G" ? [{ disciplineSide: "d1", gegnerTeamIds: ["C-K"] }] : []),
}));

function spielstand(paket = true): GameState {
  const ids = ["H-T", "C-K", "T-G"];
  const marke = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
  return {
    season: { id: "season-1", currentMatchday: 1, matchdayIds: ["md1", "md2"] },
    matchdayState: { matchdayId: "md1" },
    scenarioMeta: { gameMode: "battle" },
    players: [],
    rosters: [],
    teams: ids.map((teamId) => ({ teamId, name: teamId, cash: 20, humanControlled: teamId === "T-G" })),
    teamIdentities: [],
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      lineupDrafts: [],
      formCards: [
        { id: "k8", seasonId: "season-1", teamId: "T-G", cardValue: 8, cardColor: "red" },
        { id: "k4", seasonId: "season-1", teamId: "T-G", cardValue: 4, cardColor: "blue" },
      ],
      klubGedaechtnis: marke,
      klubGespraech: marke,
      klubAbmachungen: marke,
      leihe: marke,
      ...(paket ? { klubPaket: marke } : {}),
      klubBeziehung: { "H-T>C-K": -5 },
      teamGeneralManagers: Object.fromEntries(ids.map((teamId, i) => [teamId, { teamId, gmId: `gm-bargain-hunter-0${i + 1}`, assignedSeasonId: "season-1", influencePct: 30, source: "auto_generated" }])),
      angebote: [],
    },
  } as unknown as GameState;
}

const hilfe = { art: "schuetzenhilfe", matchdayId: "md1", rivaleTeamId: "C-K" } as const;

function versprochen(): GameState {
  const ergebnis = schlageVor(spielstand(), "T-G", "H-T", { gebe: [hilfe], bekomme: [{ art: "nicht_abwerben" }] }, true);
  if (!ergebnis.ok) throw new Error(ergebnis.grund);
  expect(ergebnis.antwort?.stufe).toBe("einverstanden");
  return ergebnis.gameState;
}

const gewertet = (gs: GameState, karte: string | null): GameState =>
  ({
    ...gs,
    seasonState: {
      ...gs.seasonState,
      matchdayResults: [{ id: "e1", seasonId: "season-1", matchdayId: "md1" }],
      lineupDrafts: [{ lineupId: "l1", seasonId: "season-1", matchdayId: "md1", teamId: "T-G", modifiers: { d1: { primaryFormCardId: karte }, d2: {} } }],
    },
  }) as unknown as GameState;

const nachSpieltag = (gs: GameState) => klubHandelFortschreiben(gs, { abschluss: false, legeAn: () => ({ ok: false }) });

describe("Schützenhilfe", () => {
  it("steht nur mit Regel und nur gegen einen Rivalen, gegen den man spielt, zur Wahl", () => {
    expect(schuetzenhilfeZiele(spielstand(), "T-G", "H-T")).toEqual([hilfe]);
    const alt = schlageVor(spielstand(false), "T-G", "H-T", { gebe: [hilfe], bekomme: [{ art: "nicht_abwerben" }] }, true);
    expect(alt.ok).toBe(false);
  });

  it("ein Wort je Spieltag", () => {
    expect(schuetzenhilfeZiele(versprochen(), "T-G", "H-T")).toEqual([{ ...hilfe, matchdayId: "md2" }]);
  });

  it("die beste Karte gelegt: gehalten; eine schwächere: Wortbruch", () => {
    const gs = versprochen();
    const gehalten = nachSpieltag(gewertet(gs, "k8"));
    expect(klubHandelVon(gehalten).abmachungen.find((a) => a.art === "schuetzenhilfe")?.status).toBe("beendet");
    const bruch = nachSpieltag(gewertet(gs, "k4"));
    expect(klubHandelVon(bruch).abmachungen.find((a) => a.art === "schuetzenhilfe")?.status).toBe("gebrochen");
    expect(klubHandelVon(bruch).wortbruch).toMatchObject([{ teamId: "T-G", beiTeamId: "H-T" }]);
  });

  it("vor der Wertung ist nichts entschieden", () => {
    const gs = versprochen();
    expect(wortGehalten(gs, klubHandelVon(gs).abmachungen.find((a) => a.art === "schuetzenhilfe")!)).toBeNull();
  });

  it("die Kartenwahl der KI legt die beste Karte auf die Seite des Rivalen", () => {
    const m = { d1: { primaryFormCardId: "k4", secondaryFormCardId: null }, d2: { primaryFormCardId: "k8", secondaryFormCardId: null } } as unknown as LineupDraftModifiers;
    legeSchuetzenhilfeKarte(versprochen(), "T-G", "md1", [{ id: "k8", value: 8, isUsed: false }, { id: "k4", value: 4, isUsed: false }], m);
    expect([m.d1.primaryFormCardId, m.d1.secondaryFormCardId, m.d2.primaryFormCardId]).toEqual(["k8", "k4", null]);
  });
});

describe("Gefallen-Liste mit Regel klubPaket", () => {
  it("klein: Bericht, Vortritt, Leihe; groß: Schützenhilfe und Rate später", () => {
    expect(deckt("klein", { art: "nicht_bieten", playerId: "p" }, true)).toBe(true);
    expect(deckt("gross", { art: "nicht_abwerben" }, true)).toBe(false);
    expect(deckt("gross", hilfe, true)).toBe(true);
    // Ohne Regel wie bisher.
    expect(deckt("gross", { art: "nicht_abwerben" })).toBe(true);
    expect(deckt("klein", { art: "nicht_bieten", playerId: "p" })).toBe(false);
  });

  it("die Werte sind 1 und 3 Punkte", () => {
    const wert = (gs: GameState) => postenWert(gs, "T-G", "H-T", { art: "gefallen", groesse: "gross" }, "gebe").nutzen;
    expect(wert(spielstand()) / wert(spielstand(false))).toBeCloseTo(3 / 4);
  });
});

describe("Leihe im Paket", () => {
  it("ohne Regel liegt eine Leihe allein, mit Regel darf sie im Paket liegen", async () => {
    const leihe = { art: "leihe", playerId: "p1", dauer: "saisonende", gehaltsAnteil: 0.6 } as const;
    const { pruefeVorschlag } = await import("@/lib/klub/klub-gespraech");
    const v = { gebe: [{ art: "geld", betrag: 1 } as const], bekomme: [leihe] };
    expect(pruefeVorschlag(spielstand(false), "T-G", "H-T", v)).toContain("einzeln");
    expect(pruefeVorschlag(spielstand(), "T-G", "H-T", v)).not.toContain("einzeln");
  });
});
