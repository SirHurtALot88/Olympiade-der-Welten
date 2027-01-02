import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { antworteAufAnruf, gespraechAnsicht, pruefeVorschlag, schlageVor, type Vorschlag } from "@/lib/klub/klub-gespraech";
import { klubHandelFortschreiben } from "@/lib/klub/klub-handel-folgen";
import { klubHandelVon } from "@/lib/klub/klub-handel-lesen";
import { freundschaftsEinnahme, freundschaftsEinsatz, spielSperre } from "@/lib/klub/klub-spiel";
import { klubWochenWirkung, spieleFreundschaftsspiele } from "@/lib/klub/klub-wochen";

const ENVS = ["OLY_KLUB_GEDAECHTNIS", "OLY_KLUB_GESPRAECH", "OLY_KLUB_ABMACHUNGEN", "OLY_LEIHE", "OLY_KREDIT_GESPRAECH", "OLY_ZINSEN"];
const gemerkt = new Map<string, string | undefined>();
const MARKE = { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
const IDS = ["H-T", "C-K", "T-G", "M-M"];

/** Vier Klubs mit je 13 Spielern; T-G (Mensch) und H-T sowie H-T und C-K sind befreundet. Vor dem ersten Spieltag. */
function spielstand(extra: Record<string, unknown> = {}): GameState {
  const players = IDS.flatMap((id) => Array.from({ length: 13 }, (_, i) => ({ id: `${id}-p${i}`, name: `${id}-p${i}`, marketValue: id === "T-G" ? 20 - i : 14 - i * 0.5, salary: 1, disciplineRatings: { d1: id === "T-G" ? 90 - i : 70 - i } })));
  return {
    season: { id: "season-2", currentMatchday: 1, matchdayIds: ["md1", "md2", "md3"] },
    matchdayState: { matchdayId: "md1", status: "planning", pendingTeamIds: [] },
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    players,
    rosters: players.map((p) => ({ playerId: p.id, teamId: p.id.split("-p")[0], salary: 1, contractLength: 3 })),
    teams: IDS.map((teamId) => ({ teamId, name: teamId, cash: 50, humanControlled: teamId === "T-G" })),
    teamIdentities: IDS.map((teamId) => ({ teamId, finances: 5 })),
    disciplines: [],
    transferHistory: [],
    seasonState: {
      seasonId: "season-2",
      schedule: [],
      standings: {},
      matchdayResults: [],
      loans: [],
      klubGedaechtnis: MARKE,
      klubGespraech: MARKE,
      klubAbmachungen: MARKE,
      saisonKalender: MARKE,
      leihe: MARKE,
      klubBeziehung: { "T-G>H-T": 4, "H-T>T-G": 4, "H-T>C-K": 4, "C-K>H-T": 4 },
      teamControlSettings: { "T-G": { controlMode: "manual" }, "H-T": { controlMode: "ai" }, "C-K": { controlMode: "ai" }, "M-M": { controlMode: "ai" } },
      teamGeneralManagers: Object.fromEntries(IDS.map((teamId, i) => [teamId, { teamId, gmId: `gm-bargain-hunter-0${i + 1}`, assignedSeasonId: "season-2", influencePct: 30, source: "auto_generated" }])),
      angebote: [],
      ...extra,
    },
  } as unknown as GameState;
}

const cash = (gs: GameState, id: string) => gs.teams.find((t) => t.teamId === id)!.cash;
const geldSumme = (gs: GameState) => gs.teams.reduce((s, t) => s + t.cash, 0);
const beziehung = (gs: GameState) => JSON.stringify(gs.seasonState.klubBeziehung ?? {});
const spiel: Vorschlag = { gebe: [], bekomme: [{ art: "freundschaftsspiel" }] };

describe("Klub-Abmachungen (Stempel klubAbmachungen)", () => {
  beforeEach(() =>
    ENVS.forEach((e) => {
      gemerkt.set(e, process.env[e]);
      delete process.env[e];
    }),
  );
  afterEach(() =>
    ENVS.forEach((e) => {
      if (gemerkt.get(e) === undefined) delete process.env[e];
      else process.env[e] = gemerkt.get(e);
    }),
  );

  it("ohne Stempel kommt nichts Neues auf den Tisch und in den Wochen passiert nichts", () => {
    const gs = spielstand({ klubAbmachungen: undefined });
    const ansicht = gespraechAnsicht(gs, "T-G", "H-T")!;
    expect([...ansicht.gebe, ...ansicht.bekomme].some((k) => k.posten.art === "leihe" || k.posten.art === "freundschaftsspiel")).toBe(false);
    expect(pruefeVorschlag(gs, "T-G", "H-T", spiel)).not.toBeNull();
    expect(klubWochenWirkung(gs, { art: "preseason", imBlock: 1, nr: 1 })).toBe(gs);
  });

  it("Freundschaftsspiel: Handschlag kostet und bringt noch nichts, gespielt je 0,5 C, keine Beziehung, nur eines je Saison", () => {
    const gs = spielstand();
    expect(gespraechAnsicht(gs, "T-G", "H-T")!.bekomme.some((k) => k.posten.art === "freundschaftsspiel")).toBe(true);
    const ja = schlageVor(gs, "T-G", "H-T", spiel, true);
    if (!ja.ok) throw new Error(ja.grund);
    expect(geldSumme(ja.gameState)).toBe(geldSumme(gs));
    expect(beziehung(ja.gameState)).toBe(beziehung(gs));
    expect(spielSperre(ja.gameState, "T-G", "H-T")).not.toBeNull();

    const gespielt = spieleFreundschaftsspiele(ja.gameState);
    expect(cash(gespielt, "T-G")).toBeCloseTo(50.5, 6);
    expect(cash(gespielt, "H-T")).toBeCloseTo(50.5, 6);
    expect(freundschaftsEinnahme(gespielt, "T-G")).toBe(0.5);
    expect(beziehung(gespielt)).toBe(beziehung(gs));
    // Zweite Reihe: Rang 7 bis 12, sie geht müder in die Saison.
    const dabei = klubHandelVon(gespielt).spiele![0]!.spielerIds!;
    expect(dabei).toContain("T-G-p6");
    expect(dabei).not.toContain("T-G-p0");
    expect(gespielt.seasonState.playerAvailabilityState?.find((e) => e.playerId === "T-G-p6")?.fatigue).toBe(12);
    // Zweimal austragen bringt nichts.
    expect(spieleFreundschaftsspiele(gespielt)).toBe(gespielt);
    expect(freundschaftsEinsatz(gespielt, "T-G-p0")).toBe(0);
  });

  it("Freundschaftsspiel nur unter Befreundeten und nur vor der Saison", () => {
    expect(spielSperre(spielstand(), "T-G", "M-M")).toContain("befreundet");
    expect(spielSperre(spielstand({ matchdayResults: [{ seasonId: "season-2", matchdayId: "md1" }] }), "T-G", "H-T")).toContain("vor der Saison");
  });

  it("Leihe im Gespräch liegt allein auf dem Tisch, bewegt nur Geld von Kasse zu Kasse und macht keine Freunde", () => {
    const gs = spielstand();
    const zeile = gespraechAnsicht(gs, "T-G", "H-T")!.gebe.find((k) => k.posten.art === "leihe");
    expect(zeile).toBeDefined();
    expect(pruefeVorschlag(gs, "T-G", "H-T", { gebe: [zeile!.posten, { art: "geld", betrag: 1 }], bekomme: [] })).toContain("einzeln");
    // Frei erfundene Bedingungen aus dem Browser nimmt der Server nicht.
    expect(pruefeVorschlag(gs, "T-G", "H-T", { gebe: [{ ...zeile!.posten, gehaltsAnteil: 0.5 } as never], bekomme: [] })).not.toBeNull();
    const ja = schlageVor(gs, "T-G", "H-T", { gebe: [zeile!.posten], bekomme: [] }, true);
    if (!ja.ok) throw new Error(ja.grund);
    expect(ja.antwort?.stufe).toBe("einverstanden");
    const id = zeile!.posten.art === "leihe" ? zeile!.posten.playerId : "";
    expect(ja.gameState.rosters.find((r) => r.playerId === id)?.teamId).toBe("H-T");
    expect(geldSumme(ja.gameState)).toBeCloseTo(geldSumme(gs), 6);
    expect(beziehung(ja.gameState)).toBe(beziehung(gs));
  });

  it("KI-Klubs untereinander: Abmachungen und Spiele ohne Geld und ohne neue Freundschaft, je Woche einmal", () => {
    const wunsch = (teamId: string, playerId: string) => ({ teamId, playerId, ki: { stufe: 3 } });
    // Ohne befreundeten Menschen: sonst wartet H-T auf die Antwort zum eigenen Anruf und verabredet nichts anderes.
    const gs = spielstand({ transferWishlist: [wunsch("H-T", "C-K-p3"), wunsch("C-K", "H-T-p3")], klubBeziehung: { "H-T>C-K": 4, "C-K>H-T": 4 } });
    const w1 = klubWochenWirkung(gs, { art: "preseason", imBlock: 1, nr: 1 });
    expect(klubWochenWirkung(w1, { art: "preseason", imBlock: 1, nr: 1 })).toBe(w1);
    const w2 = klubWochenWirkung(w1, { art: "preseason", imBlock: 2, nr: 2 });
    const w3 = klubWochenWirkung(w2, { art: "preseason", imBlock: 3, nr: 3 });
    const kiSpiele = klubHandelVon(w3).spiele!.filter((s) => s.a !== "T-G" && s.b !== "T-G");
    expect(kiSpiele).toHaveLength(1);
    expect(kiSpiele[0]!.status).toBe("gespielt");
    expect(klubHandelVon(w3).abmachungen.some((a) => a.art === "nicht_abwerben" && a.geberTeamId !== "T-G" && a.nehmerTeamId !== "T-G")).toBe(true);
    expect(beziehung(w3)).toBe(beziehung(gs));
    // Neues Geld ist genau das Eintrittsgeld, nichts sonst.
    expect(geldSumme(w3) - geldSumme(gs)).toBeCloseTo(klubHandelVon(w3).spiele!.filter((s) => s.status === "gespielt").length * 1, 6);
  });

  it("Anruf um ein Freundschaftsspiel: Ja bucht, ein zweites Mal geht nicht", () => {
    const gs = klubWochenWirkung(spielstand(), { art: "preseason", imBlock: 1, nr: 1 });
    const anruf = klubHandelVon(gs).anrufe.find((a) => a.anTeamId === "T-G")!;
    expect(anruf.bekomme).toEqual([{ art: "freundschaftsspiel" }]);
    const ja = antworteAufAnruf(gs, "T-G", anruf.id, true);
    if (!ja.ok) throw new Error(ja.grund);
    expect(klubHandelVon(ja.gameState).spiele?.some((s) => s.status === "vereinbart")).toBe(true);
    expect(antworteAufAnruf(ja.gameState, "T-G", anruf.id, true).ok).toBe(false);
  });

  it("Leih-Anruf: der Klub bietet nur Bedingungen an, die beim Ja auch gehen", () => {
    // M-M ist mit niemandem befreundet; ohne Freundschaft bleibt nur die Leihe.
    const gs = klubWochenWirkung(spielstand({ klubBeziehung: {} }), { art: "preseason", imBlock: 1, nr: 1 });
    const anruf = klubHandelVon(gs).anrufe.find((a) => a.anTeamId === "T-G");
    if (!anruf) return;
    expect([...anruf.gebe, ...anruf.bekomme]).toHaveLength(1);
    const ja = antworteAufAnruf(gs, "T-G", anruf.id, true);
    expect(ja.ok).toBe(true);
  });

  it("Gefallen eingelöst: Nein verärgert nur, wenn ein Ja möglich wäre", () => {
    const anruf = (betrag: number) => ({
      id: "anruf-x", vonTeamId: "H-T", anTeamId: "T-G", woche: "season-2|1", seasonNr: 2, status: "offen", satz: "x",
      gebe: [{ art: "geld", betrag }], bekomme: [{ art: "einloesen", gefallenId: "g1" }],
    });
    const mit = (betrag: number) =>
      spielstand({ klubHandel: { abmachungen: [], gefallen: [{ id: "g1", glaeubigerTeamId: "H-T", schuldnerTeamId: "T-G", groesse: "klein", status: "offen" }], anrufe: [anruf(betrag)], gespraeche: {}, berichte: [], wortbruch: [], verlauf: [] } });
    const nein = (gs: GameState) => {
      const r = antworteAufAnruf(gs, "T-G", "anruf-x", false);
      if (!r.ok) throw new Error(r.grund);
      return { stand: r.gameState, handel: klubHandelVon(r.gameState) };
    };
    const moeglich = nein(mit(1));
    expect(moeglich.handel.anrufe[0]!.status).toBe("abgelehnt");
    expect(moeglich.handel.gefallen[0]!.status).toBe("verweigert");
    expect(beziehung(moeglich.stand)).not.toBe(beziehung(mit(1)));
    // Mehr Geld, als da ist: ein Ja ginge nicht.
    const gs = mit(9999);
    expect(antworteAufAnruf(gs, "T-G", "anruf-x", true).ok).toBe(false);
    const unmoeglich = nein(gs);
    expect(unmoeglich.handel.anrufe[0]!.status).toBe("verfallen");
    expect(unmoeglich.handel.gefallen[0]!.status).toBe("offen");
    expect({ ...unmoeglich.stand.seasonState, klubHandel: null }).toEqual({ ...gs.seasonState, klubHandel: null });
  });

  it("voller Verlauf: die IDs bleiben eindeutig", () => {
    const voll = Array.from({ length: 60 }, (_, i) => ({ id: `alt-${i}`, seasonNr: 2, woche: "season-2|1", a: "T-G", b: "H-T", satz: "x" }));
    const gs = spielstand({ klubHandel: { abmachungen: [], gefallen: [], anrufe: [], gespraeche: {}, berichte: [], wortbruch: [], verlauf: voll } });
    const w = [1, 2].reduce((s, nr) => klubWochenWirkung(s, { art: "preseason", imBlock: nr, nr }), gs);
    const ja = schlageVor(w, "T-G", "H-T", spiel, true);
    const stand = ja.ok ? ja.gameState : w;
    const ids = klubHandelVon(stand).spiele!.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(klubHandelVon(stand).laufNr).toBeGreaterThan(60);
  });

  it("ein Spieltag ohne Stempel verhält sich wie vorher (kein Berichtstausch-Anruf)", () => {
    const gs = spielstand({ klubAbmachungen: undefined });
    const nach = klubHandelFortschreiben(gs, { abschluss: true, legeAn: () => ({ ok: false }) });
    expect(klubHandelVon(nach).anrufe.every((a) => ![...a.gebe, ...a.bekomme].some((p) => p.art === "leihe" || p.art === "freundschaftsspiel"))).toBe(true);
  });
});
