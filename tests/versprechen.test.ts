/**
 * VERSPRECHEN, DIE ZAEHLEN (26.12., Spur Menschen M8, lib/morale/versprechen.ts): Moral sofort, Bruch doppelt, nur Erfuellbares,
 * Verletzung ist kein Bruch, Vertragsgespraech, Rolle, KI nach Charakter, ohne Stempel aendert sich nichts.
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { ereignisseNachSpieltag } from "@/lib/ereignisse/takt";
import { gibAnsprache, kiAnsprachen, reicheVersprechenNach } from "@/lib/morale/ansprache";
import { ROLLEN_VERSPRECHEN_QUELLE } from "@/lib/market/kaderrolle";
import { einsatzVersprechenFuer } from "@/lib/morale/einsatz-versprechen";
import { buildPlayerDemands } from "@/lib/morale/player-demands-service";
import {
  merkeVertragsGespraech,
  moeglicheVersprechen,
  offeneVersprechenTexte,
  pruefeZusageAngebot,
  versprechenAngebotText,
  versprechenMoralGebucht,
} from "@/lib/morale/versprechen";
import { kiHaeltWort, versprechenAufstellungsZug } from "@/lib/morale/versprechen-kern";

const MD = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);
const stempel = { seasonId: "s1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
const slot = (disciplineId: string, playerCount: number) => ({ disciplineId, displayName: disciplineId, playerCount });

type Opt = {
  teile?: string[];
  moral?: number;
  vertrag?: number;
  verletzt?: boolean;
  delegiert?: boolean;
  /** Spieltage (1-basiert), an denen p1 aufgestellt ist; andere Aufstellungen ohne p1. */
  aufgestellt?: number[];
  gewertetBis?: number;
};

function spielstand(opt: Opt = {}): GameState {
  const kader = [
    ["M", "p1"],
    ["M", "p2"],
    ["M", "p3"],
    ["K", "k1"],
  ] as const;
  const drafts = opt.aufgestellt
    ? Array.from({ length: opt.gewertetBis ?? 3 }, (_, i) => ({
        teamId: "M",
        seasonId: "s1",
        matchdayId: MD[i],
        entries: [{ playerId: opt.aufgestellt!.includes(i + 1) ? "p1" : "p2", activePlayerId: "" }],
      }))
    : [];
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "s1", matchdayIds: MD },
    matchdayState: { matchdayId: "md-4" },
    teams: [
      { teamId: "M", name: "M", humanControlled: true },
      { teamId: "K", name: "K", humanControlled: false },
    ],
    players: kader.map(([, id]) => ({ id, name: id, traitsPositive: [], traitsNegative: [], disciplineRatings: {} })),
    rosters: kader.map(([teamId, playerId]) => ({ id: playerId, teamId, playerId, contractLength: opt.vertrag ?? 1, salary: 1 })),
    playerMoraleState: kader.map(([teamId, playerId]) => ({ teamId, playerId, morale: opt.moral ?? 50, lastUpdatedSeasonId: "s1", reasons: [] })),
    disciplines: [],
    seasonState: {
      seasonId: "s1",
      ereignisse: stempel,
      verhandlungSpieler: stempel,
      menschenRegel: { ...stempel, teile: opt.teile ?? ["gespraech", "versprechen"] },
      teamControlSettings: {
        M: { controlMode: "manual", ownerId: "user_local", ...(opt.delegiert ? { delegation: { stufe: "voll_ki", bereiche: { ereignisse: "ki" } } } : {}) },
        K: { controlMode: "ai" },
      },
      playerAvailabilityState: opt.verletzt ? [{ teamId: "M", playerId: "p1", injuryStatus: "injured" }] : [],
      matchdayResults: [],
      disciplineResults: [],
      lineupDrafts: drafts,
      disciplineSchedule: MD.map((matchdayId) => ({ seasonId: "s1", matchdayId, discipline1: slot("sprint", 2), discipline2: slot("schach", 3) })),
    },
  } as unknown as GameState;
}

const moral = (gs: GameState, playerId: string) => gs.playerMoraleState!.find((m) => m.playerId === playerId)!.morale;
// Am Ende einer Zusage haengt eine kurze Meldung (A6) ohne eigene Zusage an: die letzte Zusage zaehlt.
const zusageVon = (gs: GameState) => ereignisEintraege(gs).filter((e) => e.zusage).at(-1)!.zusage!;

function versprich(gs: GameState, versprechen: string): GameState {
  const e = gibAnsprache(gs, { teamId: "M", playerId: "p1", ton: "loben", versprechen });
  if (!e.ok) throw new Error(e.meldung);
  return e.gameState;
}

const abrechnen = (gs: GameState, gewertet = zusageVon(gs).bisSpieltag) => ereignisseNachSpieltag(gs, { saveId: "s", gewertet, naechster: null });

const mitAufstellung = (gs: GameState, tage: number[]): GameState => ({
  ...gs,
  seasonState: {
    ...gs.seasonState,
    lineupDrafts: tage.map((t) => ({ teamId: "M", seasonId: "s1", matchdayId: MD[t - 1], entries: [{ playerId: "p1", activePlayerId: "" }] })) as never,
  },
});

describe("Versprechen: mehr Einsätze", () => {
  it("Moral sofort, Zusage im Ereignisbuch, Marke in der Einsatzliste", () => {
    const gs = versprich(spielstand(), "einsaetze");
    // Loben (neutral) +3, Versprechen +5.
    expect(moral(gs, "p1")).toBe(58);
    expect(zusageVon(gs)).toMatchObject({ art: "einsaetze", einsaetze: 3, abSpieltag: 4, bisSpieltag: 7, gehalten: 0, gebrochen: -10, status: "offen" });
    expect(gs.seasonState.ansprachen![0]!.versprechen).toBe("einsaetze");
    expect(einsatzVersprechenFuer(gs, "M").get("p1")![0]!.herkunft).toBe("Versprechen aus der Ansprache");
  });

  it("Bruch kostet doppelt, Halten kostet nichts, Verletzung ist kein Bruch", () => {
    const gs = versprich(spielstand(), "einsaetze");
    const gebrochen = abrechnen(gs);
    expect(zusageVon(gebrochen).status).toBe("gebrochen");
    expect(moral(gebrochen, "p1")).toBe(48);

    const gehalten = abrechnen(mitAufstellung(gs, [4, 5, 6]));
    expect(zusageVon(gehalten).status).toBe("gehalten");
    expect(moral(gehalten, "p1")).toBe(58);

    // A6: gebrochen wird als kurze Zeile gemeldet, einmal, ohne Pflicht und ohne zweite Moral.
    const meldungen = ereignisEintraege(gebrochen).filter((e) => e.katalogNr === "ZE1");
    expect(meldungen).toMatchObject([{ titel: "Versprechen gebrochen: p1", pflicht: false, art: "bericht" }]);
    expect(meldungen[0]!.antwort).toBeUndefined();

    const verletzt = abrechnen({ ...gs, seasonState: { ...gs.seasonState, playerAvailabilityState: [{ teamId: "M", playerId: "p1", injuryStatus: "injured" }] as never } });
    expect(zusageVon(verletzt).status).toBe("entfallen");
    expect(moral(verletzt, "p1")).toBe(58);
  });

  it("A6: eine kurze Verletzung laesst die Zusage offen, eine lange nimmt sie mit", () => {
    const gs = versprich(spielstand(), "einsaetze");
    const verletztBis = (matchdayId: string) =>
      ({ ...gs, seasonState: { ...gs.seasonState, playerAvailabilityState: [{ teamId: "M", playerId: "p1", injuryStatus: "injured", injuryUntilMatchday: matchdayId }] as never } }) as GameState;
    expect(zusageVon(abrechnen(verletztBis("md-4"), 4)).status).toBe("offen");
    expect(zusageVon(abrechnen(verletztBis("md-6"), 4)).status).toBe("entfallen");
  });

  it("nur Erfüllbares: verletzt, immer dabei oder schon offen geht nicht und bucht auch keine Ansprache", () => {
    for (const gs of [spielstand({ verletzt: true }), spielstand({ aufgestellt: [1, 2, 3] })]) {
      const e = gibAnsprache(gs, { teamId: "M", playerId: "p1", ton: "loben", versprechen: "einsaetze" });
      expect(e.ok).toBe(false);
    }
    const offen = versprich(spielstand(), "einsaetze");
    expect(pruefeZusageAngebot(offen, { teamId: "M", playerId: "p1", art: "einsaetze" }).ok).toBe(false);
    expect(pruefeZusageAngebot(offen, { teamId: "M", playerId: "p1", art: "rolle" }).ok).toBe(false);
    expect(pruefeZusageAngebot(spielstand(), { teamId: "M", playerId: "k1", art: "einsaetze" }).ok).toBe(false);
    // Spielte selten: einer mehr als zuletzt.
    const selten = pruefeZusageAngebot(spielstand({ aufgestellt: [] }), { teamId: "M", playerId: "p1", art: "einsaetze" });
    expect(selten.ok && selten.plan.einsaetze).toBe(1);
  });

  it("ohne den Teil gibt es keine Versprechen, die Ansprache bleibt", () => {
    const gs = spielstand({ teile: ["gespraech"] });
    expect(gibAnsprache(gs, { teamId: "M", playerId: "p1", ton: "loben", versprechen: "einsaetze" }).ok).toBe(false);
    const ohne = gibAnsprache(gs, { teamId: "M", playerId: "p1", ton: "loben" });
    expect(ohne.ok && ereignisEintraege(ohne.gameState)).toEqual([]);
  });
});

describe("Versprechen: Zeile im Profil", () => {
  it("zur Wahl steht nur Erfüllbares, mit Zusage und Frist, ohne Wirkung", () => {
    const plaene = moeglicheVersprechen(spielstand(), "M", "p1");
    expect(plaene.map((p) => p.art)).toContain("einsaetze");
    expect(versprechenAngebotText(plaene.find((p) => p.art === "einsaetze")!).satz).toBe("3 Einsätze bis Spieltag 7");
    expect(moeglicheVersprechen(spielstand({ vertrag: 3 }), "M", "p1").map((p) => p.art)).not.toContain("vertrag");
    expect(moeglicheVersprechen(spielstand({ verletzt: true }), "M", "p1").map((p) => p.art)).toEqual(["vertrag"]);
    expect(moeglicheVersprechen(spielstand({ teile: ["gespraech"] }), "M", "p1")).toEqual([]);
  });

  it("nach der Ansprache nachgereicht: dasselbe Ergebnis wie zusammen, höchstens einmal, nur an denselben Spieler", () => {
    const gesprochen = gibAnsprache(spielstand(), { teamId: "M", playerId: "p1", ton: "loben" });
    if (!gesprochen.ok) throw new Error(gesprochen.meldung);
    expect(reicheVersprechenNach(gesprochen.gameState, { teamId: "M", playerId: "p2", versprechen: "einsaetze" }).ok).toBe(false);
    expect(reicheVersprechenNach(spielstand(), { teamId: "M", playerId: "p1", versprechen: "einsaetze" }).ok).toBe(false);
    const nach = reicheVersprechenNach(gesprochen.gameState, { teamId: "M", playerId: "p1", versprechen: "einsaetze" });
    if (!nach.ok) throw new Error(nach.meldung);
    const zusammen = versprich(spielstand(), "einsaetze");
    expect(moral(nach.gameState, "p1")).toBe(moral(zusammen, "p1"));
    expect(nach.gameState.seasonState.ansprachen).toEqual(zusammen.seasonState.ansprachen);
    expect(zusageVon(nach.gameState)).toEqual(zusageVon(zusammen));
    expect(versprechenMoralGebucht(nach.gameState, "M", "p1", "einsaetze")).toBe(5);
    expect(offeneVersprechenTexte(nach.gameState, "M", "p1")).toEqual(["0 von 3 Einsätzen bis Spieltag 7"]);
    expect(reicheVersprechenNach(nach.gameState, { teamId: "M", playerId: "p1", versprechen: "vertrag" }).ok).toBe(false);
  });

  it("an der Grenze 100 wird nur gezeigt, was wirklich ankam", () => {
    const gs = versprich(spielstand({ moral: 96 }), "einsaetze");
    expect(moral(gs, "p1")).toBe(100);
    expect(versprechenMoralGebucht(gs, "M", "p1", "einsaetze")).toBe(1);
  });
});

describe("Versprechen: Rolle und Vertragsgespräch", () => {
  it("die Rolle steht am Vertrag und nur einmal in der Einsatzliste", () => {
    // p3 ist nach Staerke-Gleichstand Letzter: die naechsthoehere Rolle gibt es immer.
    const e = gibAnsprache(spielstand(), { teamId: "M", playerId: "p3", ton: "loben", versprechen: "rolle" });
    if (!e.ok) throw new Error(e.meldung);
    const zeile = e.gameState.rosters.find((r) => r.playerId === "p3")!;
    expect(zeile.rollenVersprechen).toBeTruthy();
    expect(zusageVon(e.gameState)).toMatchObject({ art: "rolle", rolle: zeile.rollenVersprechen!.rolle, bisSpieltag: 20, gebrochen: -12 });
    expect(einsatzVersprechenFuer(e.gameState, "M").get("p3")).toHaveLength(1);
  });

  it("eine mitten in der Saison versprochene Rolle bucht keine zweite Forderung, ab der nächsten Saison schon", () => {
    const e = gibAnsprache(spielstand(), { teamId: "M", playerId: "p3", ton: "loben", versprechen: "rolle" });
    if (!e.ok) throw new Error(e.meldung);
    const forderungen = (gs: GameState) => buildPlayerDemands(gs, "p3", "M").filter((d) => d.type === "appearances");
    expect(forderungen(e.gameState)).toEqual([]);
    expect(pruefeZusageAngebot(e.gameState, { teamId: "M", playerId: "p3", art: "rolle" }).ok).toBe(false);
    const naechste = { ...e.gameState, season: { ...e.gameState.season, id: "s2" }, seasonState: { ...e.gameState.seasonState, seasonId: "s2" } };
    expect(forderungen(naechste).map((d) => d.source)).toEqual([ROLLEN_VERSPRECHEN_QUELLE]);
    // Der Bruch bucht genau einmal: nur die Zusage.
    const vorher = moral(e.gameState, "p3");
    expect(moral(abrechnen(e.gameState), "p3")).toBe(vorher - 12);
  });

  it("Gespräch: ein vorgelegtes Angebot oder verlängert hält das Wort, sonst Bruch doppelt, auch für die KI", () => {
    const gs = versprich(spielstand(), "vertrag");
    expect(moral(gs, "p1")).toBe(57);
    expect(zusageVon(gs)).toMatchObject({ art: "vertrag", bisSpieltag: 6, gebrochen: -8 });
    expect(einsatzVersprechenFuer(gs, "M").size).toBe(0);
    // Vor der Frist passiert nichts.
    expect(zusageVon(abrechnen(gs, 5)).status).toBe("offen");
    expect(moral(abrechnen(gs), "p1")).toBe(49);

    // Auch ein KI-Klub, der Wort halten will, braucht das Angebot.
    const wort = { ...gs, seasonState: { ...gs.seasonState, ereignisBuch: { version: 1 as const, eintraege: ereignisEintraege(gs).map((x) => ({ ...x, zusage: { ...x.zusage!, haelt: true } })) } } };
    expect(zusageVon(abrechnen(wort)).status).toBe("gebrochen");

    const gefuehrt = merkeVertragsGespraech(gs, "M", "p1");
    expect(zusageVon(abrechnen(gefuehrt, 4)).status).toBe("gehalten");
    expect(merkeVertragsGespraech(gefuehrt, "M", "p1")).toBe(gefuehrt);

    const event = { eventType: "contract_renewed", seasonId: "s1", teamId: "M", playerId: "p1" };
    const verlaengert = { ...gs, seasonState: { ...gs.seasonState, contractEvents: [event] as never } };
    expect(zusageVon(abrechnen(verlaengert, 4)).status).toBe("gehalten");
  });

  it("über einen laufenden Vertrag kann nichts versprochen werden", () => {
    expect(pruefeZusageAngebot(spielstand({ vertrag: 3 }), { teamId: "M", playerId: "p1", art: "vertrag" }).ok).toBe(false);
  });
});

describe("Versprechen: KI und Aufstellung", () => {
  it("ein KI-Klub verspricht dem Unzufriedenen und hält nach Charakter; nie im Namen eines Menschen", () => {
    const gs = kiAnsprachen(spielstand({ moral: 30, delegiert: true }), { matchdayId: "md-4", auchDelegierte: true, legtAngebotVor: () => true });
    const eintraege = ereignisEintraege(gs);
    expect(eintraege.map((e) => e.teamId)).toEqual(["K"]);
    expect(typeof eintraege[0]!.zusage!.haelt).toBe("boolean");
    expect(eintraege[0]!.text).toBeUndefined();
    expect(ereignisEintraege(kiAnsprachen(spielstand({ moral: 80 }), { matchdayId: "md-4", auchDelegierte: false, legtAngebotVor: () => true }))).toEqual([]);
  });

  it("wer Wort hält, sagt ein Vertragsgespräch nur zu, wenn auch ein Angebot folgt; der Wortbrüchige sagt es trotzdem zu", () => {
    const artOhneAngebot = (haelt: boolean) => {
      // Der Charakter hängt an Klub und Spieler: einen Spieler mit dem gesuchten Wort nehmen.
      const spielerId = Array.from({ length: 200 }, (_, i) => `k${i}`).find((id) => kiHaeltWort(spielstand(), "K", id) === haelt)!;
      const gs = JSON.parse(JSON.stringify(spielstand({ moral: 30 })).replaceAll('"k1"', `"${spielerId}"`)) as GameState;
      return zusageVon(kiAnsprachen(gs, { matchdayId: "md-4", auchDelegierte: false, legtAngebotVor: () => false }));
    };
    expect(artOhneAngebot(true)).toMatchObject({ haelt: true, art: "einsaetze" });
    expect(artOhneAngebot(false)).toMatchObject({ haelt: false, art: "vertrag" });
  });

  it("Stempel kiVertragsMass: auch der Wortbrüchige sagt ein Vertragsgespräch nur mit Angebot zu, und er bricht es selten", () => {
    const neu = (gs: GameState) => ({ ...gs, seasonState: { ...gs.seasonState, kiVertragsMass: stempel } }) as GameState;
    const ohne = zusageVon(kiAnsprachen(neu(spielstand({ moral: 30 })), { matchdayId: "md-4", auchDelegierte: false, legtAngebotVor: () => false }));
    expect(ohne.art).toBe("einsaetze");
    const mit = zusageVon(kiAnsprachen(neu(spielstand({ moral: 30 })), { matchdayId: "md-4", auchDelegierte: false, legtAngebotVor: () => true }));
    expect(mit.art).toBe("vertrag");
    const halten = (regel: GameState) => Array.from({ length: 400 }, (_, i) => kiHaeltWort(regel, "K", `k${i}`, "vertrag")).filter(Boolean).length / 400;
    expect(halten(neu(spielstand()))).toBeGreaterThan(0.85);
    expect(halten(spielstand())).toBeLessThan(0.8);
  });

  it("die automatische Aufstellung zieht den Versprochenen vor, außer der Klub bricht sein Wort", () => {
    const gs = versprich(spielstand(), "einsaetze");
    expect(versprechenAufstellungsZug(gs, "M", "p1", "sprint", "md-4")).toBeGreaterThan(10);
    expect(versprechenAufstellungsZug(gs, "M", "p2", "sprint", "md-4")).toBe(0);
    expect(versprechenAufstellungsZug(gs, "M", "p1", "sprint", "md-12")).toBe(0);
    const bricht = {
      ...gs,
      seasonState: { ...gs.seasonState, ereignisBuch: { version: 1 as const, eintraege: ereignisEintraege(gs).map((e) => ({ ...e, zusage: { ...e.zusage!, haelt: false } })) } },
    };
    expect(versprechenAufstellungsZug(bricht, "M", "p1", "sprint", "md-4")).toBe(0);
  });
});

describe("Versprechen aus Briefen", () => {
  const brief = (teile: string[]): GameState => {
    const gs = spielstand({ teile });
    const eintrag = {
      id: "b1",
      katalogNr: "S21",
      teamId: "M",
      seasonId: "s1",
      spieltag: 4,
      titel: "Brief",
      standardOptionId: null,
      optionen: [
        {
          id: "einsatz",
          label: "Zusagen",
          detail: "",
          folgen: [
            { art: "moral", spielerIds: ["p1"], punkte: 6, wer: "p1" },
            { art: "zusage", spielerId: "p1", wer: "p1", einsaetze: 1, spieltage: 5, gehalten: 2, gebrochen: -8 },
          ],
        },
      ],
    };
    const mitBrief = { ...gs, seasonState: { ...gs.seasonState, ereignisBuch: { version: 1 as const, eintraege: [eintrag as never] } } };
    return beantworteEreignis(mitBrief, { eintragId: "b1", optionId: "einsatz", von: "mensch", saveId: "s" }).gameState;
  };

  it("mit der Regel kostet der Bruch doppelt so viel wie die Antwort brachte, ohne sie wie bisher", () => {
    expect(zusageVon(brief(["versprechen"])).gebrochen).toBe(-12);
    expect(zusageVon(brief([])).gebrochen).toBe(-8);
  });
});
