/**
 * KI_MARKT_LISTE: wen ein Klub anbietet, was er verlangt und ab wann er beim Angebot zusagt (`lib/market/ki-markt-liste.ts`, `ki-markt-annahme.ts`).
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { abloeseFuer } from "@/lib/market/abloese-modell";
import { KI_MARKT, listenAnnahmeAb, listenKaderFrei, listenKaderZiel, listenVerkaufFrei } from "@/lib/market/ki-markt-annahme";
import { kiMarktListeAbschluss, listenWuensche, type ListenKlub, type ListenSpieler } from "@/lib/market/ki-markt-liste";
import { alleTransferlisten, steuertKiTeam } from "@/lib/market/transferliste";
import { stempleAuslandDirektkaufNeuesSpiel } from "@/lib/resolve/ausland-direktkauf";
import { stempleKiMarktListeNeuesSpiel } from "@/lib/resolve/ki-markt-liste";
import { stempleKiFensterPlanNeuesSpiel } from "@/lib/resolve/ki-fenster-plan";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { stempleTransferWechsel } from "@/lib/resolve/transfer-wechsel";
import { stempleZuHabenNeuesSpiel } from "@/lib/resolve/zu-haben";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { stempleTransferlisteRegel } from "@/lib/resolve/transferliste-regel";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { SchattenWeltDaten } from "@/lib/schatten/schatten-typen";

const spieler = (id: string, mw: number, mehr: Partial<ListenSpieler> = {}): ListenSpieler => ({
  activePlayerId: id,
  playerId: id,
  mw,
  gehalt: mw / 10,
  rest: 3,
  entwicklung: false,
  unverkaeuflich: false,
  leistungsRang: null,
  gehaltsRang: 0.5,
  ...mehr,
});

/** Zwoelf Spieler, absteigend nach Marktwert: die ersten sechs sind der Kern. */
const kader = (): ListenSpieler[] => Array.from({ length: 12 }, (_, i) => spieler(`s${String(i).padStart(2, "0")}`, 40 - i * 2));

const klub = (mehr: Partial<ListenKlub> = {}): ListenKlub => ({
  spieler: kader(),
  kasse: 200,
  wunschKader: 12,
  lust: 1,
  ueblichesGehaltJeMw: 0.1,
  luecke: false,
  wunschspielerImBlick: false,
  ...mehr,
});

describe("listenWuensche", () => {
  it("ein zufriedener Klub bietet niemanden an", () => {
    expect(listenWuensche(klub())).toEqual([]);
  });

  it("Klub-Plan: wen er abgeben will, bietet er an", () => {
    const wuensche = listenWuensche(klub({ planAbgeben: new Set(["s09"]) }));
    expect(wuensche.map((w) => [w.playerId, w.grund])).toEqual([["s09", "ersatz"]]);
  });

  it("listet alle Ueberzaehligen, die schwaechsten, mit Preisvorstellung", () => {
    const wuensche = listenWuensche(klub({ wunschKader: 10 }));
    expect(wuensche.map((w) => [w.playerId, w.grund])).toEqual([["s11", "ueberzaehlig"], ["s10", "ueberzaehlig"]]);
    expect(wuensche.every((w) => w.preisAnteil != null)).toBe(true);
  });

  it("unzufrieden: teuer bezahlt und wenig Punkte, auch im Kern; Preis offen beim letzten Vertragsjahr", () => {
    const spielerListe = kader();
    spielerListe[0] = { ...spielerListe[0]!, gehaltsRang: 0.95, leistungsRang: 0.2 };
    spielerListe[9] = { ...spielerListe[9]!, rest: 1 };
    const wuensche = listenWuensche(klub({ spieler: spielerListe }));
    expect(wuensche.find((w) => w.playerId === "s00")?.grund).toBe("leistung");
    expect(wuensche.find((w) => w.playerId === "s09")).toMatchObject({ grund: "letztes-jahr", preisAnteil: null });
  });

  it("weiche Bremse: je weiter, desto staerker muss der Grund sein; wer gern handelt, listet mehr", () => {
    const spielerListe = kader().map((s, i) => (i >= 6 ? { ...s, rest: 1 } : s));
    const neutral = listenWuensche(klub({ spieler: spielerListe }));
    const zocker = listenWuensche(klub({ spieler: spielerListe, lust: 1.3 }));
    const bewahrer = listenWuensche(klub({ spieler: spielerListe, lust: 0.7 }));
    expect(neutral.length).toBe(2);
    expect(zocker.length).toBeGreaterThan(neutral.length);
    expect(bewahrer.length).toBe(0);
  });

  it("Geldnot bringt die wertvollsten ausserhalb des Kerns auf die Liste", () => {
    const wuensche = listenWuensche(klub({ kasse: -10 }));
    expect(wuensche.map((w) => [w.playerId, w.grund])).toEqual([["s07", "geld"], ["s06", "geld"]]);
  });

  it("nie Unverkaeufliche", () => {
    const spielerListe = kader().map((s) => ({ ...s, unverkaeuflich: true }));
    expect(listenWuensche(klub({ spieler: spielerListe, kasse: -10, wunschKader: 8 }))).toEqual([]);
  });
});

function welt() {
  const basis = createFreshSeasonOneGameState();
  const vergeben = new Set(basis.rosters.map((r) => r.playerId));
  const frei = basis.players.filter((p) => !vergeben.has(p.id) && p.marketValue >= 10).slice(0, 20);
  const stamm = SCHATTEN_STAMM[0]!;
  const schattenWelt = {
    teams: [{ id: stamm.id, k: stamm.kontinent, liga: 1, kasse: -5, spieler: frei.map((p) => ({ p: p.id, g: 1, e: 1 })) }],
  } as unknown as SchattenWeltDaten;
  // Ein KI-Klub unserer Liga bekommt 14 Spieler (der frische Spielstand ist noch vor dem Draft).
  const kiTeam = basis.teams.find((t) => steuertKiTeam(basis, t.teamId))!.teamId;
  const rosters = basis.players
    .filter((p) => !vergeben.has(p.id) && !frei.includes(p) && p.marketValue >= 10)
    .slice(0, 14)
    .map((p, i) => ({ id: `r${i}`, teamId: kiTeam, playerId: p.id, contractLength: 3, salary: 2, upkeep: 2 }));
  return { basis: { ...basis, schattenWelt, rosters: [...basis.rosters.filter((r) => r.teamId !== kiTeam), ...rosters] } as GameState, klubId: stamm.id };
}

const neuesSpiel = (gameState: GameState) =>
  stempleKiMarktListeNeuesSpiel(stempleAuslandDirektkaufNeuesSpiel(stempleTransferlisteRegel(stempleVerhandlungRegel(gameState))));

describe("kiMarktListeAbschluss und Annahme", () => {
  it("unsere KI-Klubs und die Auslandsklubs stehen in derselben Liste, mit Grund und Dringlichkeit", () => {
    const { basis, klubId } = welt();
    const nachher = kiMarktListeAbschluss(neuesSpiel(basis));
    const liste = alleTransferlisten(nachher);
    const ausland = liste.filter((e) => e.teamId === klubId);
    expect(ausland.length).toBeGreaterThan(0);
    expect(liste.length).toBeGreaterThan(ausland.length);
    expect(liste.every((e) => e.quelle === "ki" && e.grund && (e.drang ?? 0) > 0)).toBe(true);
    expect(liste.filter((e) => e.teamId !== klubId).every((e) => steuertKiTeam(nachher, e.teamId))).toBe(true);
    expect(kiMarktListeAbschluss(nachher)).toBe(nachher);
  });

  it("ein Fehlkauf bleibt auf der Liste, auch neben den neuen Gruenden", () => {
    const { basis } = welt();
    const gs = neuesSpiel(basis);
    const platz = gs.rosters.find((r) => steuertKiTeam(gs, r.teamId))!;
    const mit = {
      ...gs,
      seasonState: { ...gs.seasonState, kiFehlkaufBuch: { seasonId: gs.season.id, liste: [{ teamId: platz.teamId, playerId: platz.playerId, spieltag: 6, grund: "bank", kaeuferTeamId: null, preis: null }] } },
    } as unknown as GameState;
    const eintraege = alleTransferlisten(kiMarktListeAbschluss(mit)).filter((e) => e.playerId === platz.playerId);
    expect(eintraege.map((e) => e.grund)).toEqual(["fehlkauf"]);
  });

  it("ohne Stempel aendert sich nichts", () => {
    const { basis } = welt();
    const alt = stempleAuslandDirektkaufNeuesSpiel(stempleTransferlisteRegel(stempleVerhandlungRegel(basis)));
    expect(kiMarktListeAbschluss(alt)).toBe(alt);
  });

  it("beim Angebot gibt der Klub nach, je dringender desto mehr, nie ueber seinen Preis hinaus", () => {
    const { basis } = welt();
    const gs = neuesSpiel(basis);
    const platz = gs.rosters.find((r) => steuertKiTeam(gs, r.teamId))!;
    const mit = (drang: number, grund: "geld" | "hoch-im-kurs") =>
      ({
        ...gs,
        rosters: gs.rosters.map((r) => (r.id === platz.id ? { ...r, purchasePrice: undefined } : r)),
        seasonState: { ...gs.seasonState, transferliste: [{ id: "x", teamId: platz.teamId, activePlayerId: platz.id, playerId: platz.playerId, seasonId: gs.season.id, seit: null, quelle: "ki" as const, grund, drang }] },
      }) as GameState;
    const wenig = listenAnnahmeAb(mit(0.4, "geld"), platz.teamId, platz.playerId, 20);
    const dringend = listenAnnahmeAb(mit(0.9, "geld"), platz.teamId, platz.playerId, 20);
    expect(wenig).toBeLessThan(20);
    expect(dringend).toBeLessThan(wenig);
    expect(dringend).toBeGreaterThanOrEqual(20 * 0.65);
    expect(listenAnnahmeAb(mit(0.4, "hoch-im-kurs"), platz.teamId, platz.playerId, 20)).toBe(19);
  });

  it("wen ein KI-Klub selbst anbietet, der verliert keinen Wert durch Ueberzahl; nur Geldnot darf druecken", () => {
    const { basis } = welt();
    const gs = neuesSpiel(basis);
    const team = gs.rosters.find((r) => steuertKiTeam(gs, r.teamId))!.teamId;
    const platz = gs.rosters.filter((r) => r.teamId === team).at(-1)!;
    const sp = gs.players.find((p) => p.id === platz.playerId)!;
    const mit = (grund: "ueberzaehlig" | "geld", drang: number) =>
      ({ ...gs, seasonState: { ...gs.seasonState, transferliste: [{ id: "x", teamId: team, activePlayerId: platz.id, playerId: sp.id, seasonId: gs.season.id, seit: null, quelle: "ki" as const, grund, drang }] } }) as GameState;
    const preis = (g: GameState) => abloeseFuer(g, sp, platz, { ohneStempel: true })!;
    expect(preis(mit("ueberzaehlig", 0.65)).faktoren.abgabedruck).toBe(1);
    expect(preis(mit("geld", 0.8)).faktoren.abgabedruck).toBe(preis(gs).faktoren.abgabedruck);
  });

  it("Obergrenze: aus der Liste geht nur, was den Klub nicht halb leer macht, auch bei zugesagten Verkaeufen", () => {
    const { basis, klubId } = welt();
    const gs = neuesSpiel(basis);
    const team = gs.rosters.find((r) => steuertKiTeam(gs, r.teamId))!.teamId;
    const groesse = gs.rosters.filter((r) => r.teamId === team).length;
    const moeglich = groesse - Math.max(12, Math.ceil(listenKaderZiel(gs, team)) - KI_MARKT.unterZiel);
    const zugesagt = (n: number) =>
      ({
        ...gs,
        seasonState: {
          ...gs.seasonState,
          angebote: gs.rosters.filter((r) => r.teamId === team).slice(0, n).map((r) => ({ seasonId: gs.season.id, verkaeuferTeamId: team, playerId: r.playerId, status: "angenommen" })),
        },
      }) as unknown as GameState;
    expect(listenKaderFrei(gs, team)).toBe(moeglich > 0);
    expect(listenKaderFrei(zugesagt(Math.max(0, moeglich)), team)).toBe(false);
    // Der Auslandsklub wird an seinem Kader in der Welt gemessen.
    expect(listenKaderFrei(gs, klubId)).toBe(20 > Math.max(12, Math.ceil(listenKaderZiel(gs, klubId)) - KI_MARKT.unterZiel));
    // Ohne Eintrag gilt die Obergrenze nicht.
    expect(listenVerkaufFrei(zugesagt(groesse), team, "niemand")).toBe(true);
  });
});

describe("ZU_HABEN: bei Geldnot faellt der Preis je Marktrunde", () => {
  /** Saison 2, Preseason: die Marktwoche steht in `runde` (1 bis 3). */
  function marktwoche(runde: number, zuHaben: boolean) {
    const { basis } = welt();
    let gs = neuesSpiel({
      ...basis,
      gamePhase: "season_active",
      season: { ...basis.season, id: "season-2", name: "Season 2", currentMatchday: 1 },
      matchdayState: { ...basis.matchdayState, matchdayId: basis.season.matchdayIds![0]!, status: "planning" },
      seasonState: { ...basis.seasonState, seasonId: "season-2", matchdayResults: [] },
    } as GameState);
    gs = stempleKiFensterPlanNeuesSpiel(stempleTransferWechsel(stempleSaisonKalenderNeuesSpiel(gs)));
    if (zuHaben) gs = stempleZuHabenNeuesSpiel(gs);
    const woche = kalenderFuer(gs)!.wochen.find((w) => w.art === "preseason" && w.imBlock === 2)!;
    const platz = gs.rosters.find((r) => steuertKiTeam(gs, r.teamId))!;
    return {
      platz,
      gs: {
        ...gs,
        rosters: gs.rosters.map((r) => (r.id === platz.id ? { ...r, purchasePrice: undefined } : r)),
        seasonState: {
          ...gs.seasonState,
          kalender: { seasonId: "season-2", erledigtBis: woche.nr - 1, marktRunde: { wocheNr: woche.nr, runde } },
          transferliste: [{ id: "x", teamId: platz.teamId, activePlayerId: platz.id, playerId: platz.playerId, seasonId: "season-2", seit: null, quelle: "ki" as const, grund: "geld" as const, drang: 1.5 }],
        },
      } as GameState,
    };
  }
  const preis = (runde: number, zuHaben = true, rundeFrueher = false) => {
    const { gs, platz } = marktwoche(runde, zuHaben);
    return listenAnnahmeAb(gs, platz.teamId, platz.playerId, 20, { rundeFrueher });
  };

  it("erste Runde der ausgeschriebene Preis, dann jede Runde weniger, am Deadline Day rund 72 Prozent davon (65 Prozent vom Verkaufswert)", () => {
    expect(preis(1)).toBe(20);
    expect(preis(2)).toBeLessThan(20);
    expect(preis(3)).toBeLessThan(preis(2));
    expect(preis(3)).toBeCloseTo(20 * (1 - KI_MARKT.geldnotFallBisDeadline), 1);
    expect(preis(3, true, true)).toBe(preis(2));
  });

  it("ohne Stempel bleibt die Rechnung wie bisher, in jeder Runde gleich", () => {
    expect(preis(1, false)).toBeLessThan(20);
    expect(preis(3, false)).toBe(preis(1, false));
  });
});
