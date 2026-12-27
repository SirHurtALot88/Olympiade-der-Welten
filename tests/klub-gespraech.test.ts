import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { klubWert } from "@/lib/klub/klub-beziehung";
import { schlageVor, type Vorschlag } from "@/lib/klub/klub-gespraech";
import { klubHandelFortschreiben } from "@/lib/klub/klub-handel-folgen";
import { kiGebotGesperrt, klubHandelVon, wortbruchWarnung } from "@/lib/klub/klub-handel-lesen";

const ENVS = ["OLY_KLUB_GEDAECHTNIS", "OLY_KLUB_GESPRAECH"];
const gemerkt = new Map<string, string | undefined>();

function spielstand(angebote: unknown[] = []): GameState {
  const ids = ["H-T", "C-K", "T-G"];
  const marke = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
  return {
    season: { id: "season-1", currentMatchday: 3, matchdayIds: [] },
    matchdayState: { matchdayId: "md3" },
    scenarioMeta: { gameMode: "battle" },
    players: [],
    rosters: [],
    teams: ids.map((teamId) => ({ teamId, name: teamId, cash: 20, humanControlled: teamId === "T-G" })),
    teamIdentities: [],
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      klubGedaechtnis: marke,
      klubGespraech: marke,
      teamGeneralManagers: Object.fromEntries(ids.map((teamId, i) => [teamId, { teamId, gmId: `gm-bargain-hunter-0${i + 1}`, assignedSeasonId: "season-1", influencePct: 30, source: "auto_generated" }])),
      angebote,
    },
  } as unknown as GameState;
}

// Ein großer Gefallen gegen „Nicht abwerben“: braucht weder Spieler noch Kasse.
const vorschlag: Vorschlag = { gebe: [{ art: "gefallen", groesse: "gross" }], bekomme: [{ art: "nicht_abwerben" }] };

describe("Klubgespräch", () => {
  beforeEach(() => ENVS.forEach((e) => {
    gemerkt.set(e, process.env[e]);
    delete process.env[e];
  }));
  afterEach(() => ENVS.forEach((e) => {
    if (gemerkt.get(e) === undefined) delete process.env[e];
    else process.env[e] = gemerkt.get(e);
  }));

  function eingeschlagen(): GameState {
    const gs = spielstand();
    const nein = schlageVor(gs, "T-G", "H-T", vorschlag);
    if (!nein.ok) throw new Error(nein.grund);
    expect(nein.antwort?.stufe).toBe("einverstanden");
    // Ein Ja bucht erst mit dem Handschlag.
    expect(nein.gameState).toBe(gs);
    const ja = schlageVor(gs, "T-G", "H-T", vorschlag, true);
    if (!ja.ok) throw new Error(ja.grund);
    return ja.gameState;
  }

  it("Handschlag legt Abmachung und Gefallen an, ein zweites Gespräch in derselben Woche gibt es nicht", () => {
    const gs = eingeschlagen();
    expect(klubHandelVon(gs).abmachungen.map((a) => a.art)).toEqual(["nicht_abwerben"]);
    expect(klubHandelVon(gs).gefallen).toMatchObject([{ schuldnerTeamId: "T-G", glaeubigerTeamId: "H-T", groesse: "gross", status: "offen" }]);
    expect(schlageVor(gs, "T-G", "H-T", vorschlag, true).ok).toBe(false);
  });

  it("die KI hält die Zusage, der Mensch wird gewarnt und zahlt beim Bruch", () => {
    const gs = eingeschlagen();
    expect(kiGebotGesperrt(gs, "H-T", "T-G", "p9")).toBe(true);
    expect(wortbruchWarnung(gs, "T-G", "H-T", "p1", "kauf")).toContain("brichst du dein Wort");
    const mitGebot = { ...gs, seasonState: { ...gs.seasonState, angebote: [{ id: "a1", seasonId: "season-1", playerId: "p1", kaeuferTeamId: "T-G", verkaeuferTeamId: "H-T", betrag: 5, status: "offen" }] } } as unknown as GameState;
    const danach = klubHandelFortschreiben(mitGebot, { abschluss: false, legeAn: () => ({ ok: false }) });
    expect(klubHandelVon(danach).abmachungen[0]).toMatchObject({ status: "gebrochen", gebrochenVon: "T-G" });
    expect(klubWert(danach, "H-T", "T-G")).toBeLessThan(klubWert(gs, "H-T", "T-G"));
    // Wer bricht, schuldet dem anderen einen großen Gefallen.
    expect(klubHandelVon(danach).gefallen.at(-1)).toMatchObject({ schuldnerTeamId: "T-G", glaeubigerTeamId: "H-T", groesse: "gross", status: "offen" });
    expect(klubHandelFortschreiben(danach, { abschluss: false, legeAn: () => ({ ok: false }) })).toBe(danach);
  });

  it("bricht ein KI-Klub, kühlt seine Seite ab und er schuldet einen großen Gefallen", () => {
    const gs = eingeschlagen();
    const mitGebot = { ...gs, seasonState: { ...gs.seasonState, angebote: [{ id: "a2", seasonId: "season-1", playerId: "p1", kaeuferTeamId: "H-T", verkaeuferTeamId: "T-G", betrag: 5, status: "offen" }] } } as unknown as GameState;
    const danach = klubHandelFortschreiben(mitGebot, { abschluss: false, legeAn: () => ({ ok: false }) });
    expect(klubWert(danach, "H-T", "T-G")).toBeLessThan(klubWert(gs, "H-T", "T-G"));
    expect(klubHandelVon(danach).gefallen.at(-1)).toMatchObject({ schuldnerTeamId: "H-T", glaeubigerTeamId: "T-G", groesse: "gross" });
  });

  it("höchstens zwei „Nicht abwerben“ je Klub", () => {
    const gs = eingeschlagen();
    const h = klubHandelVon(gs);
    const zwei = { ...gs, seasonState: { ...gs.seasonState, klubHandel: { ...h, gespraeche: {}, abmachungen: [...h.abmachungen, { ...h.abmachungen[0]!, id: "x2", geberTeamId: "C-K" }] } } } as GameState;
    expect(schlageVor(zwei, "T-G", "C-K", vorschlag, true).ok).toBe(false);
  });

  it("ein Gefallen wird nie zu Geld", () => {
    const r = schlageVor(spielstand(), "T-G", "H-T", { gebe: [{ art: "gefallen", groesse: "klein" }], bekomme: [{ art: "geld", betrag: 1 }] });
    expect(r.ok).toBe(false);
  });

  it("ohne Stempel passiert nichts", () => {
    const gs = spielstand();
    delete (gs.seasonState as unknown as Record<string, unknown>).klubGespraech;
    expect(schlageVor(gs, "T-G", "H-T", vorschlag).ok).toBe(false);
    expect(klubHandelFortschreiben(gs, { abschluss: true, legeAn: () => ({ ok: false }) })).toBe(gs);
  });
});
