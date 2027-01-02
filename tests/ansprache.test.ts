/**
 * ANSPRACHE (26.12., Spur Menschen M7a, lib/morale/ansprache.ts): Toene je Haltung, eine je Spieltag und Klub, Gewoehnung,
 * gleiche Regel fuer KI-Klubs, Formziel am Ende des Spieltags, ohne Ansprache oder Stempel aendert sich nichts.
 */
import { describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { zerlegeFormAenderung } from "@/lib/lineups/nach-dem-spieltag";
import {
  ANSPRACHE_TOENE,
  anspracheFormNachSpieltag,
  anspracheHaltung,
  anspracheHinweis,
  anspracheOffen,
  anspracheWirkung,
  gibAnsprache,
  kiAnsprachen,
} from "@/lib/morale/ansprache";
import { menschenNachSpieltag } from "@/lib/season/menschen-nach-spieltag";

const spieler = (id: string, positiv: string[] = [], negativ: string[] = []) => ({ id, name: id, traitsPositive: positiv, traitsNegative: negativ });

function spielstand(opts: { teile?: string[] | null; delegiert?: boolean; form?: number; moral?: number } = {}): GameState {
  const teile = opts.teile === undefined ? ["gespraech"] : opts.teile;
  const kader = [
    ["M", "m-diva"],
    ["M", "m-fleiss"],
    ["K", "k-diva"],
    ["K", "k-fleiss"],
  ] as const;
  return {
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    matchdayState: { matchdayId: "md-1" },
    scenarioMeta: { gameMode: "battle" },
    teams: [
      { teamId: "M", humanControlled: true },
      { teamId: "K", humanControlled: false },
    ],
    players: [spieler("m-diva", [], ["Diva"]), spieler("m-fleiss", ["Diligent"]), spieler("k-diva", [], ["Diva"]), spieler("k-fleiss", ["Diligent"])],
    rosters: kader.map(([teamId, playerId]) => ({ id: playerId, teamId, playerId })),
    playerMoraleState: kader.map(([teamId, playerId]) => ({ teamId, playerId, morale: opts.moral ?? 50, lastUpdatedSeasonId: "season-1", reasons: [] })),
    playerFormState: kader.map(([teamId, playerId]) => ({
      teamId,
      playerId,
      form: opts.form ?? 50,
      lastSeasonId: "season-1",
      lastMatchdayId: "md-1",
      appearances: 1,
      verlauf: [{ m: "md-1", f: opts.form ?? 50, v: 50 }],
    })),
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      teamControlSettings: {
        M: { controlMode: "manual", ownerId: "user_local", ...(opts.delegiert ? { delegation: { stufe: "voll_ki", bereiche: { ereignisse: "ki" } } } : {}) },
        K: { controlMode: "ai" },
      },
      ...(teile ? { menschenRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile } } : {}),
    },
  } as unknown as GameState;
}

const moral = (gs: GameState, playerId: string) => gs.playerMoraleState!.find((m) => m.playerId === playerId)!.morale;
const form = (gs: GameState, playerId: string) => gs.playerFormState!.find((m) => m.playerId === playerId)!;
const kontext = { saveId: "s", matchdayId: "md-1", gewertet: 1, naechster: 2 };

describe("Ansprache: Ton und Wesenszug", () => {
  it("der passende Ton hebt, der falsche schadet, ohne passenden Zug neutral", () => {
    const fleiss = spieler("a", ["Diligent"]);
    const diva = spieler("b", [], ["Diva"]);
    expect(anspracheHaltung(fleiss, "klartext").haltung).toBe("mag");
    expect(anspracheHaltung(diva, "klartext").haltung).toBe("stoert");
    expect(anspracheHaltung(diva, "loben").haltung).toBe("mag");
    expect(anspracheHaltung(fleiss, "loben").haltung).toBe("neutral");
    expect(anspracheHaltung(spieler("c", ["Diligent"], ["Diva"]), "klartext").haltung).toBe("neutral");

    const gs = spielstand();
    expect(anspracheWirkung(gs, "M", fleiss as never, "klartext")).toMatchObject({ moral: 1, formziel: 15 });
    expect(anspracheWirkung(gs, "M", diva as never, "klartext")).toMatchObject({ moral: -6, formziel: -10 });
  });

  it("jeder Ton hat eine eigene Wirkung; Ruhe hebt nur ein Tief", () => {
    const neutral = spieler("a") as never;
    const inForm = spielstand({ form: 50 });
    const imTief = spielstand({ form: 30 });
    const werte = ANSPRACHE_TOENE.map((ton) => anspracheWirkung(imTief, "M", { ...(neutral as object), id: "m-diva" } as never, ton));
    expect(new Set(werte.map((w) => `${w.moral}/${w.formziel}`)).size).toBeGreaterThan(1);
    expect(anspracheWirkung(inForm, "M", spieler("m-diva") as never, "ruhe").formziel).toBe(0);
    expect(anspracheWirkung(imTief, "M", spieler("m-diva") as never, "ruhe").formziel).toBe(8);
  });

  it("Wiederholung nutzt nur die guten Anteile ab (voll, halb, Viertel)", () => {
    let gs = spielstand();
    const gebucht: number[] = [];
    for (const md of ["md-1", "md-2", "md-3"]) {
      const r = gibAnsprache({ ...gs, matchdayState: { ...gs.matchdayState, matchdayId: md } }, { teamId: "M", playerId: "m-diva", ton: "loben" });
      if (!r.ok) throw new Error(r.fehler);
      gebucht.push(r.eintrag.moral);
      gs = r.gameState;
    }
    expect(gebucht).toEqual([6, 3, 1.5]);
  });
});

describe("Ansprache: Buchung", () => {
  it("wirkt sofort auf die Moral; die zweite am selben Spieltag wird abgelehnt", () => {
    const r = gibAnsprache(spielstand(), { teamId: "M", playerId: "m-fleiss", ton: "klartext" });
    if (!r.ok) throw new Error(r.fehler);
    expect(moral(r.gameState, "m-fleiss")).toBe(51);
    expect(r.eintrag).toMatchObject({ matchdayId: "md-1", teamId: "M", ton: "klartext", moral: 1, formziel: 15 });
    const zwei = gibAnsprache(r.gameState, { teamId: "M", playerId: "m-diva", ton: "loben" });
    expect(zwei).toMatchObject({ ok: false, fehler: "schon_gesprochen" });
  });

  it("bucht nur, was die Skala hergibt", () => {
    const r = gibAnsprache(spielstand({ moral: 98 }), { teamId: "M", playerId: "m-diva", ton: "loben" });
    expect(r.ok && r.eintrag.moral).toBe(2);
  });

  it("lehnt ab: fremder Spieler, unbekannter Ton, gewerteter Spieltag, Spiel ohne Teil", () => {
    expect(gibAnsprache(spielstand(), { teamId: "M", playerId: "k-diva", ton: "loben" })).toMatchObject({ fehler: "nicht_im_kader" });
    expect(gibAnsprache(spielstand(), { teamId: "M", playerId: "m-diva", ton: "bruellen" })).toMatchObject({ fehler: "ton_unbekannt" });
    const fertig = spielstand();
    fertig.seasonState.menschenGebucht = ["season-1:md-1"];
    expect(gibAnsprache(fertig, { teamId: "M", playerId: "m-diva", ton: "loben" })).toMatchObject({ fehler: "kein_spieltag" });
    for (const teile of [null, [], ["derby"]]) {
      expect(gibAnsprache(spielstand({ teile }), { teamId: "M", playerId: "m-diva", ton: "loben" })).toMatchObject({ fehler: "nicht_in_diesem_spiel" });
    }
  });

  it("ohne Ansprache und ohne Teil aendert sich nichts", () => {
    const ohne = spielstand({ teile: ["derby"] });
    expect(menschenNachSpieltag(ohne, kontext).playerMoraleState).toBe(ohne.playerMoraleState);
    expect(kiAnsprachen(ohne, { matchdayId: "md-1", auchDelegierte: true, legtAngebotVor: () => true })).toBe(ohne);
  });
});

describe("Ansprache: KI-Klubs und Spieltag", () => {
  it("KI-Klubs sprechen wie Menschen: eine je Spieltag, nie zum Schaden; selbst fuehrende Menschen nie automatisch", () => {
    const nach = menschenNachSpieltag(spielstand(), kontext);
    const liste = nach.seasonState.ansprachen!;
    expect(liste.map((e) => `${e.teamId}:${e.matchdayId}`).sort()).toEqual(["K:md-1", "K:md-2"]);
    for (const e of liste) expect(e.moral + (e.formziel ?? 0)).toBeGreaterThan(0);
    // Zweiter Aufruf fuer denselben Spieltag bucht nichts dazu.
    expect(menschenNachSpieltag(nach, kontext)).toBe(nach);
    expect(kiAnsprachen(nach, { matchdayId: "md-2", auchDelegierte: true, legtAngebotVor: () => true }).seasonState.ansprachen!.filter((e) => e.teamId === "K")).toHaveLength(2);
  });

  it("delegiert: die KI fuellt nur den gewerteten Spieltag und nur, wenn nichts gesagt wurde", () => {
    const nach = menschenNachSpieltag(spielstand({ delegiert: true }), kontext);
    expect(nach.seasonState.ansprachen!.filter((e) => e.teamId === "M").map((e) => e.matchdayId)).toEqual(["md-1"]);

    const selbst = gibAnsprache(spielstand({ delegiert: true }), { teamId: "M", playerId: "m-diva", ton: "klartext" });
    if (!selbst.ok) throw new Error(selbst.fehler);
    const danach = menschenNachSpieltag(selbst.gameState, kontext);
    expect(danach.seasonState.ansprachen!.filter((e) => e.teamId === "M")).toEqual([selbst.eintrag]);
  });

  it("das Formziel wirkt am Ende des Spieltags, als eigener Posten im Verlauf", () => {
    const r = gibAnsprache(spielstand(), { teamId: "M", playerId: "m-fleiss", ton: "klartext" });
    if (!r.ok) throw new Error(r.fehler);
    expect(form(r.gameState, "m-fleiss").form).toBe(50);
    const nach = menschenNachSpieltag(r.gameState, kontext);
    expect(form(nach, "m-fleiss").form).toBe(54.5);
    expect(form(nach, "m-fleiss").verlauf!.at(-1)).toMatchObject({ m: "md-1", f: 54.5, g: 4.5 });
    expect(form(nach, "m-diva").form).toBe(50);
  });

  it("die Zerlegung nach dem Spieltag nennt die Ansprache einzeln", () => {
    const anteile = zerlegeFormAenderung({ vorher: 50, nachher: 58, eingesetzt: true, bremse: null, ueberlastung: null, ansprache: 4 });
    expect(anteile.map((a) => [a.id, a.wert])).toEqual([["leistung", 4], ["ansprache", 4]]);
  });
});

describe("Ansprache: Hinweis vor der Wahl (Karte im Profil)", () => {
  const spielerIn = (gs: GameState, id: string) => gs.players.find((p) => p.id === id)!;

  it("„Ruhe geben“ sagt ab Form 50, dass es wenig bringt; wer sich daran stoert, liest weiter den Grund", () => {
    const gut = spielstand({ form: 60 });
    expect(anspracheHinweis(gut, "M", spielerIn(gut, "m-fleiss"), "ruhe")).toMatch(/^ist gut in Form, Ruhe bringt .+ wenig$/);
    expect(anspracheHinweis(gut, "M", spielerIn(gut, "m-diva"), "ruhe")).toBe("fühlt sich übergangen");
    const tief = spielstand({ form: 40 });
    expect(anspracheHinweis(tief, "M", spielerIn(tief, "m-fleiss"), "ruhe")).toBe("nimmt die Pause hin");
  });

  it("derselbe Ton ein zweites Mal wird angekuendigt, ein schaedlicher Ton behaelt seinen Grund", () => {
    const erste = gibAnsprache(spielstand(), { teamId: "M", playerId: "m-fleiss", ton: "klartext" });
    expect(erste.ok).toBe(true);
    if (!erste.ok) return;
    const gs = { ...erste.gameState, matchdayState: { matchdayId: "md-2" } } as GameState;
    expect(anspracheHinweis(gs, "M", spielerIn(gs, "m-fleiss"), "klartext")).toMatch(/^kennt .+ schon, wirkt schwächer$/);
    expect(anspracheHinweis(gs, "M", spielerIn(gs, "m-diva"), "klartext")).toBe("verträgt keine Kritik");
  });

  it("die neutralen Saetze nennen den Preis und setzen das Pronomen ein", () => {
    const fleiss = spieler("a", ["Diligent"]);
    expect(anspracheHaltung({ ...fleiss, traitsPositive: [], gender: "f" }, "klartext").grund).toBe("schluckt die Ansage, aber es wurmt sie");
    expect(anspracheHaltung(spieler("c", ["Diligent"], ["Diva"]), "klartext").grund).not.toContain("{");
  });

  it("offen nur vor dem gewerteten Spieltag und nur mit der Regel; das Formziel kommt zu einem Teil an", () => {
    const gs = spielstand();
    expect(anspracheOffen(gs)).toBe(true);
    expect(anspracheOffen(spielstand({ teile: null }))).toBe(false);
    expect(anspracheOffen({ ...gs, seasonState: { ...gs.seasonState, menschenGebucht: ["season-1:md-1"] } } as GameState)).toBe(false);
    expect(anspracheFormNachSpieltag({ formziel: 5 })).toBe(1.5);
    expect(anspracheFormNachSpieltag({})).toBe(0);
  });
});

describe("Ansprache: Abnutzung und Fehlschlag (Teil ansprache-abnutzung)", () => {
  const neu = () => spielstand({ teile: ["gespraech", "ansprache-abnutzung"] });
  const gesprochen = (gs: GameState, playerId: string, ton: "loben" | "klartext") => ({
    seasonId: "season-1",
    matchdayId: "md-0",
    teamId: "M",
    playerId,
    ton,
    moral: 1,
  });
  const mit = (gs: GameState, eintraege: unknown[]) => ({ ...gs, seasonState: { ...gs.seasonState, ansprachen: eintraege } }) as GameState;

  it("je Spieler halbiert, egal welcher Ton; im Klub 5 % je Ansprache; schlechte Anteile bleiben", () => {
    const gs = neu();
    const fleiss = gs.players.find((p) => p.id === "m-fleiss")!;
    const frisch = anspracheWirkung(gs, "M", fleiss, "klartext");
    expect([frisch.formziel, frisch.risiko]).toEqual([15, 15]);
    // Vorher ein anderer Ton: alt waere das voll, neu 0,5 x 0,95.
    const zweite = anspracheWirkung(mit(gs, [gesprochen(gs, "m-fleiss", "loben")]), "M", fleiss, "klartext");
    expect(zweite.formziel).toBe(7.1);
    // Anderer Spieler: nur der Klubanteil.
    const andere = anspracheWirkung(mit(gs, [gesprochen(gs, "m-diva", "loben")]), "M", fleiss, "klartext");
    expect(andere.formziel).toBe(14.3);
    const diva = gs.players.find((p) => p.id === "m-diva")!;
    const stoert = anspracheWirkung(mit(gs, [gesprochen(gs, "m-diva", "klartext")]), "M", diva, "klartext");
    expect([stoert.moral, stoert.risiko]).toEqual([-6, 0]);
  });

  it("daneben heisst kein Bonus und Moral -3, sonst volle Wirkung; ueber viele Spieltage beides", () => {
    const ergebnisse = Array.from({ length: 40 }, (_, i) => {
      const gs = { ...neu(), season: { id: `s${i}`, matchdayIds: ["md-1"] } } as GameState;
      const r = gibAnsprache(gs, { teamId: "M", playerId: "m-fleiss", ton: "klartext" });
      if (!r.ok) throw new Error(r.fehler);
      return r.eintrag;
    });
    expect(ergebnisse.some((e) => e.daneben)).toBe(true);
    expect(ergebnisse.some((e) => !e.daneben)).toBe(true);
    for (const e of ergebnisse) expect([e.moral, e.formziel]).toEqual(e.daneben ? [-3, undefined] : [1, 15]);
  });

  it("ohne den Teil bleibt alles wie bisher", () => {
    const gs = spielstand();
    const fleiss = gs.players.find((p) => p.id === "m-fleiss")!;
    const w = anspracheWirkung(mit(gs, [gesprochen(gs, "m-fleiss", "loben")]), "M", fleiss, "klartext");
    expect([w.formziel, w.risiko]).toEqual([15, 0]);
  });
});
