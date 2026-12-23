import { describe, expect, it } from "vitest";

import { beziehungsWert, eintragVon, leereSpielerBeziehungen, bucheBeziehungPaar } from "@/lib/beziehungen/spieler-beziehungen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege, ereignisKasseJeTeam, ereignisVertrauenPunkte, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { offenerStreit } from "@/lib/ereignisse/streit";
import { ereignisseNachSpieltag, halbserieVon, stelleBriefZu } from "@/lib/ereignisse/takt";
import { teamKandidaten, teamKiOption } from "@/lib/ereignisse/takt-team";
import type { EreignisKontext, EreignisNr } from "@/lib/ereignisse/katalog";
import type { EreignisEintrag, EreignisFolge } from "@/lib/ereignisse/typen";

const TAGE = Array.from({ length: 20 }, (_, i) => `season-1-md-${i + 1}`);
/** A-A und D-L sind nach der Beziehungs-Tabelle Erzrivalen (Derby). */
const HEIM = "A-A";
const GEGNER = "D-L";
const TEAMS = [HEIM, GEGNER];
const AM = 9;

type Extra = {
  spieltag?: number;
  /** Spieltage, an denen das Heimteam nichts geholt hat. */
  niederlagen?: number[];
  /** Spieler-Ids, die nie in der Aufstellung stehen. */
  bank?: string[];
  klassen?: Record<string, string>;
  form?: Record<string, number>;
  verletzt?: { id: string; bis: string }[];
  verkauft?: string;
  rang?: number;
  kasse?: number;
  /** Neuzugaenge dieser Saison im Heimteam (Spieler-Nummern). */
  neu?: number[];
  /** Diese Spieler trainieren hart und wollen leichter. */
  hart?: number[];
  vertrauen?: number;
  zustand?: number;
  rot?: number;
  heim?: boolean;
  fanStart?: number;
  saison?: string;
};

function spielstand(extra: Extra = {}): GameState {
  const spieltag = extra.spieltag ?? AM;
  const spieler = TEAMS.flatMap((t) =>
    [1, 2, 3, 4, 5, 6].map((i) => ({
      id: `${t}-p${i}`,
      name: `${t} Spieler ${i}`,
      rating: 90 - i,
      marketValue: 20 - i,
      className: extra.klassen?.[`p${i}`] ?? (i <= 2 ? "Krieger" : `Klasse${i}`),
      traitsPositive: i === 3 ? ["Fan Favorite"] : [],
      traitsNegative: i === 2 ? ["Diva"] : [],
      ...(t === HEIM && extra.hart?.includes(i) ? { trainingMode: "hart", traitsPositive: ["Relaxed"], traitsNegative: ["Lazy"] } : {}),
    })),
  );
  const extraSpieler = extra.verkauft
    ? [{ id: extra.verkauft, name: "Verkaufter Liebling", rating: 99, marketValue: 30, className: "Klasse9", traitsPositive: ["Fan Favorite"], traitsNegative: [] }]
    : [];
  const punkte = (t: string, tag: number) => (t === HEIM && extra.niederlagen?.includes(tag) ? 0 : 2);
  return {
    scenarioMeta: { gameMode: "battle" },
    gamePhase: "season_active",
    season: { id: "season-1", matchdayIds: TAGE, currentMatchday: spieltag },
    matchdayState: { matchdayId: TAGE[spieltag - 1] },
    teams: TEAMS.map((teamId) => ({ teamId, name: teamId, cash: extra.kasse ?? 50, humanControlled: teamId === HEIM })),
    teamIdentities: TEAMS.map((teamId) => ({ teamId, pow: 5, spe: 5, men: 5, soc: 5, playerOpt: 8 })),
    players: [...spieler, ...extraSpieler],
    rosters: spieler.map((p) => ({ teamId: p.id.slice(0, 3), playerId: p.id, contractLength: 2 })),
    disciplines: [],
    playerMoraleState: spieler.map((p) => ({ playerId: p.id, teamId: p.id.slice(0, 3), morale: extra.bank?.includes(p.id) ? 30 : 60 })),
    playerFormState: Object.entries(extra.form ?? {}).map(([playerId, form]) => ({ playerId, teamId: HEIM, form })),
    teamCaptains: [{ seasonId: "season-1", teamId: HEIM, playerId: `${HEIM}-p1`, playerName: `${HEIM} Spieler 1`, vizePlayerId: `${HEIM}-p4`, leadershipScore: 50, style: "leader", effects: {}, traitSignals: [], source: "test" }],
    transferHistory: [
      ...(extra.verkauft ? [{ id: "v1", playerId: extra.verkauft, seasonId: "season-1", transferType: "sell", fromTeamId: HEIM, toTeamId: GEGNER, fee: 10 }] : []),
      ...(extra.neu ?? []).map((i) => ({ id: `b${i}`, playerId: `${HEIM}-p${i}`, seasonId: "season-1", transferType: "buy", toTeamId: HEIM, fee: 5 })),
    ],
    seasonState: {
      seasonId: "season-1",
      ereignisse: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      kapitaensProfil: { seasonId: "season-1", regel: "profil" },
      spielerBeziehungenRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] },
      spielerBeziehungen: leereSpielerBeziehungen(),
      arenaRegel: { seasonId: "season-1", regel: "an", saat: "test" },
      finanzenJeSpieltag: { seasonId: "season-1", version: "v1" },
      teamControlSettings: { [HEIM]: { controlMode: "manual", ownerId: "user_local" }, [GEGNER]: { controlMode: "ai" } },
      standings: { [HEIM]: { points: 5, rank: 2 }, [GEGNER]: { points: extra.rang === 1 ? 1 : 30, rank: 1 } },
      ...(extra.zustand != null ? { teamFacilities: { [HEIM]: { facilities: { fan_shop: { level: 2, enabled: true, conditionPct: extra.zustand } } } } } : {}),
      ...(extra.rot ? { kartenKonto: { version: 1, spieler: {}, sperren: [{ spielerId: `${HEIM}-p${extra.rot}`, grund: "rot", gebuchtSaisonId: "season-1", gebuchtMatchdayId: TAGE[spieltag - 2] }] } } : {}),
      ...(extra.fanStart != null ? { arena: { [HEIM]: { seasonId: "season-1", fanbasis: 12000, fanStart: extra.fanStart, heimspiele: [], dauerkarten: null } } } : {}),
      teamSeasonObjectives: [{ teamId: HEIM, seasonId: "season-1", objectiveId: "expectation-rank", category: "sport", targetValue: "Top 1", currentValue: 2, status: "failed" }],
      boardConfidence: { [HEIM]: { value: extra.vertrauen ?? 5 } },
      schedule: TAGE.map((matchdayId) => ({ id: `f-${matchdayId}`, matchdayId, homeTeamId: extra.heim === false ? GEGNER : HEIM, awayTeamId: extra.heim === false ? HEIM : GEGNER })),
      matchdayResults: TAGE.slice(0, spieltag - 1).map((matchdayId) => ({ id: `r-${matchdayId}`, seasonId: "season-1", matchdayId, status: "preview_applied" })),
      disciplineResults: TAGE.slice(0, spieltag - 1).flatMap((matchdayId, i) =>
        TEAMS.flatMap((t) => [1, 2].map((d) => ({ matchdayResultId: `r-${matchdayId}`, teamId: t, disciplineId: `d${d}`, rank: 5, teamPoints: punkte(t, i + 1) }))),
      ),
      lineupDrafts: TAGE.slice(0, spieltag - 1).flatMap((matchdayId) =>
        TEAMS.map((t) => ({ teamId: t, seasonId: "season-1", matchdayId, entries: spieler.filter((p) => p.id.startsWith(t) && !extra.bank?.includes(p.id)).map((p, i) => ({ playerId: p.id, activePlayerId: `roster-${p.id}`, disciplineId: i % 2 ? "d2" : "d1" })) })),
      ),
      playerAvailabilityState: (extra.verletzt ?? []).map((v) => ({ playerId: v.id, teamId: HEIM, fatigue: 0, injuryStatus: "injured", injuryUntilMatchday: v.bis, injuredAtSeasonId: "season-1", injuredAtMatchdayId: TAGE[spieltag - 2] })),
    },
  } as unknown as GameState;
}

const ctx = (gs: GameState, spieltag = AM): EreignisKontext => ({ gameState: gs, teamId: HEIM, saveId: "s", seasonId: "season-1", spieltag, halbserie: halbserieVon(spieltag, 20) });
const team = (gs: GameState) => gs.teams.find((t) => t.teamId === HEIM)!;
const brief = (gs: GameState): EreignisEintrag => ereignisEintraege(gs).find((e) => e.teamId === HEIM)!;
const moral = (gs: GameState, id: string) => gs.playerMoraleState!.find((m) => m.playerId === id)!.morale;
const p = (n: number) => `${HEIM}-p${n}`;

function zustellen(nr: EreignisNr, extra: Extra = {}): GameState {
  const gs = spielstand(extra);
  const neu = stelleBriefZu(gs, ctx(gs, extra.spieltag), nr, "team", team(gs));
  if (!neu) throw new Error(`${nr} hatte keinen Anlass`);
  return neu;
}
const keinAnlass = (nr: EreignisNr, extra: Extra) => {
  const gs = spielstand(extra);
  return stelleBriefZu(gs, ctx(gs, extra.spieltag), nr, "team", team(gs));
};

/**
 * Jede Antwort wirkt wie angekuendigt: die Buchung entspricht der gespeicherten Wirkung, das Geld geht auf (Kasse = Ereignisbuch).
 */
function pruefeAlleAntworten(gs: GameState, ids: string[]) {
  const e = brief(gs);
  expect(e.optionen!.map((o) => o.id)).toEqual(ids);
  expect(ids).toContain(e.standardOptionId);
  for (const id of ids) {
    const antwort = beantworteEreignis(gs, { eintragId: e.id, optionId: id, von: "mensch", saveId: "s" });
    expect(antwort.ok, `${e.katalogNr} ${id}`).toBe(true);
    const nach = antwort.gameState;
    const wirkung = brief(nach).antwort!.wirkung;
    const kosten = wirkung.reduce((s, f) => s + (f.art === "kasse" ? f.betrag : 0), 0);
    expect(team(nach).cash).toBeCloseTo(team(gs).cash - kosten, 5);
    expect(ereignisKasseJeTeam(nach).get(HEIM) ?? 0).toBeCloseTo(-kosten, 5);
    const moralSoll = new Map<string, number>();
    for (const f of wirkung) if (f.art === "moral") for (const s of f.spielerIds) moralSoll.set(s, (moralSoll.get(s) ?? 0) + f.punkte);
    for (const [s, delta] of moralSoll) expect(moral(nach, s), `${id} ${s}`).toBeCloseTo(moral(gs, s) + delta, 5);
    const vertrauen = wirkung.reduce((s, f) => s + (f.art === "vertrauen" ? f.punkte : 0), 0);
    expect(nach.seasonState.boardConfidence![HEIM]!.value).toBeCloseTo(gs.seasonState.boardConfidence![HEIM]!.value + vertrauen, 5);
    for (const f of wirkung) {
      if (f.art === "beziehung") for (const paar of f.paare) expect(eintragVon(nach.seasonState.spielerBeziehungen, paar.a, paar.b)!.laufend).toBeCloseTo(paar.punkte, 5);
      if (f.art === "kapitaen") expect(nach.teamCaptains!.find((k) => k.teamId === HEIM)!.playerId).toBe(f.spielerId);
      if (f.art === "wette") expect(brief(nach).wette!.status).toBe("offen");
      if (f.art === "training") for (const s of f.spielerIds) expect(nach.players.find((x) => x.id === s)!.trainingMode).toBe(f.modus);
      if (f.art === "zustand") {
        const g = (x: GameState) => x.seasonState.teamFacilities![HEIM]!.facilities[f.facilityId]!.conditionPct!;
        expect(g(nach)).toBeCloseTo(Math.max(0, Math.min(100, g(gs) + f.punkte)), 5);
        const haus = nach.seasonState.teamFacilities![HEIM]!.facilities[f.facilityId]!;
        expect(haus.enabled).toBe(!f.sperren);
      }
    }
    if (wirkung.some((f) => f.art === "fans")) expect(nach.seasonState.arena?.[HEIM]).toBeDefined();
  }
}

describe("Team-Ereignisse: die ersten acht", () => {
  it("T01 Platzhirsch: zwei derselben Klasse unter den besten drei", () => {
    const gs = zustellen("T01");
    pruefeAlleAntworten(gs, ["kapitaen", "rivale", "aussprache", "laufen"]);
    const nach = beantworteEreignis(gs, { eintragId: brief(gs).id, optionId: "kapitaen", von: "mensch", saveId: "s" }).gameState;
    expect(moral(nach, p(1))).toBeGreaterThan(60);
    expect(moral(nach, p(2))).toBeLessThan(60);
    // Die Diva nimmt es schwerer als der Stammwert.
    expect(moral(nach, p(2))).toBeLessThanOrEqual(50);
    expect(keinAnlass("T01", { klassen: { p1: "A", p2: "B" } })).toBeNull();
  });

  it("T02 Streit: Bankspieler gegen Stammspieler derselben Klasse", () => {
    const gs = zustellen("T02", { bank: [p(2)] });
    pruefeAlleAntworten(gs, ["schlichten", "bank", "stamm", "ansage", "laufen"]);
    expect(brief(gs).spielerId).toBe(p(2));
    expect(keinAnlass("T02", {})).toBeNull();
  });

  it("T10 Kapitaen in der Kritik: vier Niederlagen und Formtief, der Wechsel nimmt den echten Weg", () => {
    const lage = { niederlagen: [5, 6, 7, 8], form: { [p(1)]: 20 } };
    const gs = zustellen("T10", lage);
    pruefeAlleAntworten(gs, ["stuetzen", "vize", "abstimmen", "schweigen"]);
    const nach = beantworteEreignis(gs, { eintragId: brief(gs).id, optionId: "vize", von: "mensch", saveId: "s" }).gameState;
    const record = nach.teamCaptains!.find((k) => k.teamId === HEIM)!;
    expect(record.playerId).toBe(p(4));
    expect(record.wechsel?.vonPlayerId).toBe(p(1));
    expect(keinAnlass("T10", { ...lage, niederlagen: [6, 7, 8] })).toBeNull();
    expect(keinAnlass("T10", { ...lage, form: { [p(1)]: 60 } })).toBeNull();
  });

  it("T10: die Kabine stimmt fuer den, hinter dem sie steht", () => {
    let gs = spielstand({ niederlagen: [5, 6, 7, 8], form: { [p(1)]: 20 } });
    let beziehungen = gs.seasonState.spielerBeziehungen!;
    for (const wer of [p(2), p(3), p(5), p(6)]) beziehungen = bucheBeziehungPaar(beziehungen, wer, p(4), { laufend: 40 }, { laufend: 40 });
    gs = { ...gs, seasonState: { ...gs.seasonState, spielerBeziehungen: beziehungen } };
    const neu = stelleBriefZu(gs, ctx(gs), "T10", "team", team(gs))!;
    const abstimmen = brief(neu).optionen!.find((o) => o.id === "abstimmen")!;
    expect(abstimmen.detail).toContain(`${HEIM} Spieler 4`);
    expect(abstimmen.folgen).toEqual([expect.objectContaining({ art: "kapitaen", spielerId: p(4) })]);
  });

  it("T12 Zeichen an den Vorstand: Zusage wird nach dem Spieltag abgerechnet", () => {
    const gs = zustellen("T12");
    pruefeAlleAntworten(gs, ["zusagen", "ehrlich", "schweigen"]);
    const zugesagt = beantworteEreignis(gs, { eintragId: brief(gs).id, optionId: "zusagen", von: "mensch", saveId: "s" }).gameState;
    expect(brief(zugesagt).wette).toMatchObject({ art: "rang", zielRang: 1, bisSpieltag: 15, status: "offen" });
    const gebrochen = ereignisseNachSpieltag(zugesagt, { saveId: "s", gewertet: 15, naechster: null });
    expect(brief(gebrochen).wette!.status).toBe("gebrochen");
    expect(ereignisVertrauenPunkte(gebrochen, HEIM)).toBeCloseTo(0.2 - 0.5, 5);
    expect(gebrochen.seasonState.boardConfidence![HEIM]!.value).toBeCloseTo(5 + 0.2 - 0.5, 5);
    const vorn: GameState = { ...zugesagt, seasonState: { ...zugesagt.seasonState, standings: { [HEIM]: { points: 99 }, [GEGNER]: { points: 1 } } } } as unknown as GameState;
    const gehalten = ereignisseNachSpieltag(vorn, { saveId: "s", gewertet: 15, naechster: null });
    expect(brief(gehalten).wette!.status).toBe("gehalten");
    expect(ereignisVertrauenPunkte(gehalten, HEIM)).toBeCloseTo(0.4, 5);
    expect(keinAnlass("T12", { rang: 1 })).toBeNull();
  });

  it("T17 Fan-Protest: vier Niederlagen in Folge", () => {
    const gs = zustellen("T17", { niederlagen: [5, 6, 7, 8] });
    pruefeAlleAntworten(gs, ["freikarten", "kapitaen", "aussitzen"]);
    expect(keinAnlass("T17", { niederlagen: [8] })).toBeNull();
  });

  it("T18 Liebling verkauft: Ersatz versprechen, halten oder brechen", () => {
    const gs = zustellen("T18", { verkauft: "weg-1" });
    pruefeAlleAntworten(gs, ["ersatz", "geste", "schweigen"]);
    const zugesagt = beantworteEreignis(gs, { eintragId: brief(gs).id, optionId: "ersatz", von: "mensch", saveId: "s" }).gameState;
    const bis = brief(zugesagt).wette!.bisSpieltag;
    expect(bis).toBe(11);
    const fans = (x: GameState) => x.seasonState.arena![HEIM]!.fanbasis;
    const gebrochen = ereignisseNachSpieltag(zugesagt, { saveId: "s", gewertet: bis, naechster: null });
    expect(brief(gebrochen).wette!.status).toBe("gebrochen");
    expect(fans(gebrochen)).toBeLessThan(fans(zugesagt));
    const min = brief(zugesagt).wette!.minStaerke!;
    expect(min).toBe(94);
    expect(brief(gs).optionen![0]!.detail).toContain(`mindestens Stärke ${min}`);
    const gekauft = (rating: number): GameState => ({
      ...zugesagt,
      players: [...zugesagt.players, { id: "neu-1", name: "Neu", rating, marketValue: 5, traitsPositive: [], traitsNegative: [] } as never],
      transferHistory: [...zugesagt.transferHistory, { id: "k1", playerId: "neu-1", seasonId: "season-1", transferType: "buy", toTeamId: HEIM } as never],
    });
    // Ein schwacher Neuzugang erfuellt das Versprechen nicht.
    expect(brief(ereignisseNachSpieltag(gekauft(min - 1), { saveId: "s", gewertet: bis, naechster: null })).wette!.status).toBe("gebrochen");
    const mitKauf = gekauft(min);
    const gehalten = ereignisseNachSpieltag(mitKauf, { saveId: "s", gewertet: 9, naechster: null });
    expect(brief(gehalten).wette!.status).toBe("gehalten");
    expect(fans(gehalten)).toBe(fans(zugesagt));
    expect(keinAnlass("T18", {})).toBeNull();
  });

  it("T19 Derby-Woche: nur gegen den Erzrivalen", () => {
    const gs = zustellen("T19");
    pruefeAlleAntworten(gs, ["marsch", "normal", "schweigen"]);
    const ohne = spielstand();
    const freundlich: GameState = { ...ohne, seasonState: { ...ohne.seasonState, schedule: [] } };
    expect(stelleBriefZu(freundlich, ctx(freundlich), "T19", "team", team(freundlich))).toBeNull();
  });

  it("T29 Kapitaen faellt aus: nur bei mindestens drei Spieltagen oder Verkauf", () => {
    const gs = zustellen("T29", { verletzt: [{ id: p(1), bis: TAGE[AM + 2]! }] });
    pruefeAlleAntworten(gs, ["vize", "wahl", "kandidat", "offen"]);
    expect(keinAnlass("T29", { verletzt: [{ id: p(1), bis: TAGE[AM]! }] })).toBeNull();
    expect(keinAnlass("T29", {})).toBeNull();
    // Schon gewechselt: kein zweiter Wechsel, also kein Brief.
    const einmal = spielstand({ verletzt: [{ id: p(1), bis: TAGE[AM + 2]! }] });
    const gewechselt: GameState = { ...einmal, teamCaptains: [{ ...einmal.teamCaptains![0]!, wechsel: { matchdayId: TAGE[3]!, vonPlayerId: p(5), vonPlayerName: "x", anzahlGebuchtBeimWechsel: 3 } }] };
    expect(stelleBriefZu(gewechselt, ctx(gewechselt), "T29", "team", team(gewechselt))).toBeNull();
  });
});

describe("Team-Ereignisse: Mannschaftsfahrt, Takt und KI", () => {
  it("T06 Mannschaftsfahrt beendet den schlimmsten offenen Streit", () => {
    let gs = spielstand({ spieltag: 11 });
    const beziehungen = bucheBeziehungPaar(gs.seasonState.spielerBeziehungen, p(5), p(6), { laufend: -25 }, { laufend: -15 });
    gs = {
      ...gs,
      playerMoraleState: gs.playerMoraleState!.map((m) => ({ ...m, morale: 35 })),
      seasonState: { ...gs.seasonState, spielerBeziehungen: beziehungen },
    };
    const neu = stelleBriefZu(gs, ctx(gs, 11), "T06", "team", team(gs))!;
    const nach = beantworteEreignis(neu, { eintragId: brief(neu).id, optionId: "fahrt", von: "mensch", saveId: "s" }).gameState;
    const danach = [p(5), p(6)] as const;
    expect(beziehungsWert(eintragVon(nach.seasonState.spielerBeziehungen, danach[0], danach[1]))).toBeGreaterThanOrEqual(-10);
    expect(offenerStreit(nach, [{ id: p(5), name: "a" }, { id: p(6), name: "b" }])).toBeNull();
  });

  it("ohne Antwort ist nie die beste Wahl: es gibt immer eine bessere Antwort ohne Geld", () => {
    const faelle: [EreignisNr, Extra][] = [
      ["T01", {}], ["T02", { bank: [p(2)] }], ["T10", { niederlagen: [5, 6, 7, 8], form: { [p(1)]: 20 } }], ["T12", {}],
      ["T17", { niederlagen: [5, 6, 7, 8] }], ["T18", { verkauft: "weg-1" }], ["T19", {}], ["T29", { verletzt: [{ id: p(1), bis: TAGE[AM + 2]! }] }],
    ];
    const wert = (folgen: EreignisFolge[]) =>
      folgen.reduce((s, f) => {
        if (f.art === "fans") return s + f.prozent;
        if (f.art === "moral") return s + 0.5 * f.punkte * f.spielerIds.length;
        if (f.art === "vertrauen") return s + 10 * f.punkte;
        if (f.art === "beziehung") return s + 0.2 * f.paare.reduce((x, paar) => x + paar.punkte, 0);
        return s;
      }, 0);
    for (const [nr, extra] of faelle) {
      const e = brief(zustellen(nr, extra));
      const standard = e.optionen!.find((o) => o.id === e.standardOptionId)!;
      const besser = e.optionen!.filter((o) => o.id !== standard.id && !o.folgen.some((f) => f.art === "kasse") && wert(o.folgen) > wert(standard.folgen));
      expect(besser.length, nr).toBeGreaterThan(0);
    }
  });

  it("dringende Anlaesse gehen vor, ein schon gehabter Brief kommt nicht wieder, die ruhige Woche wartet", () => {
    const gs = spielstand();
    const fruh = teamKandidaten(ctx(gs, 4), 4);
    expect(fruh.slice(0, 4)).toEqual(["T29", "T18", "T12", "T10"]);
    expect(fruh).not.toContain("T07");
    expect(teamKandidaten(ctx(gs, 6), 4).at(-1)).toBe("T07");
    const gehabt = mitEreignisBuch(gs, [{ teamId: HEIM, seasonId: "season-1", katalogNr: "T01" } as EreignisEintrag]);
    expect(teamKandidaten(ctx(gehabt, 4), 4)).not.toContain("T01");
  });

  it("je Halbserie genau ein Team-Brief, auch mit den neuen Vorlagen", () => {
    let gs = spielstand({ spieltag: 1, niederlagen: [5, 6, 7, 8] });
    for (let tag = 2; tag <= 20; tag += 1) {
      gs = { ...gs, matchdayState: { ...gs.matchdayState, matchdayId: TAGE[tag - 1]! } };
      gs = ereignisseNachSpieltag(gs, { saveId: "s", gewertet: tag - 1, naechster: tag });
    }
    for (const t of TEAMS) {
      const eigene = ereignisEintraege(gs).filter((e) => e.teamId === t && e.platz === "team");
      expect(eigene.map((e) => halbserieVon(e.spieltag, 20)).sort()).toEqual([1, 2]);
    }
  });

  it("KI antwortet sofort; delegierte zahlen nie, versprechen nie und wechseln nie den Kapitaen", () => {
    for (const nr of ["T12", "T18", "T10", "T29"] as const) {
      const extra: Extra = { T12: {}, T18: { verkauft: "weg-1" }, T10: { niederlagen: [5, 6, 7, 8], form: { [p(1)]: 20 } }, T29: { verletzt: [{ id: p(1), bis: TAGE[AM + 2]! }] } }[nr];
      const gs = zustellen(nr, extra);
      const id = teamKiOption(gs, brief(gs), team(gs), true)!;
      const folgen = brief(gs).optionen!.find((o) => o.id === id)!.folgen;
      expect(folgen.some((f) => f.art === "kasse" || f.art === "wette" || f.art === "kapitaen"), nr).toBe(false);
      expect(brief(gs).optionen!.map((o) => o.id)).toContain(teamKiOption(gs, brief(gs), team(gs), false));
    }
  });
});

/** Je Ereignis des zweiten Teils: sein Anlass und die erwarteten Antworten (die letzte Spalte ist die Standardantwort). */
const ZWEITER_TEIL: [EreignisNr, Extra, string[], string][] = [
  ["T03", {}, ["foerdern", "nichts"], "nichts"],
  ["T08", { spieltag: 3, neu: [4, 5, 6] }, ["abend", "kapitaen", "laufen"], "laufen"],
  ["T09", { hart: [2, 4, 5, 6] }, ["nachgeben", "hart", "frei", "schweigen"], "schweigen"],
  ["T11", { vertrauen: 3 }, ["gelesen"], "gelesen"],
  ["T15", { zustand: 40 }, ["reparieren", "flicken", "sperren", "warten"], "warten"],
  ["T20", { fanStart: 10000 }, ["gelesen"], "gelesen"],
  ["T22", { rot: 3, niederlagen: [8] }, ["protest", "sticheln", "schweigen"], "schweigen"],
  ["T23", {}, ["kapitaen", "ersetzen", "aussitzen"], "aussitzen"],
  ["T25", { spieltag: 3, neu: [5] }, ["abend", "kapitaen", "nichts"], "nichts"],
  ["T26", { spieltag: 12, rang: 1 }, ["praemie", "bescheiden", "schweigen"], "schweigen"],
  ["T27", {}, ["name1", "name2", "name3", "abstimmen", "spaeter"], "spaeter"],
  ["T28", { heim: false }, ["sonderzug", "gruss", "nichts"], "nichts"],
  ["T30", {}, ["gelesen"], "gelesen"],
];

/** Der Dieb kommt nur bei manchen Saaten: eine passende Spielstand-Kennung suchen. */
function stelle(nr: EreignisNr, extra: Extra): GameState {
  let gs = spielstand(extra);
  if (nr === "T26") {
    const identitaet = gs.seasonState.teamSeasonObjectives!.map((o) => ({ ...o, targetValue: "Top 5" }));
    gs = { ...gs, seasonState: { ...gs.seasonState, teamSeasonObjectives: identitaet, standings: { [HEIM]: { points: 99 }, [GEGNER]: { points: 1 } } } } as unknown as GameState;
  }
  for (let i = 0; i < 80; i += 1) {
    const neu = stelleBriefZu(gs, { ...ctx(gs, extra.spieltag), saveId: `s${i}` }, nr, "team", team(gs));
    if (neu) return neu;
  }
  throw new Error(`${nr} hatte keinen Anlass`);
}

describe("Team-Ereignisse: zweiter Teil", () => {
  for (const [nr, extra, ids, standard] of ZWEITER_TEIL) {
    it(`${nr} loest aus und jede Antwort wirkt wie angekuendigt`, () => {
      const gs = stelle(nr, extra);
      const e = brief(gs);
      expect(e.katalogNr).toBe(nr);
      expect(e.standardOptionId).toBe(standard);
      // Berichte sind sofort gebucht; bei Briefen wird jede Antwort geprueft.
      if (e.art === "bericht") expect(e.antwort?.optionId).toBe("gelesen");
      else pruefeAlleAntworten(gs, ids);
    });
  }

  it("ohne Anlass kommt nichts", () => {
    for (const [nr, extra] of [["T08", { spieltag: 3, neu: [5] }], ["T09", { hart: [4, 5, 6] }], ["T11", {}], ["T15", { zustand: 90 }], ["T20", { fanStart: 12000 }], ["T22", { rot: 3 }], ["T25", { spieltag: 8, neu: [5] }], ["T26", { spieltag: 12 }], ["T28", {}]] as [EreignisNr, Extra][]) {
      expect(keinAnlass(nr, extra), nr).toBeNull();
    }
  });

  it("ohne Antwort ist auch hier nie die beste Wahl", () => {
    for (const [nr, extra] of ZWEITER_TEIL) {
      const e = brief(stelle(nr, extra));
      // T03: „Nichts tun“ bleibt folgenlos, dafuer hat „Foerdern“ einen Preis. T15: die bessere Antwort ist die Reparatur, und die kostet.
      if (e.art === "bericht" || nr === "T03" || nr === "T15") continue;
      const wert = (folgen: EreignisFolge[]) =>
        folgen.reduce((s, f) => {
          if (f.art === "fans") return s + f.prozent;
          if (f.art === "moral") return s + 0.5 * f.punkte * f.spielerIds.length;
          if (f.art === "vertrauen") return s + 10 * f.punkte;
          if (f.art === "beziehung") return s + 0.2 * f.paare.reduce((x, paar) => x + paar.punkte, 0);
          if (f.art === "zustand") return s + 0.2 * f.punkte;
          return s;
        }, 0);
      const std = e.optionen!.find((o) => o.id === e.standardOptionId)!;
      const besser = e.optionen!.filter((o) => o.id !== std.id && !o.folgen.some((f) => f.art === "kasse") && wert(o.folgen) > wert(std.folgen));
      expect(besser.length, nr).toBeGreaterThan(0);
    }
  });

  it("Berichte nehmen nur den Platz der ruhigen Woche", () => {
    const reihe = teamKandidaten(ctx(spielstand(), 8), 4);
    expect(reihe.slice(-4)).toEqual(["T11", "T20", "T30", "T07"]);
    expect(teamKandidaten(ctx(spielstand(), 4), 4)).not.toContain("T30");
  });

  it("Foerdern und der Einstand haben ihren Preis, Nichtstun bleibt folgenlos", () => {
    for (const [nr, extra, ids] of [["T03", {}, ["foerdern"]], ["T25", { spieltag: 3, neu: [5] }, ["abend", "kapitaen"]]] as [EreignisNr, Extra, string[]][]) {
      const e = brief(stelle(nr, extra));
      for (const id of ids) {
        const folgen = e.optionen!.find((o) => o.id === id)!.folgen;
        expect(folgen.some((f) => (f.art === "kasse" && f.betrag > 0) || (f.art === "moral" && f.punkte < 0)), `${nr} ${id}`).toBe(true);
      }
      expect(e.optionen!.find((o) => o.id === "nichts")!.folgen).toEqual([]);
    }
  });

  it("T22 nur, wenn das eigene Spiel wirklich verloren ging", () => {
    expect(keinAnlass("T22", { rot: 3 })).toBeNull();
  });

  it("T27 Maskottchen: der gewaehlte Name kommt in den Fanbriefen wieder", () => {
    const gs = stelle("T27", {});
    const nach = beantworteEreignis(gs, { eintragId: brief(gs).id, optionId: "name1", von: "mensch", saveId: "s0" }).gameState;
    const tier = brief(gs).optionen![0]!.label;
    const derby = stelleBriefZu(nach, { ...ctx(nach), saveId: "s0" }, "T19", "spieler", team(nach))!;
    expect(ereignisEintraege(derby).find((e) => e.katalogNr === "T19")!.text![0]).toContain(tier);
  });

  it("delegierte stellen den Trainingsplan nie um", () => {
    const gs = stelle("T09", { hart: [2, 4, 5, 6] });
    expect(teamKiOption(gs, brief(gs), team(gs), true)).not.toBe("nachgeben");
    expect(teamKiOption(gs, brief(gs), team(gs), false)).not.toBe("nachgeben");
  });
});
