import { describe, expect, it } from "vitest";

import { baueWarum, type WarumEingabe, type WarumSeite } from "@/lib/foundation/battle-arena/arena-warum";
import type { WarumSpieler } from "@/lib/foundation/battle-arena/arena-warum-daten";
import { gruppenVergleich } from "@/lib/foundation/battle-arena/arena-warum-vergleich";
import { fazit, kartenSatzKurz } from "@/lib/foundation/discipline-stage/spieltag-kurz";
import { buildMatchdaySummary } from "@/lib/foundation/matchday-summary";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { duelleNachLeistung } from "@/lib/lineups/duell-paarung";
import { kapitaensMomentText } from "@/lib/morale/kapitaens-moment-text";
import { schliesseErgebnisTeile, type ErgebnisTeile } from "@/lib/resolve/ergebnis-teile";
import { podPunkteText } from "@/lib/standings/pod-punkte";

const teile = (p: Partial<ErgebnisTeile> & { staerke: number; gesamt: number }): ErgebnisTeile =>
  schliesseErgebnisTeile({ quelle: "arena", form: 0, karte: 0, moral: 0, kapitaen: 0, verletzung: 0, ermuedung: 0, rolle: 0, ...p });
const exakt = (...werte: number[]): WarumSpieler[] => werte.map((v, i) => ({ playerId: `p${i}`, name: `S${i}`, eignung: { von: v, bis: v, exakt: true } }));
const grob = (von: number, n: number, breite = 10): WarumSpieler[] =>
  Array.from({ length: n }, (_, i) => ({ playerId: `g${i}`, name: `G${i}`, eignung: { von, bis: von + breite, exakt: false } }));
const seite = (id: string, t: ErgebnisTeile, spieler: WarumSpieler[]): WarumSeite => ({
  teamId: id,
  name: id === "ich" ? "Well Done" : "Crownless Kings",
  kurz: id === "ich" ? "W-D" : "C-K",
  daten: { teamId: id, teile: t, alt: null, karten: [], kapitaen: null, spieler },
  spieler,
});

/** Nennt der Satz einen Vorteil für mich? */
const FUER_MICH = /Deine |Dein |für dich|lagst du|Du lagst|Beim Gegner/;
/** Sagt er dazu, dass es nicht gereicht hat (oder wer stattdessen vorn lag)? */
const EHRLICH = /nicht gereicht|gereicht hat es nicht|Verloren hast du|hat das gereicht|Der Gegner|Crownless/;

describe("Warum: der Satz widerspricht dem Ergebnis nie", () => {
  const nebelFall = (fremd: Partial<ErgebnisTeile>) =>
    baueWarum({
      links: seite("ich", teile({ staerke: 150, form: 30, gesamt: 180 }), exakt(50, 50, 50)),
      rechts: seite("geg", teile({ staerke: 150, gesamt: 150, ...fremd }), grob(30, 3, 40)),
      ich: "links",
      ausgang: "rechts",
      disziplin: "Schach",
    })!;

  it("Nebel: erst was für den Gegner sprach, dann dass mein Vorteil nicht reichte", () => {
    expect(nebelFall({ kapitaen: 16, gesamt: 166 }).satz).toBe("Der Gegner lag beim Kapitän vorn. Dein Vorteil bei Form und Formkarten hat nicht gereicht.");
  });

  it("Nebel ohne sichtbaren Grund für den Sieger", () => {
    expect(nebelFall({}).satz).toBe("Form und Formkarten sprachen für dich, gereicht hat es nicht. Entschieden hat es sich im Spiel selbst.");
  });

  it("Eigenschaft: bei Niederlage nie allein ein Vorteil für mich", () => {
    let seed = 7;
    const zufall = (min: number, max: number) => {
      seed = (seed * 48271) % 2147483647;
      return min + (seed % (max - min + 1));
    };
    const satzTeile = () => {
      const t = { staerke: zufall(80, 220), form: zufall(-25, 25), kapitaen: zufall(-10, 10), ermuedung: zufall(-12, 0), verletzung: zufall(-3, 0) * 5, rolle: zufall(-15, 15) };
      return teile({ ...t, gesamt: t.staerke + t.form + t.kapitaen + t.ermuedung + t.verletzung + t.rolle });
    };
    for (let i = 0; i < 3000; i += 1) {
      const e: WarumEingabe = {
        links: seite("ich", satzTeile(), exakt(50, 50, 50)),
        rechts: seite("geg", satzTeile(), zufall(0, 1) ? grob(zufall(20, 60), 3, zufall(5, 50)) : exakt(zufall(20, 70), 50, 50)),
        ich: "links",
        ausgang: "rechts",
        platz: zufall(0, 1) ? { eigen: zufall(2, 4), von: 4 } : null,
        disziplin: "Schach",
      };
      const satz = baueWarum(e)!.satz;
      if (FUER_MICH.test(satz)) expect(satz).toMatch(EHRLICH);
      // dieselbe Lage gespiegelt: der Betrachter steht rechts und verliert
      const gespiegelt = baueWarum({ ...e, links: e.rechts, rechts: e.links, ich: "rechts", ausgang: "links" })!.satz;
      expect(gespiegelt).toBe(satz);
    }
  });
});

describe("Vergleichsteam in der Gruppe", () => {
  const reihe = [
    { teamId: "a", platz: 3 },
    { teamId: "b", platz: 1 },
    { teamId: "c", platz: 2 },
    { teamId: "d", platz: 4 },
  ];
  it("gegen den Gruppensieger, als Sieger gegen den Zweiten", () => {
    expect(gruppenVergleich(reihe, "a")).toEqual({ linksId: "a", rechtsId: "b", platz: { eigen: 3, von: 4 }, ausgang: "rechts" });
    expect(gruppenVergleich(reihe, "b")).toMatchObject({ rechtsId: "c", ausgang: "links" });
    expect(gruppenVergleich(reihe, "x")).toMatchObject({ linksId: "b", rechtsId: "c", platz: null });
    expect(gruppenVergleich([reihe[0]!], "a")).toBeNull();
  });
  it("Kartensatz nennt das verglichene Team, das Fazit die Disziplin", () => {
    expect(kartenSatzKurz([{ wert: 4 }], [], "The Giants")).toBe("Du hast eine Pluskarte gelegt, The Giants keine Formkarte.");
    const s = { eigen: null, gegen: null, abstand: null, abstandText: null };
    expect(fazit({ d: [{ ...s, ausgang: "s", platz: null }, { ...s, ausgang: null, platz: 3 }] }, ["Football", "Takeshi"])).toBe("Sieg in Football, Platz 3 in Takeshi");
  });
});

describe("Kapitän in der anderen Disziplin", () => {
  it("sagt, wo er spielt, statt Bank", () => {
    const moment = { art: "nerven", ton: "plus", traegerId: "z", traegerName: "Zorp", stufe: 2, form: 0.5, kapitaenAufgestellt: false, gegnerTeamIds: [] } as const;
    const t = kapitaensMomentText({ ...moment, gegnerTeamIds: [] }, { name: "Zorp", gender: "m" }, null, "Football");
    expect(t.satz).toContain("Zorp spielt heute in Football, nicht hier: halbe Wirkung.");
    expect(t.satz).not.toContain("Bank");
    expect(t.chips).toContain("Kapitän in anderer Disziplin: halb");
  });
});

describe("Duelle nach Leistung", () => {
  const stand = (modus: "solo" | "team", extra: Record<string, unknown> = {}) =>
    ({
      scenarioMeta: { gameMode: "battle" },
      season: { id: "s1" },
      seasonState: {
        seasonId: "s1",
        wertungsModi: { seasonId: "s1", modi: { wettessen: modus, spurt: modus, showcase: modus, gewichtheben: "solo" } },
        ...extra,
      },
    }) as never;

  it("nur Solo-Duelle mit Platz-Paarung", () => {
    expect(duelleNachLeistung(stand("solo"), "wettessen", "md-1")).toBe(true);
    expect(duelleNachLeistung(stand("solo"), "spurt", "md-1")).toBe(true);
    expect(duelleNachLeistung(stand("team"), "spurt", "md-1")).toBe(false);
    expect(duelleNachLeistung(stand("solo"), "gewichtheben", "md-1")).toBe(false);
  });
});

describe("Vierergruppen-Punkte", () => {
  it("3 für den Sieg bei großen Disziplinen", () => {
    expect(podPunkteText(2)).toBe("2-1-0-0");
    expect(podPunkteText(3)).toBe("3-1-0-0");
  });
});

describe("Tagesrang je Liga", () => {
  it("zählt innerhalb der eigenen Liga und nennt ihre Größe", () => {
    const gameState = createFreshSeasonOneGameState();
    const [a, b, c, d] = gameState.teams;
    gameState.seasonState.leagueByTeamId = Object.fromEntries(
      gameState.teams.map((t) => [t.teamId, t === c || t === d ? "liga2" : "liga1"]),
    ) as never;
    gameState.season.matchdayIds = ["matchday-1"];
    gameState.matchdayState.matchdayId = "matchday-1";
    gameState.seasonState.matchdayResults = [
      { id: "r1", seasonId: gameState.season.id, matchdayId: "matchday-1", status: "preview_applied", createdAt: "2026-06-06", updatedAt: "2026-06-06" },
    ] as never;
    const ligaEins = gameState.teams.filter((t) => t !== c && t !== d).length;
    const zeilen = new Map(buildMatchdaySummary(gameState, { matchdayId: "matchday-1" }).teamRows.map((z) => [z.teamId, z]));
    expect(zeilen.get(a!.teamId)!.ligaGroesse).toBe(ligaEins);
    expect(zeilen.get(c!.teamId)!.ligaGroesse).toBe(2);
    expect(zeilen.get(d!.teamId)!.liga).toBe("liga2");
  });

  it("ohne Liga-Split bleibt alles wie bisher", () => {
    const gameState = createFreshSeasonOneGameState();
    gameState.seasonState.leagueByTeamId = undefined;
    expect(buildMatchdaySummary(gameState).teamRows[0]!.ligaTagesrang).toBeUndefined();
  });
});
