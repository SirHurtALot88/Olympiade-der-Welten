/**
 * Reiter „Disziplinen“ im Spielerprofil (Modell). Schwerpunkt: unter Scouting-Nebel und Spannen verrät das Modell nichts über den wahren Wert —
 * nicht in der Anzeige, nicht in der Sortierung, nicht in den Ecken, Hovern (alles kommt aus dem Modell) oder der Kaderliste.
 */
import { describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { NETZ_DISZIPLIN_IDS } from "@/lib/foundation/disziplin-netz-modell";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { berechneSpielerRaenge, baueLigaFelder, grobBereich, type SpielerRaenge } from "@/lib/foundation/spielerprofil-modell";
import {
  EIGNUNG_ANKER,
  baueDisziplinenModell,
  fasseZusammen,
  laufbahnZeile,
  sortiereZeilen,
  type DisziplinenEingabe,
} from "@/lib/foundation/spielerprofil-disziplinen-modell";
import { mapRankToDisciplineStat } from "@/lib/player-formulas/discipline-rating-engine";
import { playerGeneratorAttributeKeys } from "@/lib/player-generator/official-discipline-weights";

const DISZIPLINEN = NETZ_DISZIPLIN_IDS.map((id) => ({ id, name: id, category: "power", playerCount: id === "basketball" ? 6 : 2 }));

function spieler(id: string, basis: number, streuung = 0): Player {
  const werte = Object.fromEntries(NETZ_DISZIPLIN_IDS.map((d, i) => [d, basis + (i % 5) * streuung]));
  return { id, name: id, disciplineRatings: werte, currentDisciplineValues: werte } as unknown as Player;
}

const TEAM: Record<string, string> = { ich: "t1", a: "t1", b: "t1", c: "t2", d: "t2" };

function zustand(ichBasis: number): GameState {
  return {
    season: { id: "season-3", name: "Season 3", currentMatchday: 3, matchdayIds: ["matchday-1", "matchday-2", "matchday-3", "matchday-4"] },
    seasonState: { seasonId: "season-3", matchdayResults: [], disciplineResults: [], playerDisciplinePerformances: [], seasonSnapshots: [], lineupDrafts: [] },
    matchdayState: { matchdayId: "matchday-3", status: "planning" },
    disciplines: DISZIPLINEN,
    players: [spieler("ich", ichBasis, 1), spieler("a", 80), spieler("b", 40), spieler("c", 70), spieler("d", 30)],
    teams: [{ teamId: "t1" }, { teamId: "t2" }],
    rosters: Object.entries(TEAM).map(([playerId, teamId]) => ({ id: `r-${playerId}`, playerId, teamId })),
  } as unknown as GameState;
}

type DatenZeile = PlayerDetailDrawerData["disciplineValues"][number];

function daten(ichBasis: number, extra: Partial<DatenZeile> = {}): PlayerDetailDrawerData {
  return {
    playerId: "ich",
    name: "Ich",
    teamId: "t1",
    disciplineValues: NETZ_DISZIPLIN_IDS.map((id, i) => ({
      id,
      label: id,
      category: "power",
      value: ichBasis + (i % 5),
      seasonPoints: 4.2,
      seasonPointsRank: 3,
      seasonAppearances: 1,
      allTimePoints: 12.5,
      allTimePointsRank: 7,
      allTimeAppearances: 4,
      disciplineDelta: 0.4,
      playerCount: id === "basketball" ? 6 : 2,
      laufbahn: {
        disciplineId: id,
        careerAppearances: 4,
        career: {},
        seasons: [
          { seasonId: "season-2", seasonName: "S2", isActiveSeason: false, appearances: 4, counters: { starts: 4, siege: 1, silber: 2, bronze: 0, top10: 3, top25: 4, top50: 4, rangSumme: 20, bestRang: 1, podien: 3 } },
        ],
      },
      ...extra,
    })) as unknown as DatenZeile[],
    attributeStats: playerGeneratorAttributeKeys.map((key) => ({ key, label: key, value: ichBasis, ratingLabel: null, rangeLabel: null })),
    injuryHistoryRows: [],
  } as unknown as PlayerDetailDrawerData;
}

function eingabe(ichBasis: number, ueber: Partial<DisziplinenEingabe> = {}, raengeFest?: SpielerRaenge): DisziplinenEingabe {
  const gameState = zustand(ichBasis);
  const data = daten(ichBasis);
  const ids = NETZ_DISZIPLIN_IDS as string[];
  return {
    data,
    gameState,
    nebel: false,
    nebelBreite: 0,
    spannen: null,
    raenge: raengeFest ?? berechneSpielerRaenge(gameState, "ich", ids),
    liga: baueLigaFelder(gameState, "t1", ids, () => 50),
    werte: Object.fromEntries(playerGeneratorAttributeKeys.map((k) => [k, ichBasis])),
    eigen: true,
    wertText: (_id, w) => (ueber.nebel ? grobBereich(w, (ueber.nebelBreite ?? 10) as 5 | 10) ?? "?" : w == null ? "–" : String(w)),
    ...ueber,
  };
}

/** Nebel wie in der App: die Attributwerte sind verdeckt. */
function nebelEingabe(ichBasis: number, raenge: SpielerRaenge): DisziplinenEingabe {
  const e = eingabe(ichBasis, { nebel: true, nebelBreite: 10, werte: {} }, raenge);
  e.data.attributeStats = e.data.attributeStats.map((s) => ({ ...s, value: null }));
  return e;
}

describe("Disziplinen-Modell: eigener Spieler", () => {
  const modell = baueDisziplinenModell(eingabe(60));

  it("die im Hover genannten Stützstellen stimmen mit der Platz-Tabelle der Eignung überein", () => {
    for (const anker of EIGNUNG_ANKER) expect(mapRankToDisciplineStat(anker.platz)).toBe(anker.wert);
  });

  it("führt alle 20 Disziplinen und die acht Ecken", () => {
    expect(modell.zeilen).toHaveLength(20);
    expect(modell.ecken).toHaveLength(8);
    expect(modell.saisonNummer).toBe(3);
  });

  it("rechnet Kaderliste, Stamm und Abstand zur Liga-Mitte", () => {
    const zeile = modell.zeilen.find((z) => z.id === "tdm")!;
    const liste = modell.kaderListe!("tdm");
    expect(liste.map((e) => e.playerId)).toEqual(["a", "ich", "b"]);
    expect(liste.find((e) => e.ich)!.platz).toBe(2);
    expect(zeile.kader).toMatchObject({ rang: 2, stamm: true });
    expect(zeile.ligaDelta).toBeCloseTo(zeile.wert.von! - zeile.ligaMittel!, 1);
  });

  it("erfindet keine Werte: ohne Ergebnisse der Saison bleiben PP, Ø Platz und bester Platz leer", () => {
    const z = modell.zeilen[0]!;
    expect(z.saison.pp).toBeNull();
    expect(z.saison.oePlatz).toBeNull();
    expect(z.saison.bester).toBeNull();
    expect(z.saison.einsaetze).toBe(0);
  });

  it("Laufbahn: Medaillen, Top 10 und Ø Platz aus den Zählern, All-Time-PP und -Rang aus den Disziplin-Daten", () => {
    expect(modell.zeilen[0]!.laufbahn).toMatchObject({ einsaetze: 4, pp: 12.5, ppRang: 7, gold: 1, silber: 2, bronze: 0, top10: 3, oePlatz: 5, bestRang: 1 });
  });

  it("Saisons ohne Platz-Zähler lassen Silber und Top 10 offen statt 0 zu behaupten", () => {
    const zeile = daten(60).disciplineValues[0]!;
    zeile.laufbahn!.seasons[0]!.counters = { starts: 4, siege: 1, podien: 3, rangSumme: 20 };
    expect(laufbahnZeile(zeile)).toMatchObject({ gold: 1, silber: null, bronze: null, podium: 2, top10: null });
  });

  it("zeigt „gesetzt“ nur beim eigenen Team", () => {
    const e = eingabe(60);
    const plan = baueDisziplinenModell(e).zeilen.find((z) => z.naechster)!;
    e.gameState!.seasonState.lineupDrafts = [
      { seasonId: "season-3", teamId: "t1", matchdayId: `matchday-${plan.naechster!.spieltag}`, entries: [{ playerId: "ich", disciplineId: plan.id }] },
    ] as never;
    expect(baueDisziplinenModell(e).zeilen.find((z) => z.id === plan.id)!.naechster!.gesetzt).toBe(true);
    expect(baueDisziplinenModell({ ...e, eigen: false }).zeilen.find((z) => z.id === plan.id)!.naechster!.gesetzt).toBe(false);
  });

  it("markiert Verletzungs-Tage auch in der Zukunft und überspringt sie beim nächsten Termin", () => {
    const e = eingabe(60);
    e.data.injuryHistoryRows = [{ seasonId: "season-3", matchdayId: "matchday-2", matchdaysMissed: 3, diagnose: "Knie" }] as never;
    const zeilen = baueDisziplinenModell(e).zeilen;
    const imAusfall = zeilen.flatMap((z) => z.saison.termine.filter((t) => t.spieltag >= 3 && t.spieltag <= 5));
    expect(imAusfall.length).toBeGreaterThan(0);
    for (const t of imAusfall) expect(t).toMatchObject({ status: "verletzt", diagnose: "Knie", kommt: true });
    for (const z of zeilen) if (z.naechster) expect(z.naechster.spieltag).toBeGreaterThan(5);
    expect(zeilen.some((z) => !z.naechster && z.faelltAus)).toBe(zeilen.some((z) => z.saison.termine.some((t) => t.spieltag >= 3) && z.saison.termine.filter((t) => t.spieltag >= 3).every((t) => t.status === "verletzt")));
  });
});

describe("Disziplinen-Modell: Scouting-Nebel", () => {
  /** Ränge festhalten: die Einordnung darf grob aus den wahren Werten kommen (wie bisher), sonst nichts. */
  const raenge = berechneSpielerRaenge(zustand(61), "ich", NETZ_DISZIPLIN_IDS as string[]);
  const ansicht = (m: ReturnType<typeof baueDisziplinenModell>) => ({
    zeilen: m.zeilen,
    ecken: m.ecken.map((e) => ({ ...e, feldLiga: undefined })),
    zusammen: { ...fasseZusammen(m), beste: fasseZusammen(m).beste?.id },
    kader: m.kaderListe,
  });

  it("zwei verschiedene wahre Werte im selben Bereich ergeben dieselbe Ansicht (nichts sickert durch)", () => {
    // Beide Spieler liegen in jeder Disziplin in demselben 10er-Bereich (61..65 und 60..64).
    const eins = baueDisziplinenModell(nebelEingabe(60, raenge));
    const zwei = baueDisziplinenModell(nebelEingabe(61, raenge));
    expect(ansicht(zwei)).toEqual(ansicht(eins));
  });

  it("keine Eignungs-Ränge, Attribute, Beiträge oder Kaderliste; Ergebnisse und Laufbahn bleiben sichtbar", () => {
    const m = baueDisziplinenModell(nebelEingabe(60, raenge));
    expect(m.kaderListe).toBeNull();
    for (const z of m.zeilen) {
      expect(z.wert.art).toBe("nebel");
      expect([z.wert.von, z.wert.bis]).toEqual([60, 69]);
      expect(z.wert.text).toBe("60–69");
      expect(z.delta).toBeNull();
      expect(z.ligaDelta).toBeNull();
      expect(z.ligaMittel).toBeNull();
      expect(z.kader).toEqual({ rang: null, von: null, stamm: false });
      expect(z.liga.rang).toBeNull();
      expect(z.liga.eigenRang).toBeNull();
      // Was auf dem Platz passiert ist, konnte jeder sehen (22.12.): Spieltage und Laufbahn stehen da.
      expect(z.saison.einsaetze).toBe(0);
      expect(z.laufbahn).toMatchObject({ einsaetze: 4, pp: 12.5, gold: 1, oePlatz: 5 });
      for (const a of z.traegt) {
        expect(a.wert).toBeNull();
        expect(a.beitrag).toBeNull();
        expect(a.wertText).toBe("?");
      }
      // Ohne Werte zählen die Gewichte (offen), nicht der Beitrag.
      expect(z.traegt.map((a) => a.gewicht)).toEqual([...z.traegt.map((a) => a.gewicht)].sort((a, b) => b - a));
    }
    for (const e of m.ecken) {
      expect(e.wert.art).toBe("nebel");
      expect(e.kaderRang).toBeNull();
      expect(e.ligaRang).toBeNull();
      expect(e.kaderSchnitt).toBeNull();
      expect(e.ligaMittel).toBeNull();
    }
    const z = fasseZusammen(m);
    expect(z.stamm).toEqual([]);
    expect(z.top50).toBeNull();
    expect(z.bestritten).toEqual([]);
    expect(z.laufbahn.gold).toBe(20);
  });

  it("Sortieren nach dem Wert nutzt nur das Gezeigte (gleiche Bereiche: nach Name), nie den wahren Wert", () => {
    const m = baueDisziplinenModell(nebelEingabe(60, raenge));
    const namen = sortiereZeilen(m.zeilen, "wert").map((z) => z.name);
    expect(namen).toEqual([...namen].sort((a, b) => a.localeCompare(b, "de")));
  });

  it("nur die bekannten Disziplinen haben Werte, fehlt eine, bleibt die Ecke leer", () => {
    const e = nebelEingabe(60, raenge);
    e.data.disciplineValues = e.data.disciplineValues.slice(0, 5);
    const m = baueDisziplinenModell(e);
    expect(m.zeilen.filter((z) => z.wert.von != null)).toHaveLength(5);
    expect(m.zeilen.filter((z) => z.wert.von == null).every((z) => z.wert.text === "?")).toBe(true);
    expect(m.ecken.filter((ecke) => ecke.wert.von == null).length).toBeGreaterThan(0);
    expect(fasseZusammen(m).oeWert.von).toBeNull();
    // Mit unbekannten Ecken lässt sich keine „schwächste“ nennen.
    expect(fasseZusammen(m).schwaechsteEcke).toBeNull();
  });
});

describe("Disziplinen-Modell: Scouting-Spannen", () => {
  const spannen = {
    stufe: 2,
    disziplinen: Object.fromEntries(NETZ_DISZIPLIN_IDS.map((id, i) => [id, { von: 40 + i, bis: 60 + i, exakt: false }])),
  } as unknown as PlayerDetailDrawerData["scoutSpannen"];

  it("zeigt die Spanne und sortiert nach ihrer Mitte, nicht nach dem wahren Wert", () => {
    // Wahre Werte absteigend, Spannen aufsteigend: die Reihenfolge folgt den Spannen.
    const e = eingabe(60, { nebel: true, nebelBreite: 10, spannen, werte: {}, raenge: null });
    e.data.disciplineValues = e.data.disciplineValues.map((z, i) => ({ ...z, value: 90 - i }));
    const m = baueDisziplinenModell(e);
    expect(sortiereZeilen(m.zeilen, "wert")[0]!.id).toBe(NETZ_DISZIPLIN_IDS[19]);
    const tdm = m.zeilen.find((z) => z.id === "tdm")!;
    expect([tdm.wert.von, tdm.wert.bis]).toEqual([40, 60]);
    expect(tdm.kader.rang).toBeNull();
    expect(tdm.laufbahn.pp).toBe(12.5);
    expect(m.kaderListe).toBeNull();
    expect(m.ecken[0]!.wert.von).toBe(41);
    expect(m.ecken[0]!.wert.bis).toBe(61);
  });
});

/**
 * Scouting-Spannen (Stempel `scoutSpannen`, nur neue Spiele): das Profil liefert je Disziplin eine Spanne (dieselbe wie im Überblick), als Wert
 * nur noch deren Mitte, und Attribute als Bereich oder unbekannt. Der Reiter zeigt genau das und sonst nichts.
 */
describe("Disziplinen-Modell: Scouting-Spannen eines fremden Spielers", () => {
  const SPANNEN = {
    stufe: 2,
    disziplinen: Object.fromEntries(NETZ_DISZIPLIN_IDS.map((id, i) => [id, { von: 30 + i, bis: 45 + i }])),
  } as unknown as NonNullable<DisziplinenEingabe["spannen"]>;
  const raenge = berechneSpielerRaenge(zustand(61), "ich", NETZ_DISZIPLIN_IDS as string[]);
  const bekannt = playerGeneratorAttributeKeys[0]!;

  function spannenEingabe(ichBasis: number): DisziplinenEingabe {
    const e = eingabe(ichBasis, { nebel: true, nebelBreite: 10, spannen: SPANNEN, werte: {}, raenge: null, eigen: false }, raenge);
    e.raenge = null;
    // Wie im Profil: Wert = Mitte der Spanne, Attribute als Bereich oder unbekannt.
    e.data.disciplineValues = e.data.disciplineValues.map((z) => {
      const spanne = SPANNEN.disziplinen[z.id]!;
      return { ...z, value: Math.round((spanne.von + spanne.bis) / 2), disciplineDelta: null, rank: null };
    });
    e.data.attributeStats = e.data.attributeStats.map((s) => ({ ...s, value: null, rangeLabel: s.key === bekannt ? "55–75" : null }));
    e.wertText = (id) => `${SPANNEN.disziplinen[id]!.von}–${SPANNEN.disziplinen[id]!.bis}`;
    return e;
  }

  const modell = baueDisziplinenModell(spannenEingabe(60));

  it("Eignung je Disziplin ist genau die Spanne des Profils", () => {
    for (const z of modell.zeilen) {
      const spanne = SPANNEN.disziplinen[z.id]!;
      expect(z.wert).toEqual({ art: "nebel", von: spanne.von, bis: spanne.bis, text: `${spanne.von}–${spanne.bis}` });
    }
  });

  it("Attribute stehen als Bereich oder „?“, ohne Zahl und Beitrag", () => {
    const attribute = modell.zeilen.flatMap((z) => z.traegt);
    expect(attribute.some((a) => a.attribut === bekannt && a.wertText === "55–75")).toBe(true);
    for (const a of attribute) {
      expect(a.wertText).toBe(a.attribut === bekannt ? "55–75" : "?");
      expect(a.wert).toBeNull();
      expect(a.beitrag).toBeNull();
    }
  });

  it("Netz mittelt nur die Spannen; keine Ränge, kein „Im Kader“, keine Ergebnisse", () => {
    for (const e of modell.ecken) {
      const unten = e.disziplinen.reduce((s, id) => s + SPANNEN.disziplinen[id]!.von, 0) / e.disziplinen.length;
      const oben = e.disziplinen.reduce((s, id) => s + SPANNEN.disziplinen[id]!.bis, 0) / e.disziplinen.length;
      expect([e.wert.art, e.wert.von, e.wert.bis]).toEqual(["nebel", Math.round(unten), Math.round(oben)]);
      expect([e.kaderRang, e.ligaRang, e.kaderSchnitt, e.ligaMittel]).toEqual([null, null, null, null]);
    }
    expect(modell.kaderListe).toBeNull();
    for (const z of modell.zeilen) {
      expect(z.kader).toEqual({ rang: null, von: null, stamm: false });
      expect([z.liga.rang, z.liga.eigenRang, z.liga.grob, z.delta, z.ligaDelta]).toEqual([null, null, null, null, null]);
      expect(z.laufbahn.pp).toBe(12.5);
    }
  });

  it("der wahre Wert ändert nichts an der Ansicht", () => {
    const anders = baueDisziplinenModell(spannenEingabe(78));
    const ansicht = (m: typeof modell) => ({ zeilen: m.zeilen, ecken: m.ecken.map((e) => ({ ...e, feldLiga: undefined })), zusammen: fasseZusammen(m).oeWert });
    expect(ansicht(anders)).toEqual(ansicht(modell));
  });
});
