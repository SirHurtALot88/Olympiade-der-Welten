/**
 * REITER „AWARDS“ (22.12., Mockup profilseiten-22-12/awards.html): volle Rangfolge aus derselben Vergabe-Rechnung, Mitschreiben beim Buchen,
 * das Ansichts-Modell (Saisonspalten, Zwischenstand, Vitrine, Sichtbarkeit) und der gerenderte Reiter.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { TabAchievements } from "@/app/foundation/spielerprofil/TabAchievements";
import type { SpielerprofilModell } from "@/app/foundation/spielerprofil/use-spielerprofil-modell";
import { AWARD_EMBLEM } from "@/app/foundation/spielerprofil/awards/emblem-zuordnung";
import { awardsRegelFuerNeueSaison } from "@/lib/awards/awards-regel";
import {
  AWARDS_RANG_MAX,
  berechneAwards,
  bucheAwards,
  komprimiereRangfolge,
  type AwardsRangfolge,
} from "@/lib/awards/awards-vergabe";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { LeadersModell } from "@/lib/foundation/leaders-modern";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import {
  baueAwardsReiterModell,
  fasseAwardsZusammen,
  sortiereAwardZeilen,
  vitrine,
  type AwardsSaisonStand,
} from "@/lib/foundation/spielerprofil-awards-modell";
import { existsSync } from "node:fs";
import { join } from "node:path";

const DISZ = [
  { id: "d-pow", name: "Kraft", achse: "pow", spielerJeTeam: 1, pod: false },
  { id: "d-spe", name: "Lauf", achse: "spe", spielerJeTeam: 1, pod: false },
  { id: "d-men", name: "Schach", achse: "men", spielerJeTeam: 1, pod: false },
  { id: "d-soc", name: "Show", achse: "soc", spielerJeTeam: 1, pod: false },
] as const;

/** Fuenf Spieler: a fuehrt, e ist Letzter. */
const IDS = ["a", "b", "c", "d", "e"];
const BUCHUNGEN = IDS.flatMap((playerId, i) => [
  { spieltag: 1, playerId, disziplinId: "d-spe", pp: 5 - i },
  { spieltag: 2, playerId, disziplinId: "d-pow", pp: (5 - i) / 2 },
]);

const MODELL = {
  gebuchteSpieltage: 2,
  spieltageGesamt: 20,
  gespielteSpieltage: [1, 2],
  tagesanker: {},
  ownTeamId: null,
  disziplinen: DISZ.map((d) => ({ ...d })),
  disziplinenJeSpieltag: {},
  teams: [],
  spieler: IDS.map((id) => ({ id, teamId: "T1", name: id })),
  buchungen: BUCHUNGEN.map((b) => ({ ...b, platz: 1, mvp: false })),
  einsaetze: [],
} as unknown as LeadersModell;

const vorsaison = (rang: boolean) => ({
  seasonId: "season-1",
  seasonName: "Saison 1",
  archivedAt: "x",
  finalStandings: [{ teamId: "T1", teamCode: "T1", teamName: "Team Eins", rank: 1, leagueTier: "liga1" }],
  playerPerformances: IDS.map((playerId, i) => ({ playerId, playerName: playerId, teamId: "T1", teamName: "Team Eins", appearances: 10, totalPoints: 50 - i, powPoints: 1, spePoints: 9 })),
  seasonAwards: [{ awardId: "mvs_king", label: "MVS-Krone", category: "player", winnerType: "player", winnerId: "a", winnerName: "a", value: 90, reason: "90 MVS" }],
  awardsVergabe: {
    seasonId: "season-1",
    spieler: [
      { awardId: "mvp", playerId: "a", stufe: 1, wert: 50, text: "50 PP in der Saison", teamId: "T1" },
      { awardId: "mvp", playerId: "b", stufe: 2, wert: 41, text: "41 PP in der Saison", teamId: "T1" },
    ],
    tage: { d: { tag: 2, team: 3 } },
    wirkung: { a: { moral: 8, werbewert: 10, text: "Awards" } },
    ...(rang
      ? { rang: { mvp: { ids: ["a", "b", "c", "d"], w1: 50, w2: 41 }, schnaeppchen: { ids: ["c", "d"], w1: 3, w2: 2 } } }
      : {}),
    gebuchtAm: "x",
  },
});

function spielstand(rang = true): GameState {
  return {
    season: { id: "season-2", name: "Saison 2", matchdayIds: ["m1", "m2"] },
    seasonState: { seasonId: "season-2", seasonSnapshots: [vorsaison(rang)], awardsRegel: awardsRegelFuerNeueSaison("season-2"), standings: {} },
    rosters: IDS.map((playerId, i) => ({ playerId, teamId: "T1", salary: i + 1 })),
    players: IDS.map((id) => ({ id, name: `Spieler ${id}`, ovr: 60, rating: 60 })),
    teams: [{ teamId: "T1", name: "Team Eins", shortCode: "T1", logoPath: null }],
    disciplines: [],
    transferHistory: [],
  } as unknown as GameState;
}

function saisonStand(gameState: GameState): AwardsSaisonStand {
  const rang: AwardsRangfolge = {};
  const live = berechneAwards({ gameState, modell: MODELL }, { rang });
  return { modell: MODELL, rang, live, rueckblick: null };
}

const baue = (id: string, opts: { verdeckt?: boolean; rang?: boolean; betrachterTeamId?: string | null } = {}) => {
  const gs = spielstand(opts.rang ?? true);
  return baueAwardsReiterModell(gs, id, { saisonStand: saisonStand(gs), verdeckt: opts.verdeckt, betrachterTeamId: opts.betrachterTeamId ?? null });
};
const zeile = (m: ReturnType<typeof baue>, id: string) => m.zeilen.find((z) => z.id === id)!;

describe("Rangfolge aus der Vergabe-Rechnung", () => {
  it("aendert die Vergabe nicht und liefert die ganze Liste", () => {
    const gs = spielstand();
    const ohne = berechneAwards({ gameState: gs, modell: MODELL });
    const rang: AwardsRangfolge = {};
    const mit = berechneAwards({ gameState: gs, modell: MODELL }, { rang });
    expect(mit).toEqual(ohne);
    expect(rang.mvp!.map((x) => x.id)).toEqual(IDS);
    expect(rang.spe!.map((x) => x.wert)).toEqual([5, 4, 3, 2, 1]);
    // All-Star: erst die Sitze in Reihenfolge der Vergabe, dann die uebrigen der Farbe.
    expect(rang["allstar-spe"]!.map((x) => x.id)).toEqual(IDS);
    expect(rang["allstar-pow"]).toEqual([]);
  });

  it("kompakt: hoechstens die besten 150, Werte von Platz 1 und 2", () => {
    const lang = Array.from({ length: 200 }, (_, i) => ({ id: `p${i}`, wert: 200 - i }));
    const k = komprimiereRangfolge({ mvp: lang, "allstar-spe": lang, soc: [] });
    expect(k.mvp!.ids).toHaveLength(AWARDS_RANG_MAX);
    expect(k.mvp).toMatchObject({ w1: 200, w2: 199 });
    expect(k["allstar-spe"]!.ids.length).toBeLessThanOrEqual(40);
    expect(k.soc).toBeUndefined();
  });

  it("die Buchung schreibt die Rangfolge mit", () => {
    const gebucht = bucheAwards(spielstand(), { modell: MODELL, jetzt: "x" });
    const v = gebucht.seasonState.awardsVergabe!;
    expect(v.rang!.mvp).toEqual({ ids: IDS, w1: 7.5, w2: 6 });
    expect(v.spieler.filter((z) => z.awardId === "mvp").map((z) => z.playerId)).toEqual(["a", "b", "c"]);
  });
});

describe("Ansichts-Modell des Reiters", () => {
  it("vergangene Saison: Medaille mit Vergleich, Rang ohne Podest, Sieger des Rueckblicks, Meisterschale", () => {
    const a = baue("a");
    expect(a.saisons.map((s) => s.kurz)).toEqual(["S1"]);
    expect(zeile(a, "mvp").zellen[0]).toMatchObject({ art: "gewonnen", stufe: 1, rang: 1, wertText: "50,0 PP", vergleich: { rang: 2, name: "Spieler b" } });
    expect(zeile(a, "mvp").zellen[0]!.begruendung).toContain("9,0 vor dem Zweiten");
    expect(zeile(a, "rb-mvs").zellen[0]).toMatchObject({ art: "gewonnen", stufe: 1 });
    expect(zeile(a, "meister").zellen[0]).toMatchObject({ art: "gewonnen", rang: 1 });
    const d = baue("d");
    expect(zeile(d, "mvp").zellen[0]).toMatchObject({ art: "rang", rang: 4, vergleich: { rang: 1, name: "Spieler a" } });
    expect(zeile(d, "mvp").best).toEqual({ text: "4.", saison: "S1" });
  });

  it("alte Vergabe ohne Rangliste: nichts geschaetzt, Grund dabei", () => {
    const d = baue("d", { rang: false });
    expect(zeile(d, "mvp").zellen[0]).toMatchObject({ art: "leer", rang: null });
    expect(zeile(d, "mvp").zellen[0]!.grund).toContain("nicht gespeichert");
  });

  it("es gibt keine PP-Krone, und jede Zeile hat ein vorhandenes Emblem", () => {
    const a = baue("a");
    expect(a.zeilen.some((z) => /PP-Krone/.test(z.label))).toBe(false);
    for (const z of a.zeilen) {
      expect(AWARD_EMBLEM[z.id], z.id).toBeTruthy();
      expect(existsSync(join(process.cwd(), "public", "sprites", "awards", `${AWARD_EMBLEM[z.id]}-gold.png`)), z.id).toBe(true);
    }
  });

  it("Zwischenstand: Rang, Wert, was bis Platz 3 fehlt und wer fuehrt", () => {
    const e = baue("e");
    expect(zeile(e, "mvp").jetzt).toMatchObject({ art: "rang", rang: 5, wert: 1.5, drin: false, grenze: 4.5, fehlt: 3, fuehrt: { name: "Spieler a" } });
    const b = baue("b");
    expect(zeile(b, "mvp").jetzt).toMatchObject({ drin: true, fehlt: null, vorsprung: 3 });
    expect(zeile(b, "men").jetzt).toMatchObject({ art: "aus", grund: "Kein Einsatz in Mental." });
    expect(zeile(b, "rookie").jetzt).toMatchObject({ art: "aus", grund: "Nur in der ersten Saison." });
  });

  it("fremder Spieler: Gehalt, Werbegeld und Zuwachs verraten nichts, vergebene Awards bleiben oeffentlich", () => {
    const fremd = baue("d", { verdeckt: true });
    for (const id of ["schnaeppchen", "fanliebling", "mip"]) {
      expect(zeile(fremd, id).jetzt).toMatchObject({ art: "verdeckt", rang: null, wert: null, wertText: null, fuehrt: null });
    }
    expect(zeile(fremd, "schnaeppchen").zellen[0]).toMatchObject({ art: "leer", rang: null });
    expect(zeile(fremd, "mvp").zellen[0]).toMatchObject({ art: "rang", rang: 4 });
    // Auch der Zwischenstand „Bester Transfer“ haengt am Marktwert.
    const gs = spielstand();
    const rueckblick = { player_of_the_season: ["d"], mvs_king: ["d"], discipline_monster: ["d"], best_transfer: ["d"], tabelle: new Map() };
    const stand = { ...saisonStand(gs), rueckblick } as unknown as AwardsSaisonStand;
    const offen = baueAwardsReiterModell(gs, "d", { saisonStand: stand });
    const zu = baueAwardsReiterModell(gs, "d", { saisonStand: stand, verdeckt: true });
    expect(zeile(offen, "rb-transfer").jetzt).toMatchObject({ art: "rang", rang: 1 });
    expect(zeile(zu, "rb-transfer").jetzt).toMatchObject({ art: "verdeckt", rang: null });
    expect(zeile(zu, "rb-mvs").jetzt).toMatchObject({ art: "rang", rang: 1 });
    // Der Fuehrende einer verdeckbaren Wertung traegt ohne eigenes Team keine Zahl.
    const ohneTeam = baue("b");
    expect(zeile(ohneTeam, "schnaeppchen").jetzt).toMatchObject({ grenze: null, spitze: null, fuehrt: { wertText: null } });
    const eigen = baue("b", { betrachterTeamId: "T1" });
    expect(zeile(eigen, "schnaeppchen").jetzt.fuehrt!.wertText).toContain("PP je C");
    // Auch der Abstand bis Platz 3 verraet keine fremde Zahl.
    expect(zeile(baue("e"), "schnaeppchen").jetzt).toMatchObject({ rang: 5, fehlt: null, grenze: null, grenzeVerdeckt: true });
    expect(zeile(baue("e", { betrachterTeamId: "T1" }), "schnaeppchen").jetzt).toMatchObject({ rang: 5, grenzeVerdeckt: false, fehlt: expect.any(Number) });
  });

  it("Zusammenfassung, Vitrine, Wirkung und Spieltage", () => {
    const a = baue("a");
    const z = fasseAwardsZusammen(a);
    expect(z.liga).toMatchObject({ gold: 1, silber: 0, gesamt: 1 });
    expect(z.titel.map((t) => t.label)).toEqual(["MVS-Krone", "Meisterschale"]);
    expect(z.besteSaison).toMatchObject({ kurz: "S1", n: 3 });
    expect(vitrine(a).map((p) => p.id)).toEqual(["mvp", "rb-mvs", "meister"]);
    expect(a.wirkung).toMatchObject({ moral: 8, werbewert: 10 });
    expect(baue("d").spieltag.laufbahn).toBe(2);
  });

  it("Sortieren: fehlende Werte stehen unten, auch umgekehrt", () => {
    const a = baue("a");
    for (const umgekehrt of [false, true]) {
      const sortiert = sortiereAwardZeilen(a.zeilen, "rang", umgekehrt);
      const ohne = sortiert.findIndex((x) => x.jetzt.rang == null);
      expect(sortiert.slice(ohne).every((x) => x.jetzt.rang == null)).toBe(true);
    }
    expect(sortiereAwardZeilen(a.zeilen, "gewonnen", false)[0]!.id).toBe("mvp");
  });
});

describe("Reiter", () => {
  const data = { playerId: "a", name: "Spieler a", gender: "f", teamName: "Team Eins", race: "Human", className: null, portraitUrl: null } as unknown as PlayerDetailDrawerData;
  const profil = { alter: 25, gameState: null } as unknown as SpielerprofilModell;

  it("rendert Tabelle, Im Rennen, Vitrine und Rekorde", () => {
    const html = renderToStaticMarkup(<TabAchievements data={data} modell={profil} vorgabe={baue("a")} />);
    for (const teil of ["awards-tabelle", "awards-rennen", "awards-vitrine", "awards-rekorde", "award-mvp-s1", "awards-pokal-mvp", "spielerprofil-kachel-wirkung"]) {
      expect(html).toContain(teil);
    }
    expect(html).toContain("/sprites/awards/mvp-gold.png");
    expect(html).not.toContain("PP-Krone");
  });

  it("erste Saison ohne Vergabe: Zwischenstand traegt die Seite, die Vitrine zeigt leere Plaetze", () => {
    const gs = spielstand();
    gs.seasonState.seasonSnapshots = [];
    const m = baueAwardsReiterModell(gs, "a", { saisonStand: saisonStand(gs) });
    expect(m.saisons).toEqual([]);
    const html = renderToStaticMarkup(<TabAchievements data={data} modell={profil} vorgabe={m} />);
    expect(html).toContain("spa-st--erste");
    expect(html).not.toContain("awards-sort-gewonnen");
    expect(html).toContain("Sie hat noch nichts gewonnen");
  });

  it("viele Saisons: nur die neuesten im Bild, aeltere ueber den Pfeil", () => {
    const gs = spielstand();
    gs.season.id = "season-13";
    gs.seasonState.seasonId = "season-13";
    gs.seasonState.seasonSnapshots = Array.from({ length: 12 }, (_, i) => ({ ...vorsaison(true), seasonId: `season-${i + 1}` })) as never;
    const m = baueAwardsReiterModell(gs, "a", { saisonStand: saisonStand(gs) });
    expect(m.saisons).toHaveLength(12);
    const html = renderToStaticMarkup(<TabAchievements data={data} modell={profil} vorgabe={m} />);
    expect(html).toContain("award-mvp-s12");
    expect(html).not.toContain("award-mvp-s4\"");
    expect(html).toContain("awards-aelter");
  });
});
