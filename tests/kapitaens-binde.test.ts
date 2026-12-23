import { afterEach, describe, expect, it, vi } from "vitest";

// Rivale und Gegner: die Beziehungstabelle kennt die Test-Teams nicht, der Spielplan fehlt in der Attrappe.
vi.mock("@/lib/rivalries/team-rivalries", async (orig) => ({
  ...(await orig<typeof import("@/lib/rivalries/team-rivalries")>()),
  getActiveTeamRivalTeamIds: (_g: unknown, teamId: string) => new Set(teamId === "T-H1" ? ["T-K1"] : teamId === "T-K1" ? ["T-H1"] : []),
}));
vi.mock("@/lib/season/mini-dm-pod-schedule", async (orig) => ({
  ...(await orig<typeof import("@/lib/season/mini-dm-pod-schedule")>()),
  getSpieltagsGegnerFuerTeam: (_g: unknown, teamId: string) =>
    teamId === "T-H1"
      ? [
          { disciplineId: "speed-schach", displayName: "Speed-Schach", disciplineSide: "d1", art: "duell", gegnerTeamIds: ["T-K1"] },
          { disciplineId: "hockey", displayName: "Hockey", disciplineSide: "d2", art: "duell", gegnerTeamIds: ["T-K2"] },
        ]
      : [],
}));

import type { GameState } from "@/lib/data/olyDataTypes";
import { buildArenaAufstellung } from "@/lib/foundation/battle-arena/arena-aufstellung-adapter";
import { rechneArenaWert } from "@/lib/foundation/battle-arena/arena-wert-rechnung";
import {
  aktualisiereKapitaensDatensaetze,
  kapitaensBindeFuer,
  kapitaensHaerteFaktor,
  kapitaensStrahlkraft,
  kapitaensVorschlag,
  kapitaensVorstandsDaempfung,
} from "@/lib/morale/kapitaens-binde";
import { stempleKapitaenVerletztNeuesSpiel } from "@/lib/resolve/kapitaen-verletzt";
import { kapitaensFormFaktor, kapitaensFormFuer, kapitaensFormSeite, kapitaensKarteAusAuswahl, kapitaensMomentFuer } from "@/lib/morale/kapitaens-form";
import { kapitaensMoralUrsachen } from "@/lib/morale/player-morale-service";
import { setTeamCaptain } from "@/lib/morale/team-captain-service";

import { kapitaensStand } from "./kapitaens-hilfe";
import { mitSpieltag } from "./ausruestung-hilfe";

afterEach(() => {
  delete process.env.OLY_KAPITAENS_PROFIL;
});

function mitAufstellung(g: GameState, d1: string[], karte?: { farbe: "blue" | "yellow"; wert: number }): GameState {
  const md = "s1-md-1";
  return {
    ...g,
    disciplines: [
      { id: "speed-schach", name: "Speed-Schach", category: "mental" },
      { id: "hockey", name: "Hockey", category: "power" },
    ],
    seasonState: {
      ...g.seasonState,
      formCards: karte ? [{ id: "c1", saveId: "sv", seasonId: "s1", teamId: "T-H1", playerId: "p-vision", playerName: "Vision", cardColor: karte.farbe, cardValue: karte.wert, createdAt: "x" }] : [],
      formCardPlans: [],
      lineupDrafts: [
        {
          lineupId: "l1",
          saveId: "sv",
          seasonId: "s1",
          matchdayId: md,
          teamId: "T-H1",
          status: "draft",
          modifiers: karte ? { d1: { primaryFormCardId: "c1" } } : undefined,
          entries: d1.map((pid, i) => ({ disciplineId: "speed-schach", disciplineSide: "d1", slotIndex: i, playerId: pid, activePlayerId: `r-${pid}`, isCaptain: false })),
        },
      ],
    },
  } as unknown as GameState;
}

describe("Kapitaens-Binde: Mensch und KI waehlen mit derselben Funktion", () => {
  it("Vorschlag: hoechste gewichtete Summe als Kapitaen, Vize ergaenzt das Profil; ohne Ernennung traegt der Vorschlag die Binde", () => {
    const g = kapitaensStand();
    const v = kapitaensVorschlag(g, "T-H1")!;
    expect(["Vision", "Seraphene", "Flimmera"]).toContain(v.kapitaen.name);
    expect(v.vize).not.toBeNull();
    expect(v.vize!.id).not.toBe(v.kapitaen.id);
    const binde = kapitaensBindeFuer(g, "T-H1")!;
    expect(binde.vorschlag).toBe(true);
    expect(binde.kapitaen.id).toBe(v.kapitaen.id);
  });

  it("am laufenden Spieltag verletzt: die Binde bleibt; aus einem frueheren Spieltag verletzt: sie wechselt", () => {
    const g = kapitaensStand();
    const erster = kapitaensVorschlag(g, "T-H1")!.kapitaen;
    const md = g.season.matchdayIds[0]!;
    const verletzt = (seit: string, stand: GameState): GameState =>
      ({
        ...stand,
        seasonState: {
          ...stand.seasonState,
          playerAvailabilityState: [{ playerId: erster.id, teamId: "T-H1", injuryStatus: "injured", injuredAtSeasonId: stand.season.id, injuredAtMatchdayId: seit }],
        },
      }) as unknown as GameState;
    expect(kapitaensVorschlag(verletzt(md, g), "T-H1")!.kapitaen.id).toBe(erster.id);
    // Spieltag 1 gebucht: die Verletzung von dort zaehlt am Spieltag 2 wie bisher.
    const spaeter = { ...g, seasonState: { ...g.seasonState, matchdayResults: [{ id: "mr", saveId: "sv", seasonId: g.season.id, matchdayId: md, status: "preview_applied" }] } } as unknown as GameState;
    expect(kapitaensVorschlag(verletzt(md, spaeter), "T-H1")!.kapitaen.id).not.toBe(erster.id);
  });

  it("Regel alt: keine Binde, Wirkorte neutral", () => {
    const g = kapitaensStand({ regel: "alt" });
    expect(kapitaensBindeFuer(g, "T-H1")).toBeNull();
    expect(kapitaensHaerteFaktor(g, "T-H1")).toBe(1);
    expect(kapitaensVorstandsDaempfung(g, "T-H1")).toBeNull();
    expect(kapitaensStrahlkraft(g, "T-H1")).toBeNull();
  });

  it("Server-Nachfuehrung: jedes Team bekommt einen Datensatz mit Schnappschuss; idempotent", () => {
    const g = aktualisiereKapitaensDatensaetze(kapitaensStand());
    const h1 = g.teamCaptains!.find((r) => r.teamId === "T-H1")!;
    const k1 = g.teamCaptains!.find((r) => r.teamId === "T-K1")!;
    expect(h1.source).toBe("auto_vorschlag");
    expect(h1.profilStand?.kapitaen).toBeTruthy();
    expect(k1.vizePlayerId).toBeTruthy();
    expect(aktualisiereKapitaensDatensaetze(g)).toBe(g);
  });

  it("Wirkorte lesen das Profil: Vorstand 0,4 je Stufe, Strahlkraft 1 je Stufe, Haerte 1,5 % je Stufe", () => {
    const g = setTeamCaptain(kapitaensStand(), "T-H1", "p-devlish");
    const binde = kapitaensBindeFuer(g, "T-H1")!;
    expect(binde.traeger.name).toBe("Devlish");
    expect(kapitaensVorstandsDaempfung(g, "T-H1")).toBeCloseTo(binde.profil.stufen.vorstand * 0.4, 1);
    expect(kapitaensStrahlkraft(g, "T-H1")!.punkte).toBeCloseTo(binde.profil.stufen.strahl, 1);
    expect(kapitaensHaerteFaktor(g, "T-H1")).toBeCloseTo(1 - binde.profil.stufen.haerte * 0.015, 6);
    expect(binde.profil.stufen.haerte).toBeGreaterThan(2);
  });
});

describe("Vize und Wechsel", () => {
  it("Vize uebernimmt mit eigenem Profil, solange der Kapitaen verletzt ist", () => {
    let g = setTeamCaptain(kapitaensStand(), "T-H1", "p-vision");
    g = setTeamCaptain(g, "T-H1", "p-flimmera", { rolle: "vize" });
    expect(kapitaensBindeFuer(g, "T-H1")!.traeger.name).toBe("Vision");
    expect(kapitaensBindeFuer(g, "T-H1")!.profil.wirkungen.find((w) => w.key === "rueckhalt")!.teile.some((t) => t.quelle === "vize")).toBe(true);
    const verletzt = {
      ...g,
      seasonState: {
        ...g.seasonState,
        playerAvailabilityState: [{ playerId: "p-vision", teamId: "T-H1", seasonId: "s1", injuryStatus: "injured", injuredAtMatchdayId: "s1-md-1", injuryUntilMatchday: "s1-md-3", fatigue: 0 }],
      },
    } as unknown as GameState;
    const binde = kapitaensBindeFuer(verletzt, "T-H1", "s1-md-2");
    expect(binde?.vertretung).toBe(true);
    expect(binde!.traeger.name).toBe("Flimmera");
    expect(binde!.profil.wirkungen.every((w) => w.teile.every((t) => t.quelle !== "vize"))).toBe(true);
  });

  it("Vize uebernimmt, wenn der Kapitaen das Team verlassen hat", () => {
    let g = setTeamCaptain(kapitaensStand(), "T-H1", "p-vision");
    g = setTeamCaptain(g, "T-H1", "p-seraphene", { rolle: "vize" });
    const weg = { ...g, rosters: g.rosters.filter((r) => r.playerId !== "p-vision") } as GameState;
    const binde = kapitaensBindeFuer(weg, "T-H1")!;
    expect(binde.vertretung).toBe(true);
    expect(binde.traeger.name).toBe("Seraphene");
  });

  it("vor dem ersten Spieltag frei; danach EIN Wechsel mit Moralpreis, der zweite wird abgelehnt", () => {
    let g = setTeamCaptain(kapitaensStand(), "T-H1", "p-vision");
    g = setTeamCaptain(g, "T-H1", "p-seraphene");
    expect(g.teamCaptains!.find((r) => r.teamId === "T-H1")!.wechsel ?? null).toBeNull();
    g = mitSpieltag(g, "s1-md-1", { "T-H1": [2, 0], "T-K1": [0, 2] });
    g = { ...g, seasonState: { ...g.seasonState, matchdayResults: g.seasonState.matchdayResults!.map((r) => ({ ...r, status: "preview_applied" })) } } as GameState;
    g = setTeamCaptain(g, "T-H1", "p-vision");
    const rec = g.teamCaptains!.find((r) => r.teamId === "T-H1")!;
    expect(rec.wechsel).toMatchObject({ vonPlayerId: "p-seraphene", matchdayId: "s1-md-2" });
    expect(() => setTeamCaptain(g, "T-H1", "p-flimmera")).toThrow(/schon einmal gewechselt/);
    // Moralpreis: ganzer Kader −3 (Unruhe), am Wechsel-Spieltag wirkt der Neue halb
    const unruhe = kapitaensMoralUrsachen(g, "p-runo", "T-H1").find((r) => r.reasonId === "kapitaen_wechsel_unruhe");
    expect(unruhe?.valueDelta).toBe(-3);
    const binde = kapitaensBindeFuer(g, "T-H1", "s1-md-2")!;
    expect(binde.halb).toBe(true);
    expect(binde.profil.stufen.plan).toBeLessThanOrEqual(2.5);
  });
});

describe("Form im Formkanal: gezeigt = gebucht", () => {
  it("Rivalen-Duell: Nervenstaerke fuer alle Aufgestellten, voll mit dem Traeger auf dem Platz, halb ohne", () => {
    const g0 = setTeamCaptain(kapitaensStand(), "T-H1", "p-vision");
    const mit = mitAufstellung(g0, ["p-vision", "p-runo", "p-devlish"]);
    const seite = kapitaensFormSeite(mit, "T-H1", "s1-md-1", "speed-schach", "d1")!;
    expect(seite.rivale).toBe(true);
    expect(seite.kapitaenAufgestellt).toBe(true);
    const nerven = kapitaensBindeFuer(mit, "T-H1", "s1-md-1")!.profil.stufen.nerven * 0.3 * kapitaensFormFaktor("speed-schach");
    expect(seite.jeSpieler.get("p-runo")!.nerven).toBe(Math.round(nerven * 10) / 10);
    const ohne = mitAufstellung(g0, ["p-runo", "p-devlish"]);
    expect(kapitaensFormSeite(ohne, "T-H1", "s1-md-1", "speed-schach", "d1")!.jeSpieler.get("p-runo")!.nerven).toBe(Math.round((nerven / 2) * 10) / 10);
  });

  it("verletzt ohne fitten Vize: in neuen Spielen keine Form, in laufenden weiter halb", () => {
    let g = setTeamCaptain(kapitaensStand(), "T-H1", "p-vision");
    g = { ...g, teamCaptains: g.teamCaptains!.map((r) => (r.teamId === "T-H1" ? { ...r, vizePlayerId: null, vizePlayerName: null } : r)) };
    const verletzt = (stand: GameState): GameState =>
      ({
        ...stand,
        seasonState: {
          ...stand.seasonState,
          playerAvailabilityState: [{ playerId: "p-vision", teamId: "T-H1", seasonId: "s1", injuryStatus: "injured", injuredAtMatchdayId: "s1-md-1", injuryUntilMatchday: "s1-md-3", fatigue: 0 }],
        },
      }) as unknown as GameState;
    const aufstellung = (stand: GameState): GameState => {
      const a = mitAufstellung(stand, ["p-runo", "p-devlish"]);
      return { ...a, seasonState: { ...a.seasonState, lineupDrafts: a.seasonState.lineupDrafts!.map((d) => ({ ...d, matchdayId: "s1-md-2" })) } } as GameState;
    };
    const alt = kapitaensFormSeite(aufstellung(verletzt(g)), "T-H1", "s1-md-2", "speed-schach", "d1")!;
    expect(alt.binde.traeger.name).toBe("Vision");
    expect(alt.binde.traegerFit).toBe(false);
    expect(alt.faktor).toBe(0.5);
    const neuesSpiel = stempleKapitaenVerletztNeuesSpiel({ ...g, seasonState: { ...g.seasonState, seasonId: "s1" } } as GameState);
    const neu = kapitaensFormSeite(aufstellung(verletzt(neuesSpiel)), "T-H1", "s1-md-2", "speed-schach", "d1")!;
    expect(neu.faktor).toBe(0);
    expect([...neu.jeSpieler.values()].every((e) => e.summe === 0)).toBe(true);
  });

  it("Kapitaens-Karte nur fuer Farbtraeger, Disziplin-Faktor, Deckel +3,0 je Spieler", () => {
    const g0 = setTeamCaptain(kapitaensStand(), "T-H1", "p-vision");
    const mit = mitAufstellung(g0, ["p-vision", "p-runo"], { farbe: "blue", wert: 4 });
    const seite = kapitaensFormSeite(mit, "T-H1", "s1-md-1", "speed-schach", "d1")!;
    expect(seite.karte).toMatchObject({ side: "d1", farbe: "blue" });
    const vision = seite.jeSpieler.get("p-vision")!;
    const runo = seite.jeSpieler.get("p-runo")!;
    expect(vision.farbtraeger).toBe(true);
    expect(runo.plan).toBe(0);
    // Vision: Spielplan 5 x 0,4 und Nerven 5 x 0,3, je mal Disziplin-Faktor; ueber +3,0 gedeckelt.
    const f = kapitaensFormFaktor("speed-schach");
    const roh = Math.round(2 * f * 10) / 10 + Math.round(1.5 * f * 10) / 10;
    expect(vision.roh).toBeCloseTo(roh, 6);
    expect(vision.summe).toBe(Math.min(3, Math.round(roh * 10) / 10));
    expect(vision.gedeckelt).toBe(roh > 3);
    expect(kapitaensMomentFuer(mit, "T-H1", "s1-md-1", "speed-schach", "d1")?.art).toBe("nerven");
  });

  it("Adapter bucht genau kapitaensFormFuer (Formkanal), die Wert-Aufschluesselung zeigt dieselbe Zahl", () => {
    const g0 = setTeamCaptain(kapitaensStand(), "T-H1", "p-vision");
    const mit = mitAufstellung(g0, ["p-vision", "p-runo"], { farbe: "blue", wert: 4 });
    const a = buildArenaAufstellung(mit, "T-H1", "s1-md-1");
    const kap = kapitaensFormFuer(mit, "T-H1", "s1-md-1", "speed-schach", "d1", "p-runo");
    expect(kap).not.toBe(0);
    // Ohne Profil (Regel alt) bleibt nur der Kartenanteil: die Differenz ist genau der Kapitaens-Anteil.
    const ohneProfil = buildArenaAufstellung({ ...mit, seasonState: { ...mit.seasonState, kapitaensProfil: { seasonId: "s1", regel: "alt" } } } as GameState, "T-H1", "s1-md-1");
    expect(a["Runo"]!.form! - ohneProfil["Runo"]!.form!).toBeCloseTo(kap, 6);
    expect(a["Vision"]!.form! - ohneProfil["Vision"]!.form!).toBeCloseTo(kapitaensFormFuer(mit, "T-H1", "s1-md-1", "speed-schach", "d1", "p-vision"), 6);
    const w = rechneArenaWert({ disciplineId: "speed-schach", basis: 60, saisonKapitaen: kap });
    expect(w.schritte.find((s) => s.art === "saisonKapitaen")?.delta).toBe(kap);
    expect(w.formkanal).toBe(kap);
  });

  it("Regel alt: Aufstellungseintrag Zeichen fuer Zeichen der alte (kein Kapitaens-Anteil)", () => {
    const g0 = kapitaensStand({ regel: "alt" });
    const mit = mitAufstellung(g0, ["p-vision", "p-runo"]);
    expect(kapitaensFormFuer(mit, "T-H1", "s1-md-1", "speed-schach", "d1", "p-runo")).toBe(0);
    expect(buildArenaAufstellung(mit, "T-H1", "s1-md-1")["Runo"]!.form).toBe(0);
  });

  it("Kapitaens-Karte aus der (ungespeicherten) Kartenwahl der Einsatzliste: erste Pluskarte, D1 vor D2", () => {
    const karten = [
      { id: "a", value: -2, color: "red" },
      { id: "b", value: 4, color: "blue" },
      { id: "c", value: 6, color: "yellow" },
    ];
    expect(kapitaensKarteAusAuswahl({ d1: ["a", null], d2: ["c"] }, karten)).toEqual({ side: "d2", farbe: "yellow", wert: 6 });
    expect(kapitaensKarteAusAuswahl({ d1: ["b"], d2: ["c"] }, karten)).toEqual({ side: "d1", farbe: "blue", wert: 4 });
  });
});
