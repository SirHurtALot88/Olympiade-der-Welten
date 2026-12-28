/**
 * KABINEN-BRIEFE (26.12., Spur Menschen M6 Teil a, lib/ereignisse/katalog-kabine.ts): „Hol meinen Freund“ und Beschwerde. Jede Antwort wird
 * gebucht, Versprechen werden abgerechnet, die KI antwortet nach Charakter, Frist und Delegation, ohne Stempel kein Brief.
 * M6 Teil b (lib/ereignisse/katalog-kabine-paare.ts): „Aneinandergeraten“ (T32) und „Zusammengewachsen“ (T33) nach denselben Regeln.
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { bucheBeziehungPaar, beziehungFuer, leereSpielerBeziehungen, paarEintrag } from "@/lib/beziehungen/spieler-beziehungen";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege, wortbruchMoralPunkte } from "@/lib/ereignisse/buch";
import { ausspracheErgebnis, wegZumFreund } from "@/lib/ereignisse/katalog-kabine";
import { erzaehlePaare, heisserMoment, krachChance } from "@/lib/ereignisse/katalog-kabine-paare";
import { kader } from "@/lib/ereignisse/helfer";
import { menschenBeziehungen } from "@/lib/season/menschen/beziehungen";
import { EREIGNIS_VORLAGEN, type EreignisKontext } from "@/lib/ereignisse/katalog";
import { ereignisseNachSpieltag, stelleBriefZu, ziehEreignisse } from "@/lib/ereignisse/takt";
import { markenVorDerWahl } from "@/lib/ereignisse/vor-der-wahl";
import { TEAM_GENERAL_MANAGER_PROFILES } from "@/lib/foundation/team-general-managers";
import { einsatzVersprechenFuer } from "@/lib/morale/einsatz-versprechen";
import { pruefeZusageAngebot } from "@/lib/morale/versprechen";
import { versprechenAufstellungsZug } from "@/lib/morale/versprechen-kern";
import { wortDesKlubs } from "@/lib/wechsel/zwei-ja-spielstand";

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
  /** Spieltag, an dem M und K die Disziplin d1 verloren haben. */
  verloren?: number;
  /** Gemeinsame Einsaetze des Paars p2/p3 bzw. k2/k3. */
  einsaetze?: number;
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
    const einsaetze = a === "p1" ? 0 : (opt.einsaetze ?? 0);
    beziehungen = bucheBeziehungPaar(beziehungen, a, b, { laufend: wert, einsaetze }, { laufend: wert, einsaetze });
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
      menschenRegel: { ...stempel, teile: opt.teile ?? ["beziehungen", "versprechen", "kabine", "kabine-paare"] },
      spielerBeziehungen: beziehungen,
      boardConfidence: { M: { value: 5 }, K: { value: 5 } },
      teamGeneralManagers: opt.gm ? { K: { gmId: opt.gm } } : {},
      teamControlSettings: {
        M: { controlMode: "manual", ownerId: "user_local", ...(opt.delegiert ? { delegation: { stufe: "voll_ki", bereiche: { ereignisse: "ki" } } } : {}) },
        K: { controlMode: "ai" },
        L: { controlMode: "ai" },
      },
      playerAvailabilityState: [],
      matchdayResults: opt.verloren ? [{ id: "r", seasonId: "s1", matchdayId: MD[opt.verloren - 1], status: "preview_applied" }] : [],
      disciplineResults: opt.verloren ? ["M", "K"].map((teamId) => ({ teamId, matchdayResultId: "r", disciplineSide: "d1", teamPoints: 0, resolutionSource: "arena" })) : [],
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

  it("Merkliste ist kein Wort: weder gebrochen noch gehalten zählt, die angekündigte Moral bleibt", () => {
    const nach = antworten(zustellen(gs(), "S36"), "merken");
    const ohne = abrechnen(nach, 11);
    expect(moral(ohne, "p1")).toBe(60);
    expect(wortDesKlubs(ohne, "M")).toBeNull();
    expect(wortbruchMoralPunkte(ohne, "p1")).toBe(0);
    expect(ereignisEintraege(ohne).find((e) => e.nachtrag)!.optionen![0]!.label).toBe("Kein Angebot gekommen");

    const da = abrechnen(imKader(nach, "M", "f1"), 5);
    expect(brief(da).zusage!.status).toBe("gehalten");
    expect(wortDesKlubs(da, "M")).toBeNull();

    // Die Zusage „Wir holen ihn“ bleibt ein Wort.
    const zugesagt = antworten(zustellen(gs(), "S36"), "zusagen");
    expect(wortDesKlubs(abrechnen(zugesagt, 11), "M")).toBe(-1);
    expect(wortDesKlubs(abrechnen(imKader(zugesagt, "M", "f1"), 5), "M")).toBe(1);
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

  it("ist der Freund wirklich nicht zu holen, kostet der Wortbruch nichts", () => {
    const nach = antworten(zustellen(gs(), "S36"), "zusagen");
    const moralVorher = moral(nach, "p1");
    const nichtZuHolen: GameState[] = [
      // Nicht mehr in der Welt (Karriere beendet).
      { ...nach, players: nach.players.filter((p) => p.id !== "f1") },
      // Ein anderer Klub hat ihn fest zugesagt.
      { ...nach, seasonState: { ...nach.seasonState, kaufVormerkungen: [{ playerId: "f1", teamId: "L", zusage: {} }] as never } },
    ];
    for (const stand of nichtZuHolen) {
      const fertig = abrechnen(stand, 11);
      expect(brief(fertig).zusage!.status).toBe("entfallen");
      expect(moral(fertig, "p1")).toBe(moralVorher);
    }
    // Steht er nur bei einem anderen Klub unter Vertrag, war er zu holen: das Wort ist gebrochen.
    expect(brief(abrechnen(imKader(nach, "L", "f1"), 11)).zusage!.status).toBe("gebrochen");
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

describe("T32 Aneinandergeraten", () => {
  const gs = (opt: Opt = {}) => spielstand({ streit: -40, zusammen: [3], verloren: 3, kapitaen: true, ...opt });
  /** Der Krach haengt an einer Chance aus der Saat: die erste Saat nehmen, bei der er kommt. */
  function krach(stand: GameState, teamId = "M"): GameState {
    for (let i = 0; i < 400; i += 1) {
      const neu = stelleBriefZu(stand, { ...ctx(stand, 4, teamId), saveId: `s${i}` }, "T32", "kabine", team(stand, teamId));
      if (neu) return neu;
    }
    throw new Error("kein Krach");
  }

  it("Chance: Grundwert plus Zuschläge, ein starker Kapitän halbiert", () => {
    expect(krachChance({ passungsPunkte: -2, hitzkopf: true, reibung: false, starkerKapitaen: true })).toBe(20);
    expect(krachChance({ passungsPunkte: -2, hitzkopf: true, reibung: false, starkerKapitaen: false })).toBe(40);
    expect(krachChance({ passungsPunkte: 3, hitzkopf: false, reibung: false, starkerKapitaen: false })).toBe(10);
  });

  it("nur mit heißem Moment: gemeinsam verloren oder Platz an den anderen verloren", () => {
    const [p2, p3] = ["p2", "p3"].map((id) => kader(gs(), "M").find((p) => p.id === id)!);
    expect(heisserMoment(gs(), "M", p2!, p3!, 4)).toEqual({ art: "niederlage", disziplin: "sprint" });
    expect(heisserMoment(gs({ verloren: 2 }), "M", p2!, p3!, 4)).toBeNull();
    const platz = spielstand({ streit: -40 });
    const draft = (t: number, ids: string[]) => ({ teamId: "M", seasonId: "s1", matchdayId: MD[t - 1], entries: ids.map((playerId) => ({ playerId, activePlayerId: "", disciplineSide: "d1" })) });
    const getauscht = { ...platz, seasonState: { ...platz.seasonState, lineupDrafts: [draft(1, ["p2"]), draft(2, ["p2"]), draft(3, ["p3"])] as never } };
    expect(heisserMoment(getauscht, "M", p2!, p3!, 4)).toEqual({ art: "platz", ohne: "p2" });
    // Ohne Anlass nie, ohne Teil „kabine-paare“ nie.
    for (const stand of [gs({ verloren: undefined, zusammen: [] }), gs({ teile: ["beziehungen", "kabine"] })]) {
      for (let i = 0; i < 100; i += 1) expect(EREIGNIS_VORLAGEN.T32.baue({ ...ctx(stand), saveId: `s${i}` })).toBeNull();
    }
  });

  it("ein Ausraster am letzten Spieltag ist der Anlass und kommt sicher", () => {
    const basis = gs({ verloren: undefined, zusammen: [] });
    const streit = { seasonId: "s1", matchdayId: "md-3", disciplineId: "sprint", teamId: "M", akteurId: "p3", zielId: "p2", art: "angebruellt" as const, moralAkteur: 0, moralZiel: -2 };
    const laut = { ...basis, seasonState: { ...basis.seasonState, frustBuch: [streit] } };
    const [p2, p3] = ["p2", "p3"].map((id) => kader(laut, "M").find((p) => p.id === id)!);
    expect(heisserMoment(laut, "M", p2!, p3!, 4)).toEqual({ art: "ausraster", wer: "p3", disziplin: "sprint" });
    const e = brief(stelleBriefZu(laut, ctx(laut), "T32", "kabine", team(laut, "M"))!);
    expect(e.spielerId).toBe("p3");
    expect(e.partnerId).toBe("p2");
    // Aufgerichtet ist kein Krach.
    const nett = { ...basis, seasonState: { ...basis.seasonState, frustBuch: [{ ...streit, art: "aufgerichtet" as const }] } };
    expect(heisserMoment(nett, "M", p2!, p3!, 4)).toBeNull();
  });

  it("beim Zustellen ist schon etwas passiert, und jede Antwort wird gebucht", () => {
    const zugestellt = krach(gs());
    const e = brief(zugestellt);
    const [a, b] = [e.spielerId!, e.partnerId!];
    expect([a, b].sort()).toEqual(["p2", "p3"]);
    expect(e.optionen!.map((o) => o.id)).toEqual(["kapitaen", "ring", "ansage", "laufen"]);
    expect(e.standardOptionId).toBe("laufen");
    expect(moral(zugestellt, a)).toBe(58);
    expect(beziehungFuer(zugestellt.seasonState.spielerBeziehungen, a, b)).toBe(-46);
    // Vor der Wahl verrät keine Antwort, wie sie ausgeht.
    for (const o of e.optionen!) expect(markenVorDerWahl(o.folgen)).toEqual([]);

    const kapitaen = antworten(zugestellt, "kapitaen");
    expect(moral(kapitaen, a)).toBe(57);
    expect([-41, -38]).toContain(beziehungFuer(kapitaen.seasonState.spielerBeziehungen, a, b));

    const ring = antworten(zugestellt, "ring");
    expect([-40, -52]).toContain(beziehungFuer(ring.seasonState.spielerBeziehungen, a, b));
    expect(ring.seasonState.boardConfidence!.M!.value).toBeCloseTo(4.9);

    const ansage = antworten(zugestellt, "ansage");
    expect(moral(ansage, a)).toBeLessThan(58);
    expect(ansage.seasonState.boardConfidence!.M!.value).toBeCloseTo(5.1);

    const frist = ereignisseNachSpieltag(zugestellt, { saveId: "s", gewertet: 5, naechster: 6 });
    expect(brief(frist).antwort).toMatchObject({ optionId: "laufen", von: "frist" });
    expect(beziehungFuer(frist.seasonState.spielerBeziehungen, a, b)).toBe(-51);
    expect(brief(frist).antwort!.wirkung).toContainEqual({ art: "moral", spielerIds: ["p1", "p2", "p3", "p4"], punkte: -1, wer: "Kabine" });
  });

  it("höchstens ein Krach je Halbserie, der Streit um den Platz zählt mit", () => {
    const nach = krach(gs());
    for (let i = 0; i < 100; i += 1) expect(EREIGNIS_VORLAGEN.T32.baue({ ...ctx(nach), saveId: `s${i}` })).toBeNull();
    const mitT02 = { ...nach, seasonState: { ...nach.seasonState, ereignisBuch: { version: 1 as const, eintraege: [{ ...brief(nach), katalogNr: "T02" }] } } };
    for (let i = 0; i < 100; i += 1) expect(EREIGNIS_VORLAGEN.T32.baue({ ...ctx(mitT02), saveId: `s${i}` })).toBeNull();
  });

  it("die KI antwortet nach Charakter, delegierte Manager nie mit Ring oder Laufenlassen", () => {
    const profil = (pruefe: (h: number, pop: number) => boolean) => TEAM_GENERAL_MANAGER_PROFILES.find((p) => pruefe(p.harmony, p.popularity))!.gmId;
    const wahl = (gm: string) => brief(krach(gs({ gm }), "K"), "K").antwort!.optionId;
    expect(wahl(profil((_h, pop) => pop >= 7))).toBe("ring");
    expect(wahl(profil((h, pop) => h >= 5 && pop < 7))).toBe("kapitaen");
    expect(brief(krach(gs({ gm: profil((h, pop) => h >= 5 && pop < 7), kapitaen: false }), "K"), "K").antwort!.optionId).toBe("ansage");
    expect(["kapitaen", "ansage"]).toContain(brief(krach(gs({ delegiert: true }))).antwort!.optionId);
    expect(brief(krach(gs({ gm: profil((h, pop) => h >= 5 && pop < 7) }), "K"), "K").vorab).toBeUndefined();
  });
});

describe("T33 Zusammengewachsen", () => {
  const bund = (opt: Opt = {}) => spielstand({ streit: 65, einsaetze: 8, ...opt });
  const marke = (gs: GameState, a = "p2", b = "p3") => paarEintrag(gs.seasonState.spielerBeziehungen, a, b)?.gemeldet;

  it("Bund-Brief einmal je Paar; Vorgeschichte ohne gemeinsame Einsätze zählt nicht", () => {
    const zugestellt = stelleBriefZu(bund(), ctx(bund()), "T33", "kabine", team(bund(), "M"))!;
    const e = brief(zugestellt);
    expect([e.spielerId, e.partnerId]).toEqual(["p2", "p3"]);
    expect(e.optionen!.map((o) => o.id)).toEqual(["auflaufen", "feiern", "kenntnis"]);
    expect(e.standardOptionId).toBe("kenntnis");
    expect(marke(zugestellt)).toEqual(["freund", "bund"]);
    expect(EREIGNIS_VORLAGEN.T33.baue(ctx(zugestellt))).toBeNull();
    expect(EREIGNIS_VORLAGEN.T33.baue(ctx(bund({ einsaetze: 0 })))).toBeNull();
    expect(EREIGNIS_VORLAGEN.T33.baue(ctx(bund({ teile: ["beziehungen", "kabine"] })))).toBeNull();
    expect(markenVorDerWahl(e.optionen![0]!.folgen).map((m) => m.text)).toEqual(["Zusage: 2× gemeinsam in einer Disziplin, in 3 Spieltagen"]);
  });

  it("Gemeinsam auflaufen: Moral sofort, Marke und Aufstellung für beide, gehalten und gebrochen", () => {
    const nach = antworten(stelleBriefZu(bund(), ctx(bund()), "T33", "kabine", team(bund(), "M"))!, "auflaufen");
    expect(moral(nach, "p2")).toBe(63);
    expect(moral(nach, "p3")).toBe(63);
    expect(brief(nach).zusage).toMatchObject({ abSpieltag: 4, bisSpieltag: 6, einsaetze: 2, stand: 0, gebrochen: -6, status: "offen" });
    const marken = einsatzVersprechenFuer(nach, "M");
    expect(marken.get("p2")![0]!.satz).toContain("p3");
    expect(marken.get("p3")![0]!.satz).toContain("p2");
    // Beide ziehen in dieselbe Disziplin (die mit den meisten Plätzen).
    for (const id of ["p2", "p3"]) {
      expect(versprechenAufstellungsZug(nach, "M", id, "schach", "md-4")).toBeGreaterThan(0);
      expect(versprechenAufstellungsZug(nach, "M", id, "sprint", "md-4")).toBe(0);
    }

    const mitDrafts = { ...nach, seasonState: { ...nach.seasonState, lineupDrafts: spielstand({ zusammen: [4, 6] }).seasonState.lineupDrafts } };
    const nachEinem = abrechnen(mitDrafts, 4);
    expect(brief(nachEinem).zusage).toMatchObject({ status: "offen", stand: 1 });
    const gehalten = abrechnen(nachEinem, 6);
    expect(brief(gehalten).zusage!.status).toBe("gehalten");
    expect(beziehungFuer(gehalten.seasonState.spielerBeziehungen, "p2", "p3")).toBe(70);

    const bruch = abrechnen(nach, 6);
    expect(brief(bruch).zusage!.status).toBe("gebrochen");
    expect(moral(bruch, "p2")).toBe(57);
    expect(moral(bruch, "p3")).toBe(57);
    expect(moral(abrechnen(bruch, 7), "p2")).toBe(57);
    // Geht einer von beiden, entfällt das Wort.
    expect(brief(abrechnen(imKader(nach, "L", "p3"), 4)).zusage!.status).toBe("entfallen");
  });

  it("Feiern, zur Kenntnis, Frist", () => {
    const zugestellt = stelleBriefZu(bund(), ctx(bund()), "T33", "kabine", team(bund(), "M"))!;
    const feiern = antworten(zugestellt, "feiern");
    expect(moral(feiern, "p2")).toBe(62);
    expect(moral(antworten(zugestellt, "kenntnis"), "p2")).toBe(60);
    const frist = ereignisseNachSpieltag(zugestellt, { saveId: "s", gewertet: 5, naechster: 6 });
    expect(brief(frist).antwort).toMatchObject({ optionId: "kenntnis", von: "frist" });
  });

  it("KI nach Charakter, delegierte Manager ohne Versprechen", () => {
    const profil = (pruefe: (h: number, pop: number) => boolean) => TEAM_GENERAL_MANAGER_PROFILES.find((p) => pruefe(p.harmony, p.popularity))!.gmId;
    const wahl = (opt: Opt, teamId = "K") => {
      const gs = bund(opt);
      return brief(stelleBriefZu(gs, ctx(gs, 4, teamId), "T33", "kabine", team(gs, teamId))!, teamId).antwort!.optionId;
    };
    expect(wahl({ gm: profil((h) => h >= 7) })).toBe("auflaufen");
    expect(wahl({ gm: profil((h, pop) => h < 7 && pop >= 7) })).toBe("feiern");
    expect(wahl({ gm: profil((h, pop) => h < 7 && pop < 7) })).toBe("kenntnis");
    expect(["feiern", "kenntnis"]).toContain(wahl({ delegiert: true }, "M"));
  });

  it("Berichte: Freunde und Rivalen je einmal, ohne Brief-Platz, KI-Klubs ohne Bericht", () => {
    const freund = spielstand({ streit: 35, einsaetze: 4 });
    const einmal = erzaehlePaare(freund, { teamId: "M", spieltag: 4, mensch: true });
    const berichte = ereignisEintraege(einmal);
    expect(berichte).toHaveLength(1);
    expect(berichte[0]).toMatchObject({ katalogNr: "T33", art: "bericht", nachtrag: true, platz: "nachtrag", titel: "p2 und p3: Da ist was gewachsen" });
    expect(marke(einmal)).toEqual(["freund"]);
    expect(erzaehlePaare(einmal, { teamId: "M", spieltag: 5, mensch: true })).toBe(einmal);

    const ki = erzaehlePaare(freund, { teamId: "K", spieltag: 4, mensch: false });
    expect(ereignisEintraege(ki)).toHaveLength(0);
    expect(marke(ki, "k2", "k3")).toEqual(["freund"]);

    const rivalen = erzaehlePaare(spielstand({ streit: -40, einsaetze: 4 }), { teamId: "M", spieltag: 4, mensch: true });
    expect(ereignisEintraege(rivalen)[0]!.titel).toBe("p2 und p3: Der Ton wird rauer");
    // Ein fälliger Bund wartet auf seinen Brief.
    expect(ereignisEintraege(erzaehlePaare(bund(), { teamId: "M", spieltag: 4, mensch: true }))).toHaveLength(0);
    // Der Takt liefert den Bericht mit.
    const takt = ziehEreignisse(freund, { saveId: "s", spieltag: 4 });
    expect(ereignisEintraege(takt).filter((e) => e.teamId === "M" && e.katalogNr === "T33")).toHaveLength(1);
  });

  it("wer schon vor dem ersten gemeinsamen Einsatz befreundet war, ist nicht „zusammengewachsen“", () => {
    const vorher = spielstand({ streit: 65, verloren: 3 });
    const gespielt = {
      ...vorher,
      seasonState: {
        ...vorher.seasonState,
        spielerBeziehungenRegel: stempel,
        playerDisciplinePerformances: ["p2", "p3"].map((playerId) => ({ playerId, teamId: "M", matchdayResultId: "r", disciplineSide: "d1" })),
      },
    } as unknown as GameState;
    const nach = menschenBeziehungen(gespielt, { saveId: "s", matchdayId: "md-3" } as never);
    expect(marke(nach)).toEqual(["freund", "bund"]);
    expect(ereignisEintraege(erzaehlePaare(nach, { teamId: "M", spieltag: 4, mensch: true }))).toHaveLength(0);
  });
});

describe("Antwortfrist läuft nie über das Versprechen hinaus", () => {
  it("S36 vor dem Winterfenster: am letzten Tag nur ein Spieltag, sonst die Standardfrist", () => {
    const frist = (spieltag: number) => EREIGNIS_VORLAGEN.S36.baue(ctx(spielstand({ freund: "f1" }), spieltag))!.fristSpieltage;
    expect(frist(4)).toBe(2);
    expect(frist(10)).toBe(2);
    expect(frist(11)).toBe(1);
    // Zum Saisonwechsel schließt das Fenster erst nach der Saison: Standardfrist.
    expect(frist(20)).toBeUndefined();
    const offen = zustellen(spielstand({ freund: "f1" }), "S36", 11);
    expect(brief(ereignisseNachSpieltag(offen, { saveId: "s", gewertet: 11, naechster: 12 })).antwort).toMatchObject({ optionId: "ablehnen", von: "frist" });
  });

  it("T33 am vorletzten Spieltag: der Brief läuft ab, bevor die zwei Einsätze nicht mehr möglich sind", () => {
    const bauen = (spieltag: number) => {
      const gs = spielstand({ streit: 70, einsaetze: 5 });
      return EREIGNIS_VORLAGEN.T33.baue(ctx(gs, spieltag))!.fristSpieltage;
    };
    expect(bauen(4)).toBe(2);
    expect(bauen(19)).toBe(1);
  });
});
