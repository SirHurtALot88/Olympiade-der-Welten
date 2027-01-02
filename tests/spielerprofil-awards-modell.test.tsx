/**
 * REITER „AWARDS“ (22.12., Mockup profilseiten-22-12/awards.html): volle Rangfolge aus derselben Vergabe-Rechnung, Mitschreiben beim Buchen,
 * das Ansichts-Modell (Saisonspalten, Zwischenstand, Vitrine, Sichtbarkeit) und die gerenderte Award-Tafel der Karriereseite (23.12.).
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AwardsTafel } from "@/app/foundation/spielerprofil/karriere/AwardsTafel";
import { AWARD_EMBLEM } from "@/lib/awards/emblem-zuordnung";
import { awardKarten, RENNEN_AUF_KARTE_BIS, siegZeilen } from "@/lib/foundation/spielerprofil-karriere-awards";
import { awardsRegelFuerNeueSaison } from "@/lib/awards/awards-regel";
import {
  berechneAwards,
  bucheAwards,
  type AwardsRangfolge,
} from "@/lib/awards/awards-vergabe";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { LeadersModell } from "@/lib/foundation/leaders-modern";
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
      ? { ranglisten: { mvp: [["a", 50], ["b", 41], ["c", 30], ["d", 20]], schnaeppchen: [["c", 3], ["d", 2]] } }
      : {}),
    gebuchtAm: "x",
  },
});

function spielstand(rang = true): GameState {
  return {
    season: { id: "season-2", name: "Saison 2", matchdayIds: ["m1", "m2"] },
    seasonState: { seasonId: "season-2", seasonSnapshots: [vorsaison(rang)], awardsRegel: awardsRegelFuerNeueSaison("season-2"), mvsErsatz: { seasonId: "season-2", ursprung: "neu", wechsel: [{ ab: null, format: "neu" }] }, standings: {} },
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

  it("die Buchung schreibt die Rangliste mit, die der Reiter liest", () => {
    const gebucht = bucheAwards(spielstand(), { modell: MODELL, jetzt: "x" });
    const v = gebucht.seasonState.awardsVergabe!;
    expect(v.ranglisten!.mvp!.map(([id]) => id)).toEqual(IDS);
    expect(v.spieler.filter((z) => z.awardId === "mvp").map((z) => z.playerId)).toEqual(["a", "b", "c"]);
  });
});

describe("Ansichts-Modell des Reiters", () => {
  it("altes Spiel: die nach MVS vergebene Krone wird nicht mehr gezeigt", () => {
    const gs = spielstand();
    delete (gs.seasonState as { mvsErsatz?: unknown }).mvsErsatz;
    const m = baueAwardsReiterModell(gs, "a", { saisonStand: saisonStand(gs), betrachterTeamId: null });
    expect(m.zeilen.some((z) => z.id === "rb-mvs")).toBe(false);
  });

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
    expect(z.titel.map((t) => t.label)).toEqual(["Medaillen-Krone", "Meisterschale"]);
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

describe("Award-Tafel der Karriereseite", () => {
  const tafel = (m: ReturnType<typeof baue>, sds: number | null = 2) => renderToStaticMarkup(<AwardsTafel playerId="a" name="Spieler a" geschlecht="f" sds={sds} vorgabe={m} />);

  it("eine Karte je Auszeichnung, gewonnene mit Saison und Stufe, ohne Platz im Rennen", () => {
    const m = baue("a");
    const karten = awardKarten(m);
    expect(karten.map((k) => k.id).sort()).toEqual(m.zeilen.map((z) => z.id).sort());
    const mvp = karten.find((k) => k.id === "mvp")!;
    expect(mvp.siegZeilen).toEqual([{ stufe: 1, text: "S1 · Gold" }]);
    // Gewonnene stehen vorn.
    expect(karten.slice(0, karten.filter((k) => k.siege.length).length).every((k) => k.siege.length > 0)).toBe(true);
    const html = tafel(m);
    expect(html).toContain("/sprites/awards/mvp-gold.png");
    expect(html).toContain("S1 · Gold");
    expect(html).toContain("Spieler des Spiels");
    expect(html).not.toContain("PP-Krone");
    expect(html).not.toContain("wk ");
  });

  it("auf der Karte steht der laufende Platz nur unter den besten zehn", () => {
    for (const id of ["a", "b", "c", "d", "e"]) {
      for (const k of awardKarten(baue(id))) {
        const j = k.zeile.jetzt;
        if (k.imRennen != null) expect(k.imRennen).toBeLessThanOrEqual(RENNEN_AUF_KARTE_BIS);
        if (j.art === "rang" && j.rang! > RENNEN_AUF_KARTE_BIS) expect(k.imRennen).toBeNull();
        if (j.gebucht) expect(k.imRennen).toBeNull();
      }
    }
  });

  it("viele Siege derselben Stufe werden gezaehlt, Stufen bleiben getrennt", () => {
    const siege = [1, 2, 3, 4].map((n) => ({ kurz: `S${n}`, stufe: 1 as const })).concat([{ kurz: "S5", stufe: 2 as never }]);
    expect(siegZeilen(siege)).toEqual([
      { stufe: 1, text: "4× · Gold" },
      { stufe: 2, text: "S5 · Silber" },
    ]);
  });

  it("erste Saison ohne Vergabe: alle Karten offen", () => {
    const gs = spielstand();
    gs.seasonState.seasonSnapshots = [];
    const m = baueAwardsReiterModell(gs, "a", { saisonStand: saisonStand(gs) });
    expect(awardKarten(m).every((k) => k.siege.length === 0)).toBe(true);
    const html = tafel(m, 0);
    // Offene Karten nennen keine Stufe, auch nicht im Tooltip des Zeichens.
    expect(html).not.toContain(" · Gold");
    expect(html).not.toMatch(/<b class="is-[123]">/);
    expect(html).toContain("is-offen");
  });
});
