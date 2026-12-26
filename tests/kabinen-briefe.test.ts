/**
 * KABINEN-BRIEFE (26.12., Spur Menschen M6 Teil a, lib/ereignisse/katalog-kabine.ts): „Hol meinen Freund“ und Beschwerde. Jede Antwort wird
 * gebucht, Versprechen werden abgerechnet, die KI antwortet nach Charakter, Frist und Delegation, ohne Stempel kein Brief.
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { bucheBeziehungPaar, beziehungFuer, leereSpielerBeziehungen } from "@/lib/beziehungen/spieler-beziehungen";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { ausspracheErgebnis, wegZumFreund } from "@/lib/ereignisse/katalog-kabine";
import { EREIGNIS_VORLAGEN, type EreignisKontext } from "@/lib/ereignisse/katalog";
import { ereignisseNachSpieltag, stelleBriefZu, ziehEreignisse } from "@/lib/ereignisse/takt";
import { markenVorDerWahl } from "@/lib/ereignisse/vor-der-wahl";
import { TEAM_GENERAL_MANAGER_PROFILES } from "@/lib/foundation/team-general-managers";
import { einsatzVersprechenFuer } from "@/lib/morale/einsatz-versprechen";
import { pruefeZusageAngebot } from "@/lib/morale/versprechen";
import { versprechenAufstellungsZug } from "@/lib/morale/versprechen-kern";

const MD = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);
const stempel = { seasonId: "s1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
const slot = (disciplineId: string, playerCount: number) => ({ disciplineId, displayName: disciplineId, playerCount });

type Opt = {
  teile?: string[];
  delegiert?: boolean;
  /** Freundschaft von p1 zu diesem Spieler (vertragslos: f1; bei Klub L: x1). */
  freund?: "f1" | "x1";
  /** Wert der Beziehung p2 zu p3 (und k2 zu k3). */
  streit?: number;
  /** Spieltage, an denen p2 und p3 (bzw. k2 und k3) zusammen in d1 standen. */
  zusammen?: number[];
  wesen?: Partial<Record<string, string[]>>;
  kapitaen?: boolean;
  gm?: string;
};

const kaderListe = [
  ["M", "p1"],
  ["M", "p2"],
  ["M", "p3"],
  ["M", "p4"],
  ["K", "k1"],
  ["K", "k2"],
  ["K", "k3"],
  ["L", "x1"],
] as const;

function spielstand(opt: Opt = {}): GameState {
  let beziehungen = leereSpielerBeziehungen();
  const paar = (a: string, b: string, wert: number) => {
    beziehungen = bucheBeziehungPaar(beziehungen, a, b, { laufend: wert }, { laufend: wert });
  };
  if (opt.freund) paar("p1", opt.freund, 50);
  if (opt.streit != null) {
    paar("p2", "p3", opt.streit);
    paar("k2", "k3", opt.streit);
  }
  const drafts = (opt.zusammen ?? []).flatMap((t) =>
    (["M", "K"] as const).map((teamId) => ({
      teamId,
      seasonId: "s1",
      matchdayId: MD[t - 1],
      entries: (teamId === "M" ? ["p2", "p3"] : ["k2", "k3"]).map((playerId) => ({ playerId, activePlayerId: "", disciplineSide: "d1" })),
    })),
  );
  const ids = [...kaderListe.map(([, id]) => id), "f1"];
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "s1", matchdayIds: MD, currentMatchday: 4 },
    matchdayState: { matchdayId: "md-4", status: "open" },
    teams: ["M", "K", "L"].map((teamId) => ({ teamId, name: teamId === "L" ? "Lager" : teamId, humanControlled: teamId === "M", cash: 50 })),
    players: ids.map((id) => ({ id, name: id, traitsPositive: opt.wesen?.[id] ?? [], traitsNegative: [], disciplineRatings: {} })),
    rosters: kaderListe.map(([teamId, playerId]) => ({ id: playerId, teamId, playerId, contractLength: 3, salary: 1 })),
    playerMoraleState: kaderListe.map(([teamId, playerId]) => ({ teamId, playerId, morale: 60, lastUpdatedSeasonId: "s1", reasons: [] })),
    disciplines: [],
    teamCaptains: opt.kapitaen ? ["M", "K"].map((teamId) => ({ seasonId: "s1", teamId, playerId: teamId === "M" ? "p4" : "k1" })) : [],
    transferHistory: [],
    seasonState: {
      seasonId: "s1",
      ereignisse: stempel,
      menschenRegel: { ...stempel, teile: opt.teile ?? ["beziehungen", "versprechen", "kabine"] },
      spielerBeziehungen: beziehungen,
      boardConfidence: { M: { value: 5 }, K: { value: 5 } },
      teamGeneralManagers: opt.gm ? { K: { gmId: opt.gm } } : {},
      teamControlSettings: {
        M: { controlMode: "manual", ownerId: "user_local", ...(opt.delegiert ? { delegation: { stufe: "voll_ki", bereiche: { ereignisse: "ki" } } } : {}) },
        K: { controlMode: "ai" },
        L: { controlMode: "ai" },
      },
      playerAvailabilityState: [],
      matchdayResults: [],
      disciplineResults: [],
      lineupDrafts: drafts,
      disciplineSchedule: MD.map((matchdayId) => ({ seasonId: "s1", matchdayId, discipline1: slot("sprint", 2), discipline2: slot("schach", 3) })),
    },
  } as unknown as GameState;
}

const ctx = (gameState: GameState, spieltag = 4, teamId = "M"): EreignisKontext => ({ gameState, teamId, saveId: "s", seasonId: "s1", spieltag, halbserie: spieltag <= 10 ? 1 : 2 });
const team = (gs: GameState, id: string) => gs.teams.find((t) => t.teamId === id)!;
const moral = (gs: GameState, playerId: string) => gs.playerMoraleState!.find((m) => m.playerId === playerId)!.morale;
const brief = (gs: GameState, teamId = "M") => ereignisEintraege(gs).find((e) => e.teamId === teamId && !e.nachtrag)!;

function zustellen(gs: GameState, nr: "S36" | "S37", spieltag = 4, teamId = "M"): GameState {
  const neu = stelleBriefZu(gs, ctx(gs, spieltag, teamId), nr, "kabine", team(gs, teamId));
  if (!neu) throw new Error(`kein Brief ${nr}`);
  return neu;
}

function antworten(gs: GameState, optionId: string): GameState {
  const e = beantworteEreignis(gs, { eintragId: brief(gs).id, optionId, von: "mensch", saveId: "s", spieltag: 4 });
  if (!e.ok) throw new Error(e.fehler);
  return e.gameState;
}

const abrechnen = (gs: GameState, gewertet: number) => ereignisseNachSpieltag(gs, { saveId: "s", gewertet, naechster: null });
const imKader = (gs: GameState, teamId: string, playerId: string): GameState => ({
  ...gs,
  rosters: [...gs.rosters.filter((r) => r.playerId !== playerId), { id: playerId, teamId, playerId, contractLength: 3, salary: 1 } as never],
});

describe("S36 Hol meinen Freund", () => {
  const gs = () => spielstand({ freund: "f1" });

  it("Brief mit Freund, Weg und ohne Werte des Fremden", () => {
    const b = EREIGNIS_VORLAGEN.S36.baue(ctx(gs()))!;
    expect(b.partnerId).toBe("f1");
    expect(b.optionen.map((o) => o.id)).toEqual(["merken", "zusagen", "ablehnen"]);
    expect(b.standardOptionId).toBe("ablehnen");
    expect(b.kacheln.map((k) => k.label)).toEqual(["Beziehung", "Zu haben", "Wichtigkeit"]);
    expect([...b.text, ...b.optionen.map((o) => o.detail), ...b.kacheln.map((k) => k.wert)].join(" ")).not.toMatch(/Stärke|Potenzial|~/);
    expect(markenVorDerWahl(b.optionen[1]!.folgen).map((m) => m.text)).toEqual(["Dein Wort: f1 kommt bis Spieltag 11"]);
    expect(markenVorDerWahl(b.optionen[0]!.folgen).map((m) => m.text)).toEqual(["f1 auf die Merkliste"]);
  });

  it("kein Brief ohne Weg, für Käufliche, ohne Teil „kabine“ oder an denselben Freund zweimal", () => {
    // x1 steht fest bei Klub L: ohne Liste und ohne auslaufenden Vertrag kein Weg.
    expect(wegZumFreund(spielstand({ freund: "x1" }), "M", "x1", 4)).toBeNull();
    expect(EREIGNIS_VORLAGEN.S36.baue(ctx(spielstand({ freund: "x1" })))).toBeNull();
    expect(EREIGNIS_VORLAGEN.S36.baue(ctx(spielstand({ freund: "f1", wesen: { p1: ["Mercenary"] } })))).toBeNull();
    expect(EREIGNIS_VORLAGEN.S36.baue(ctx(spielstand({ freund: "f1", teile: ["beziehungen"] })))).toBeNull();
    expect(EREIGNIS_VORLAGEN.S36.baue(ctx(zustellen(gs(), "S36")))).toBeNull();
  });

  it("Merkliste: Moral sofort, Spieler vorgemerkt; ohne Angebot kostet es nach dem Fenster, mit Angebot nichts", () => {
    const nach = antworten(zustellen(gs(), "S36"), "merken");
    expect(moral(nach, "p1")).toBe(62);
    expect(JSON.stringify(nach.seasonState)).toContain('"f1"');
    expect(brief(nach).zusage).toMatchObject({ status: "offen", gebrochen: -2, kabine: { ziel: "angebot" } });

    expect(brief(abrechnen(nach, 10)).zusage!.status).toBe("offen");
    const vorbei = abrechnen(nach, 11);
    expect(brief(vorbei).zusage!.status).toBe("gebrochen");
    expect(moral(vorbei, "p1")).toBe(60);
    expect(ereignisEintraege(vorbei).some((e) => e.nachtrag && e.art === "bericht")).toBe(true);
    // Zweimal abrechnen bucht nicht zweimal.
    expect(moral(abrechnen(vorbei, 12), "p1")).toBe(60);

    const geboten = { ...nach, seasonState: { ...nach.seasonState, angebote: [{ kaeuferTeamId: "M", playerId: "f1" }] as never } };
    const offenGeblieben = abrechnen(geboten, 11);
    expect(brief(offenGeblieben).zusage!.status).toBe("entfallen");
    expect(moral(offenGeblieben, "p1")).toBe(62);
  });

  it("Zusage: kommt der Freund, steigen Moral beider und Beziehung; sonst kostet der Bruch mindestens doppelt", () => {
    const nach = antworten(zustellen(gs(), "S36"), "zusagen");
    expect(moral(nach, "p1")).toBe(64);
    expect(brief(nach).zusage!.gebrochen).toBeLessThanOrEqual(-8);
    // Gezeigt = gebucht: derselbe Betrag steht am beantworteten Brief.
    expect(brief(nach).antwort!.wirkung.find((f) => f.art === "zusage")).toMatchObject({ gebrochen: brief(nach).zusage!.gebrochen });

    const da = abrechnen(imKader(nach, "M", "f1"), 5);
    expect(brief(da).zusage!.status).toBe("gehalten");
    expect(moral(da, "p1")).toBe(68);
    expect(beziehungFuer(da.seasonState.spielerBeziehungen, "p1", "f1")).toBe(60);

    const bruch = abrechnen(nach, 11);
    expect(brief(bruch).zusage!.status).toBe("gebrochen");
    expect(moral(bruch, "p1")).toBe(64 + brief(nach).zusage!.gebrochen);

    // Geht der, der gefragt hat, entfällt das Wort.
    expect(brief(abrechnen(imKader(nach, "L", "p1"), 5)).zusage!.status).toBe("entfallen");
  });

  it("über den Saisonwechsel wird in der neuen Saison abgerechnet", () => {
    const nach = antworten(zustellen(gs(), "S36", 15), "zusagen");
    expect(brief(nach).zusage!.kabine).toMatchObject({ fenster: "wechsel" });
    expect(brief(abrechnen(nach, 20)).zusage!.status).toBe("offen");
    const neu = { ...nach, season: { ...nach.season, id: "s2" }, seasonState: { ...nach.seasonState, seasonId: "s2" } };
    const fertig = abrechnen(neu, 1);
    expect(brief(fertig).zusage!.status).toBe("gebrochen");
    expect(ereignisEintraege(fertig).find((e) => e.nachtrag)!.seasonId).toBe("s2");
  });

  it("Absage kostet Moral und bringt dem Vorstand etwas Vertrauen", () => {
    const nach = antworten(zustellen(gs(), "S36"), "ablehnen");
    expect(moral(nach, "p1")).toBe(57);
    expect(nach.seasonState.boardConfidence!.M!.value).toBeCloseTo(5.05);
    expect(brief(nach).zusage ?? null).toBeNull();
  });
});

describe("S37 Beschwerde über einen Mitspieler", () => {
  const gs = (opt: Opt = {}) => spielstand({ streit: -40, zusammen: [2, 3], kapitaen: true, ...opt });

  it("Rivalen nach zwei Spielen zusammen; Aussprache nur mit Kapitän; Schüchterne beschweren sich nicht", () => {
    const b = EREIGNIS_VORLAGEN.S37.baue(ctx(gs()))!;
    expect([b.spielerId, b.partnerId].sort()).toEqual(["p2", "p3"]);
    expect(b.optionen.map((o) => o.id)).toEqual(["getrennt", "aussprache", "ansage", "laufen"]);
    expect(b.standardOptionId).toBe("laufen");
    expect(EREIGNIS_VORLAGEN.S37.baue(ctx(gs({ kapitaen: false })))!.optionen.map((o) => o.id)).toEqual(["getrennt", "ansage", "laufen"]);
    expect(EREIGNIS_VORLAGEN.S37.baue(ctx(gs({ zusammen: [] })))).toBeNull();
    expect(EREIGNIS_VORLAGEN.S37.baue(ctx(gs({ streit: 30 })))).toBeNull();
    expect(EREIGNIS_VORLAGEN.S37.baue(ctx(gs({ wesen: { p2: ["Timid"], p3: ["Timid"] } })))).toBeNull();
    // Die Aussprache verrät vor der Wahl nicht, ob es besser wird.
    expect(markenVorDerWahl(b.optionen[1]!.folgen)).toEqual([]);
  });

  it("Laufen lassen: aus Rivalen werden tiefere Rivalen; Aussprache hängt am Verzeihen", () => {
    const zugestellt = zustellen(gs(), "S37");
    const a = brief(zugestellt).spielerId!;
    const b = brief(zugestellt).partnerId!;
    const laufen = antworten(zugestellt, "laufen");
    expect(moral(laufen, a)).toBe(57);
    expect(beziehungFuer(laufen.seasonState.spielerBeziehungen, a, b)).toBe(-55);
    expect(beziehungFuer(laufen.seasonState.spielerBeziehungen, b, a)).toBe(-45);

    const aussprache = antworten(zugestellt, "aussprache");
    expect(beziehungFuer(aussprache.seasonState.spielerBeziehungen, a, b)).toBe(-32);
    expect(moral(aussprache, "p4")).toBe(59);
    expect(ausspracheErgebnis("schwer", "schwer").punkte).toBe(-3);
    expect(ausspracheErgebnis("leicht", "leicht")).toEqual({ punkte: 12, narbeWeniger: 10 });

    const ansage = antworten(zugestellt, "ansage");
    expect(moral(ansage, a)).toBeLessThan(60);
    expect(ansage.seasonState.boardConfidence!.M!.value).toBeCloseTo(5.1);
  });

  it("Getrennt aufstellen: Zusage, Marke in der Einsatzliste, Aufstellung weicht aus, Bruch und Halten", () => {
    const zugestellt = zustellen(gs(), "S37");
    const a = brief(zugestellt).spielerId!;
    const b = brief(zugestellt).partnerId!;
    const nach = antworten(zugestellt, "getrennt");
    expect(moral(nach, a)).toBe(63);
    expect(brief(nach).zusage).toMatchObject({ abSpieltag: 4, bisSpieltag: 6, status: "offen" });
    expect(einsatzVersprechenFuer(nach, "M").get(b)![0]!.satz).toContain(a);
    expect(versprechenAufstellungsZug(nach, "M", a, "schach", "md-4")).toBeLessThan(0);
    expect(versprechenAufstellungsZug(nach, "M", b, "sprint", "md-4")).toBeLessThan(0);
    expect(versprechenAufstellungsZug(nach, "M", a, "sprint", "md-4")).toBe(0);
    // Das Kabinen-Wort sperrt keine Ansprache.
    const ansprache = pruefeZusageAngebot(nach, { teamId: "M", playerId: a, art: "einsaetze" });
    expect(ansprache.ok ? "" : ansprache.grund).not.toBe("Da ist noch ein Versprechen offen.");

    const bruch = abrechnen({ ...nach, seasonState: { ...nach.seasonState, lineupDrafts: spielstand({ zusammen: [4] }).seasonState.lineupDrafts } }, 4);
    expect(brief(bruch).zusage!.status).toBe("gebrochen");
    expect(moral(bruch, a)).toBe(63 + brief(nach).zusage!.gebrochen);
    expect(beziehungFuer(bruch.seasonState.spielerBeziehungen, a, b)).toBe(-45);

    const gehalten = abrechnen({ ...nach, seasonState: { ...nach.seasonState, lineupDrafts: [] } }, 6);
    expect(brief(gehalten).zusage!.status).toBe("gehalten");
    expect(beziehungFuer(gehalten.seasonState.spielerBeziehungen, a, b)).toBe(-37);
  });

  it("Frist: ohne Antwort gilt „Laufen lassen“", () => {
    const zugestellt = zustellen(gs(), "S37");
    expect(brief(ereignisseNachSpieltag(zugestellt, { saveId: "s", gewertet: 4, naechster: 5 })).antwort ?? null).toBeNull();
    const vorbei = ereignisseNachSpieltag(zugestellt, { saveId: "s", gewertet: 5, naechster: 6 });
    expect(brief(vorbei).antwort).toMatchObject({ optionId: "laufen", von: "frist" });
  });
});

describe("Takt, KI und Delegation", () => {
  const profil = (pruefe: (h: number, f: number) => boolean) => TEAM_GENERAL_MANAGER_PROFILES.find((p) => pruefe(p.harmony, p.finances))!.gmId;
  const wahlDerKi = (gm: string) => {
    const gs = spielstand({ streit: -40, zusammen: [2, 3], kapitaen: true, gm });
    return brief(zustellen(gs, "S37", 4, "K"), "K").antwort!.optionId;
  };

  it("die KI antwortet sofort und nach Charakter", () => {
    expect(wahlDerKi(profil((h) => h >= 7))).toBe("getrennt");
    expect(wahlDerKi(profil((h) => h >= 5 && h < 7))).toBe("aussprache");
    expect(wahlDerKi(profil((h) => h > 2 && h < 5))).toBe("ansage");
    const schlank = brief(zustellen(spielstand({ streit: -40, zusammen: [2, 3] }), "S37", 4, "K"), "K");
    expect(schlank.text).toBeUndefined();
    expect(schlank.partnerId).toBeTruthy();
  });

  it("delegierte Manager geben nie ein Versprechen und lassen nicht laufen", () => {
    const gs = zustellen(spielstand({ delegiert: true, streit: -40, zusammen: [2, 3], freund: "f1" }), "S37");
    expect(["aussprache", "ansage"]).toContain(brief(gs).antwort!.optionId);
    const s36 = zustellen(spielstand({ delegiert: true, freund: "f1" }), "S36");
    expect(["merken", "ablehnen"]).toContain(brief(s36).antwort!.optionId);
  });

  it("der Takt stellt den Kabinen-Brief auf eigenem Platz zu, einen je Halbserie", () => {
    const gs = spielstand({ streit: -40, zusammen: [2, 3], freund: "f1" });
    const erster = ziehEreignisse(gs, { saveId: "s", spieltag: 4 });
    const eigene = ereignisEintraege(erster).filter((e) => e.teamId === "M");
    expect(eigene).toHaveLength(1);
    expect(eigene[0]!.platz).toBe("kabine");
    const zweiter = ziehEreignisse(erster, { saveId: "s", spieltag: 5 });
    expect(ereignisEintraege(zweiter).filter((e) => e.teamId === "M" && e.platz === "kabine")).toHaveLength(1);
  });
});
