/**
 * TEAM-SEITE (28.11., Mockup public/mockups/team-seite-modern-28-11.html, Bau docs/design/team-seite-bau-28-11.md).
 * Reine Rechenstelle fuer den Depth Chart der Team-Seite: vier Achsen-Tafeln, je Disziplin die besten sechs einsetzbaren
 * Spieler, Linie Einsatz/Bank, Engstellen und „tragende Spieler“. Keine Beispielwerte: alles kommt aus dem Spielstand
 * (gezeigt = gebucht), die Kaderstaerke aus derselben Rangmaschine wie Ranks und Saisonstand (Mittel der besten 6,
 * `buildTeamDisciplineRankRowsFromGameState`).
 *
 * ENGSTELLE RELATIV ZUM LIGA-SCHNITT (Chris, 28.11.: „nicht feste 60“). Eine Disziplin ist eine Engstelle, wenn das Team
 * weniger FAEHIGE Spieler hat, als sie Einsatzplaetze braucht. Faehig ist, wer mindestens
 *
 *     Schwelle_d = clamp( FAEHIG_ANTEIL x E_d , SCHWELLE_MIN , SCHWELLE_MAX )
 *
 * erreicht, wobei E_d der LIGA-EINSATZSCHNITT der Disziplin ist: das Mittel der Eignung aller Spieler der Liga (alle 32
 * Teams), die in ihrem eigenen Kader auf einem Einsatzplatz von d stehen (die besten `plaetze_d` je Team, ohne
 * Verletzte). FAEHIG_ANTEIL = 0,8: ein Spieler zaehlt als fähig, wenn er mindestens vier Fünftel dessen erreicht, was die
 * Liga in dieser Disziplin auf dem Einsatzplatz stellt. Gemessen am Live-Abbild 28.11. (Saison 2, 32 Teams): E_d liegt je
 * Disziplin zwischen 41 und 59 (Mittel 50), die Schwelle damit zwischen 35 und 47. Die alte feste 60 machte dort im
 * Median 19 von 20 Disziplinen zu Engstellen (Spanne 15 bis 20) und trennte nichts; die relative Schwelle gibt im Median
 * 8 von 20 (Spanne 1 bis 16): die Reihen zeigen, wo ein Team im Vergleich zur Liga duenn ist. Die Farbe der Eignungszahl
 * (Farbkonzept 19.12.: `WertKaestchen`, Skala Liga) sagt, wie gut die Zahl in der Liga ist, nicht, ob das Team eng besetzt ist.
 */
import { getSeasonDisciplineSchedule } from "@/lib/season/season-discipline-schedule";
import type { Discipline, GameState, Player } from "@/lib/data/olyDataTypes";
import { spannenText } from "@/lib/scouting/scout-fremd";
import { stufeFuer, type Stufe7 } from "@/lib/foundation/stufen-farbe";
import { getLeagueOf, getLeagueTeamIds, isLeagueSplitActive } from "@/lib/season/league-split";
import { nebelKorb } from "@/lib/foundation/nebel-korb";

export type TeamAchse = "pow" | "spe" | "men" | "soc";
export const TEAM_ACHSEN: ReadonlyArray<{ key: TeamAchse; kuerzel: "POW" | "SPE" | "MEN" | "SOC"; name: string }> = [
  { key: "pow", kuerzel: "POW", name: "Power" },
  { key: "spe", kuerzel: "SPE", name: "Speed" },
  { key: "men", kuerzel: "MEN", name: "Mental" },
  { key: "soc", kuerzel: "SOC", name: "Social" },
];

const KATEGORIE_ZU_ACHSE: Record<Discipline["category"], TeamAchse> = {
  power: "pow",
  speed: "spe",
  mental: "men",
  social: "soc",
};

/** Zahl der Plaetze in einer Reihe (die sechs besten) und Obergrenzen der Zahlenfarben. */
export const DEPTH_PLAETZE = 6;
export const GUT_AB = 60;
/** Belastung ab dieser Zahl gilt als muede (Mockup 28.11.). */
export const MUEDE_AB = 60;

/** Engstellen-Formel (siehe Kopfkommentar). */
export const FAEHIG_ANTEIL = 0.8;
export const SCHWELLE_MIN = 35;
export const SCHWELLE_MAX = 75;

/** Rang (1 = bester) eines Werts im Vergleichsfeld: 1 + Zahl strikt besserer Werte. Gleiche Werte teilen sich den Rang. */
export function ligaRangVon(wert: number, feld: readonly number[]): number {
  let besser = 0;
  for (const w of feld) if (w > wert) besser += 1;
  return besser + 1;
}

/**
 * Vergleichsfeld je Disziplin (Chris 16.12.): die Eignungswerte der sechs besten Spieler JEDES Kaders der Liga von `teamId`
 * (ohne Ligatrennung: aller Kader). Genau diese Menge steht in den Depth-Chart-Zellen, also vergleicht jede Zelle mit
 * Gleichem: Blau heisst Spitze unter den Besten der Liga, Rot heisst schwach unter den Besten. Frueher zaehlte das ganze Feld
 * aller Kaderspieler mit; dann war jede Zelle eines Kaders (er zeigt ja nur seine Besten) blau oder gruen und nie rot.
 * Verletzte zaehlen mit, es geht um die Staerke der Liga, nicht um den Spieltag.
 */
export function ligaFelder(gameState: Pick<GameState, "players" | "rosters" | "disciplines" | "seasonState">, teamId: string): Map<string, number[]> {
  const tier = isLeagueSplitActive(gameState as GameState) ? getLeagueOf(gameState as GameState, teamId) : null;
  const erlaubt = tier ? new Set(getLeagueTeamIds(gameState as GameState, tier)) : null;
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const gesehen = new Set<string>();
  const jeKader = new Map<string, Map<string, number[]>>();
  for (const eintrag of gameState.rosters) {
    if (erlaubt && !erlaubt.has(eintrag.teamId)) continue;
    if (gesehen.has(eintrag.playerId)) continue;
    gesehen.add(eintrag.playerId);
    const spieler = spielerVon.get(eintrag.playerId);
    if (!spieler) continue;
    const kader = jeKader.get(eintrag.teamId) ?? new Map<string, number[]>();
    jeKader.set(eintrag.teamId, kader);
    for (const [id, roh] of Object.entries(spieler.disciplineRatings ?? {})) {
      if (!endlich(roh)) continue;
      const liste = kader.get(id) ?? [];
      liste.push(roh);
      kader.set(id, liste);
    }
  }
  const felder = new Map<string, number[]>();
  for (const kader of jeKader.values()) {
    for (const [id, werte] of kader) {
      const feld = felder.get(id) ?? [];
      feld.push(...werte.sort((x, y) => y - x).slice(0, DEPTH_PLAETZE));
      felder.set(id, feld);
    }
  }
  return felder;
}

/**
 * Vergleichsfeld „Liga“ fuer EINE Spielerzahl (Farbkonzept Abschnitt 3, Chris 19.12.): die besten `k` Werte JEDES Kaders der Liga von
 * `teamId` (Standard 6, wie `ligaFelder`), alle Kader zusammen. `wertVon` liefert die Zahl je Spieler (OVR, Marktwert, Kernwert).
 * Ohne Ligatrennung zaehlen alle Kader. Verletzte zaehlen mit (es geht um die Staerke der Liga, nicht um den Spieltag).
 * Mehrspieler: die Liga haengt nur am uebergebenen Team, nie an einem festen.
 */
export function ligaFeldJeKader(
  gameState: Pick<GameState, "rosters" | "seasonState">,
  teamId: string,
  wertVon: (playerId: string) => number | null | undefined,
  k: number = DEPTH_PLAETZE,
): number[] {
  const tier = isLeagueSplitActive(gameState as GameState) ? getLeagueOf(gameState as GameState, teamId) : null;
  const erlaubt = tier ? new Set(getLeagueTeamIds(gameState as GameState, tier)) : null;
  const gesehen = new Set<string>();
  const jeKader = new Map<string, number[]>();
  for (const eintrag of gameState.rosters) {
    if (erlaubt && !erlaubt.has(eintrag.teamId)) continue;
    if (gesehen.has(eintrag.playerId)) continue;
    gesehen.add(eintrag.playerId);
    const w = wertVon(eintrag.playerId);
    if (!endlich(w)) continue;
    const liste = jeKader.get(eintrag.teamId) ?? [];
    liste.push(w);
    jeKader.set(eintrag.teamId, liste);
  }
  const feld: number[] = [];
  for (const werte of jeKader.values()) feld.push(...werte.sort((x, y) => y - x).slice(0, k));
  return feld;
}

export function achseDerDisziplin(discipline: Pick<Discipline, "category">): TeamAchse {
  return KATEGORIE_ZU_ACHSE[discipline.category];
}

function endlich(wert: unknown): wert is number {
  return typeof wert === "number" && Number.isFinite(wert);
}

function rund1(wert: number): number {
  return Math.round(wert * 10) / 10;
}

export function sortierteDisziplinen(gameState: Pick<GameState, "disciplines">): Discipline[] {
  return [...gameState.disciplines].sort(
    (a, b) => (a.displayOrder ?? a.originalOrder ?? 0) - (b.displayOrder ?? b.originalOrder ?? 0),
  );
}

/** Wer ist verletzt (nicht einsetzbar)? Genesende sind einsatzfaehig (`istEinsetzbar`, lib/fatigue/fatigue-injury-service.ts). */
export function verletzteIdsVon(gameState: Pick<GameState, "seasonState">): Set<string> {
  const ids = new Set<string>();
  for (const e of gameState.seasonState?.playerAvailabilityState ?? []) {
    if (e.injuryStatus === "injured") ids.add(e.playerId);
  }
  return ids;
}

export type EngstellenSchwelle = {
  /** Liga-Einsatzschnitt E_d (Mittel der Spieler auf Einsatzplaetzen der ganzen Liga); null ohne Daten. */
  ligaSchnitt: number | null;
  /** Gerundete Faehig-Schwelle dieser Disziplin. */
  schwelle: number;
};

/** Faehig-Schwelle je Disziplin aus dem Liga-Einsatzschnitt. Faellt ohne Daten auf die alte feste 60 zurueck. */
export function berechneEngstellenSchwellen(input: {
  gameState: Pick<GameState, "players" | "rosters" | "disciplines" | "seasonState">;
  plaetze: ReadonlyMap<string, number | null>;
}): Map<string, EngstellenSchwelle> {
  const { gameState, plaetze } = input;
  const verletzt = verletzteIdsVon(gameState);
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const jeTeam = new Map<string, Player[]>();
  for (const eintrag of gameState.rosters) {
    const spieler = spielerVon.get(eintrag.playerId);
    if (!spieler || verletzt.has(spieler.id)) continue;
    const liste = jeTeam.get(eintrag.teamId) ?? [];
    liste.push(spieler);
    jeTeam.set(eintrag.teamId, liste);
  }
  const ergebnis = new Map<string, EngstellenSchwelle>();
  for (const disziplin of gameState.disciplines) {
    const n = Math.max(1, Math.min(DEPTH_PLAETZE, plaetze.get(disziplin.id) ?? disziplin.playerCount ?? 1));
    let summe = 0;
    let anzahl = 0;
    for (const spieler of jeTeam.values()) {
      const werte = spieler
        .map((p) => p.disciplineRatings?.[disziplin.id])
        .filter(endlich)
        .sort((a, b) => b - a)
        .slice(0, n);
      for (const w of werte) {
        summe += w;
        anzahl += 1;
      }
    }
    const schnitt = anzahl > 0 ? summe / anzahl : null;
    const roh = schnitt == null ? GUT_AB : FAEHIG_ANTEIL * schnitt;
    ergebnis.set(disziplin.id, {
      ligaSchnitt: schnitt == null ? null : rund1(schnitt),
      schwelle: rund1(Math.max(SCHWELLE_MIN, Math.min(SCHWELLE_MAX, roh))),
    });
  }
  return ergebnis;
}

/* ------------------------------------------------------------------ Nebel (fremde Teams) */

/**
 * Wie viel der Eignungszahl der Betrachter sehen darf: 2 = exakt (eigener Kader, gescoutet), 1 = 5er-Stufe (beobachtet),
 * 0 = 10er-Stufe (unbekannt). Sortiert und gezaehlt wird im Nebel nach dem UNTEREN Rand der Stufe, Gleichstand nach Name
 * (Regel 18.11.: nie „~Zahl“ um den wahren Wert, Sortieren darf nichts verraten).
 */
export type NebelStufe = 0 | 1 | 2;

export function sichtbarerWert(wert: number, stufe: NebelStufe): { sortWert: number; text: string } {
  if (stufe >= 2) return { sortWert: wert, text: String(Math.round(wert)) };
  const breite = stufe === 1 ? 5 : 10;
  const { von, bis } = nebelKorb(wert, breite);
  return { sortWert: von, text: `${von}–${bis}` };
}

/* ------------------------------------------------------------------ Depth Chart */

export type DepthZelle = {
  playerId: string;
  name: string;
  /** Exakter Wert nur bei Stufe 2, sonst der untere Rand der Nebelstufe (siehe `sichtbarerWert`). */
  wert: number;
  text: string;
  /** Ob der wahre Wert gezeigt wird (kein Nebel, keine Spanne). */
  exakt: boolean;
  /** Farbkonzept: Stufe 1 (Spitze) bis 7 in der Liga (Vergleichsfeld `DepthReihe.feld`), `null` ohne ausreichendes Feld. Bei Nebel zaehlt die Untergrenze. */
  stufe: Stufe7 | null;
  /** Rang in der eigenen Liga in dieser Disziplin (1 = bester) und Feldgroesse; Rang nur bei exaktem Wert (Nebel). */
  ligaRang: number | null;
  ligaGroesse: number;
  /** Haelt einen Einsatzplatz: gesund und unter den ersten `plaetze` GESUNDEN der Disziplin. Verletzte nie (Chris 18.11.). */
  einsatzplatz: boolean;
  /** Verletzt: steht trotzdem an seiner normalen Stelle der Reihe (Chris 18.12.), ist aber nicht einsetzbar; die Bank rueckt nach. */
  verletzt: boolean;
  muede: boolean;
  belastung: number | null;
};

export type DepthReihe = {
  disziplinId: string;
  name: string;
  achse: TeamAchse;
  /** Einsatzplaetze dieser Disziplin (Spielplan, siehe `buildSeasonDisciplinePlayerCountMap`). */
  plaetze: number;
  zellen: Array<DepthZelle | null>;
  /** Vergleichsfeld „Liga“ dieser Disziplin: die besten sechs je Kader der Liga (`ligaFelder`), fuer `WertKaestchen`. */
  feld: readonly number[];
  /** Spieler mit Eignung ab Schwelle (alle einsetzbaren, nicht nur die sechs Zellen). */
  faehig: number;
  schwelle: number;
  duenn: boolean;
  /** Verletzte, die einen Einsatzplatz belegen wuerden („ohne Zynara (verl.)“). */
  fehlt: Array<{ playerId: string; name: string }>;
  /** Mittel der besten 6 (Kaderstaerke dieser Disziplin) und Rang in der Liga bzw. unter allen Teams (1 = beste). */
  staerke: number | null;
  rangLiga: number | null;
  rangAlle: number | null;
};

export type DepthTafel = {
  achse: TeamAchse;
  kuerzel: string;
  name: string;
  reihen: DepthReihe[];
  /** Mittel der Disziplin-Staerken der Achse (beste 6 je Disziplin). */
  mittel: number | null;
  rangLiga: number | null;
  rangAlle: number | null;
  duennAnzahl: number;
};

export type TragenderSpieler = {
  playerId: string;
  name: string;
  verletzt: boolean;
  /** Disziplinen, in denen er einen Einsatzplatz haelt. */
  start: number;
  /** Disziplinen, in denen er unter den besten 6 steht. */
  top6: number;
  belastung: number | null;
  muede: boolean;
  /** Disziplinen, in denen er auf einem Einsatzplatz steht (fuer die Hervorhebung). */
  startIn: string[];
  top6In: string[];
};

export type DepthChartModell = {
  tafeln: DepthTafel[];
  engstellen: DepthReihe[];
  tragende: TragenderSpieler[];
  disziplinAnzahl: number;
  ligaGroesse: number;
  alleGroesse: number;
};

export type TeamRangZeile = {
  teamId: string;
  totalRank: number;
  powRank: number;
  speRank: number;
  menRank: number;
  socRank: number;
  disciplineRanks: Record<string, number>;
  scorePack: { total: number; pow: number; spe: number; men: number; soc: number; disciplines: Record<string, number> };
};

export type DepthEingabe = {
  gameState: Pick<GameState, "players" | "rosters" | "disciplines" | "seasonState">;
  teamId: string;
  plaetze: ReadonlyMap<string, number | null>;
  schwellen: ReadonlyMap<string, EngstellenSchwelle>;
  /** Rangzeilen der Rangmaschine, einmal je Team, „scoped“ (Liga) und „combined“ (alle 32). */
  rangLiga: ReadonlyMap<string, TeamRangZeile>;
  rangAlle: ReadonlyMap<string, TeamRangZeile>;
  /** Stufe, in der der Betrachter den Spieler sieht (eigener Kader = 2). */
  stufeVon: (playerId: string) => NebelStufe;
  /** Spannen-Spiel: Disziplin-Spanne eines fremden Spielers aus dem Scouting (`scout-fremd.ts`), sonst `null`. */
  spanneVon?: (playerId: string, disziplinId: string) => { von: number; bis: number } | null;
};

function mittelBeste6(werte: number[]): number | null {
  if (werte.length === 0) return null;
  const beste = [...werte].sort((a, b) => b - a).slice(0, DEPTH_PLAETZE);
  return beste.reduce((s, w) => s + w, 0) / beste.length;
}

export function baueDepthChart(eingabe: DepthEingabe): DepthChartModell {
  const { gameState, teamId, plaetze, schwellen } = eingabe;
  const verletzt = verletzteIdsVon(gameState);
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kader = gameState.rosters
    .filter((e) => e.teamId === teamId)
    .map((e) => spielerVon.get(e.playerId))
    .filter((p): p is Player => Boolean(p));
  const disziplinen = sortierteDisziplinen(gameState);
  const felder = ligaFelder(gameState, teamId);
  const meineLigaRang = eingabe.rangLiga.get(teamId) ?? null;
  const meineAlleRang = eingabe.rangAlle.get(teamId) ?? null;

  const startIn = new Map<string, string[]>();
  const top6In = new Map<string, string[]>();
  const merke = (karte: Map<string, string[]>, id: string, disziplinId: string) => {
    const liste = karte.get(id) ?? [];
    liste.push(disziplinId);
    karte.set(id, liste);
  };

  const reihen: DepthReihe[] = disziplinen.map((disziplin) => {
    const n = Math.max(1, Math.min(DEPTH_PLAETZE, plaetze.get(disziplin.id) ?? disziplin.playerCount ?? 1));
    const schwelle = schwellen.get(disziplin.id)?.schwelle ?? GUT_AB;
    const alle = kader
      .map((p) => {
        const roh = p.disciplineRatings?.[disziplin.id];
        if (!endlich(roh)) return null;
        const spanne = eingabe.spanneVon?.(p.id, disziplin.id) ?? null;
        // Spanne: sortiert und gerechnet wird mit der Mitte, gezeigt die Spanne; der wahre Wert bleibt draußen.
        const sicht = spanne
          ? { sortWert: (spanne.von + spanne.bis) / 2, text: spannenText(spanne), exakt: spanne.von === spanne.bis }
          : { ...sichtbarerWert(roh, eingabe.stufeVon(p.id)), exakt: eingabe.stufeVon(p.id) >= 2 };
        return { p, sicht };
      })
      .filter((x): x is NonNullable<typeof x> => x != null)
      .sort((a, b) => b.sicht.sortWert - a.sicht.sortWert || a.p.name.localeCompare(b.p.name, "de"));
    const gesund = alle.filter((x) => !verletzt.has(x.p.id));
    const faehig = gesund.filter((x) => x.sicht.sortWert >= schwelle).length;
    // Chris 18.12.: Verletzte stehen normal in der Reihe (mit Markierung), nicht mehr ausgeblendet. Einsatz und Faehigkeit
    // zaehlen weiter nur die Gesunden; ein Verletzter belegt keinen Einsatzplatz, der naechste Gesunde rueckt nach.
    const zellen: Array<DepthZelle | null> = [];
    let gesundeDavor = 0;
    for (let i = 0; i < DEPTH_PLAETZE; i += 1) {
      const eintrag = alle[i];
      if (!eintrag) {
        zellen.push(null);
        continue;
      }
      const istVerletzt = verletzt.has(eintrag.p.id);
      const einsatz = !istVerletzt && gesundeDavor < n;
      if (!istVerletzt) gesundeDavor += 1;
      const belastung = endlich(eintrag.p.fatigue) ? eintrag.p.fatigue : null;
      zellen.push({
        playerId: eintrag.p.id,
        name: eintrag.p.name,
        wert: eintrag.sicht.sortWert,
        text: eintrag.sicht.text,
        stufe: stufeFuer({ wert: eintrag.sicht.sortWert, skala: "liga", feld: felder.get(disziplin.id) })?.stufe ?? null,
        exakt: eintrag.sicht.exakt,
        ligaRang: eintrag.sicht.exakt && (felder.get(disziplin.id)?.length ?? 0) >= 2 ? ligaRangVon(eintrag.sicht.sortWert, felder.get(disziplin.id)!) : null,
        ligaGroesse: felder.get(disziplin.id)?.length ?? 0,
        einsatzplatz: einsatz,
        verletzt: istVerletzt,
        muede: belastung != null && belastung >= MUEDE_AB,
        belastung,
      });
      // Zaehlung fuer „tragende Spieler“: Verletzte zaehlen mit der Stelle, die sie ohne Verletzung haetten (Position unter den ersten n).
      if (einsatz || (istVerletzt && i < n)) merke(startIn, eintrag.p.id, disziplin.id);
      merke(top6In, eintrag.p.id, disziplin.id);
    }
    // Verletzte, die ohne Verletzung einen Einsatzplatz haetten (liegen ueber dem n-ten Gesunden oder die Reihe ist zu kurz).
    const grenze = gesund.length >= n ? gesund[n - 1]!.sicht.sortWert : -1;
    const fehlt = alle
      .filter((x) => verletzt.has(x.p.id) && (gesund.length < n || x.sicht.sortWert > grenze))
      .map((x) => ({ playerId: x.p.id, name: x.p.name }));
    const staerke = mittelBeste6(gesund.map((x) => x.sicht.sortWert));
    return {
      disziplinId: disziplin.id,
      name: disziplin.name,
      achse: achseDerDisziplin(disziplin),
      plaetze: n,
      zellen,
      feld: felder.get(disziplin.id) ?? [],
      faehig,
      schwelle,
      duenn: faehig < n,
      fehlt,
      staerke: staerke == null ? null : rund1(staerke),
      rangLiga: meineLigaRang?.disciplineRanks?.[disziplin.id] ?? null,
      rangAlle: meineAlleRang?.disciplineRanks?.[disziplin.id] ?? null,
    };
  });

  const tafeln: DepthTafel[] = TEAM_ACHSEN.map(({ key, kuerzel, name }) => {
    const achsReihen = reihen.filter((r) => r.achse === key);
    const staerken = achsReihen.map((r) => r.staerke).filter(endlich);
    const rangKey = `${key}Rank` as "powRank" | "speRank" | "menRank" | "socRank";
    return {
      achse: key,
      kuerzel,
      name,
      reihen: achsReihen,
      mittel: staerken.length > 0 ? rund1(staerken.reduce((s, w) => s + w, 0) / staerken.length) : null,
      rangLiga: meineLigaRang?.[rangKey] ?? null,
      rangAlle: meineAlleRang?.[rangKey] ?? null,
      duennAnzahl: achsReihen.filter((r) => r.duenn).length,
    };
  }).filter((t) => t.reihen.length > 0);

  const engstellen = reihen
    .filter((r) => r.duenn)
    .sort((a, b) => a.faehig - a.plaetze - (b.faehig - b.plaetze) || a.name.localeCompare(b.name, "de"));

  const tragende: TragenderSpieler[] = kader
    .map((p) => {
      const s = startIn.get(p.id) ?? [];
      const t = top6In.get(p.id) ?? [];
      const belastung = endlich(p.fatigue) ? p.fatigue : null;
      return {
        playerId: p.id,
        name: p.name,
        verletzt: verletzt.has(p.id),
        start: s.length,
        top6: t.length,
        belastung,
        muede: belastung != null && belastung >= MUEDE_AB,
        startIn: s,
        top6In: t,
      };
    })
    .sort((a, b) => b.start - a.start || b.top6 - a.top6 || a.name.localeCompare(b.name, "de"));

  return {
    tafeln,
    engstellen,
    tragende,
    disziplinAnzahl: disziplinen.length,
    ligaGroesse: Math.max(0, ...[...eingabe.rangLiga.values()].map((z) => z.totalRank)),
    alleGroesse: eingabe.rangAlle.size,
  };
}

/** Reihenfolge der Reihen innerhalb einer Tafel: Spielplan (Katalog), Liga-Rang (beste zuerst) oder Engstellen zuerst. */
export type ReihenSortierung = "achse" | "staerke" | "eng";
export function sortiereReihen(reihen: readonly DepthReihe[], art: ReihenSortierung): DepthReihe[] {
  const kopie = [...reihen];
  if (art === "staerke") {
    // Rang 1 ist der beste (Rangregel 21.11.).
    kopie.sort((a, b) => (a.rangLiga ?? 999) - (b.rangLiga ?? 999) || a.name.localeCompare(b.name, "de"));
  } else if (art === "eng") {
    kopie.sort(
      (a, b) =>
        a.faehig - a.plaetze - (b.faehig - b.plaetze) ||
        (b.rangLiga ?? 0) - (a.rangLiga ?? 0) ||
        a.name.localeCompare(b.name, "de"),
    );
  }
  return kopie;
}

/** Disziplinen des aktuellen Spieltags (für den Rahmen in der Disziplin-Leiste). */
export function heutigeDisziplinIds(gameState: GameState): ReadonlySet<string> {
  const eintrag = getSeasonDisciplineSchedule(gameState).find((e) => e.matchdayIndex === (gameState.season.currentMatchday ?? 1));
  return new Set([eintrag?.discipline1?.disciplineId, eintrag?.discipline2?.disciplineId].filter((id): id is string => Boolean(id)));
}
