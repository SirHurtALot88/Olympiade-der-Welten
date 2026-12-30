/**
 * REITER „DISZIPLINEN“ im Spielerprofil (Chris, 22.12., Mockup `public/mockups/profilseiten-22-12/disziplinen.html`): Eignung und Erfolg in allen
 * 20 Disziplinen, Netz der acht Ecken, Beiträge je Attribut und die Rangliste im Kader.
 *
 * REINE ANZEIGE, React-frei. Nichts hier schreibt in den Spielstand.
 *
 * SICHTBARKEIT (Scouting-Nebel und Spannen): Unter Nebel enthält das Modell an keiner Stelle den wahren Wert, keinen Eignungs-Rang, keine
 * Attributwerte, keine Beiträge und keine Kaderliste. Alles, was verdeckt ist, steht als `null` im Modell; deshalb verraten auch Sortieren und
 * Hover nichts. Offen sind die Gewichte der Matrix, der Spielplan und alles, was auf dem Platz passiert ist (Einsätze, PP, Plätze, Medaillen,
 * PP-Ränge, Verletzungen): jeder konnte zuschauen (22.12.).
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { ligaFeldJeKader } from "@/lib/foundation/team-seite-modell";
import {
  NETZ_GRUPPEN,
  baueNetzFelder,
  eignungVon,
  eckWert,
  gruppenWert,
  type NetzGruppe,
  type NetzGruppeId,
} from "@/lib/foundation/disziplin-netz-modell";
import { nebelKorb } from "@/lib/foundation/nebel-korb";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { medianWert } from "@/lib/foundation/spielerprofil-start-modell";
import { baueRolleStart, type RolleStart } from "@/lib/foundation/spielerprofil-leistung-modell";
import {
  ATTRIBUT_LABEL,
  achseVonAttribut,
  beitraegeJeAttribut,
  grobeRangStufe,
  hypothetischerRang,
  spieltagNummer,
  type AchseId,
  type LigaFelder,
  type SpielerRaenge,
} from "@/lib/foundation/spielerprofil-modell";
import { verletzungFuerSpieltag } from "@/lib/foundation/spielerprofil-leistung-ansicht";
import type { PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";
import { getSeasonDisciplineSchedule } from "@/lib/season/season-discipline-schedule";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";
import type { Spanne } from "@/lib/scouting/scout-spanne";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

/** Bereich (Farbe) je Ecke, wie im Mockup. */
export const ECKE_BEREICH: Record<NetzGruppeId, AchseId> = {
  kampf: "pow",
  haerte: "pow",
  kopf: "men",
  ball: "men",
  buehne: "soc",
  fuehrung: "soc",
  rennen: "spe",
  antritt: "spe",
};

/**
 * Warum die Eignung nicht die Summe Gewicht × Wert ist: nach dieser Summe werden alle Spieler gereiht, die Eignung ist der feste Wert zum Platz
 * (`references/formulas/rank-to-discipline-stat.json`, `discipline-rating-engine.ts`). Die Stützstellen prüft der Test gegen die Tabelle.
 */
export const EIGNUNG_ANKER = [
  { platz: 1, wert: 100 },
  { platz: 100, wert: 76 },
  { platz: 1800, wert: 40 },
] as const;

export const EIGNUNG_ERKLAERUNG = `Warum nicht gleich der Summe? Nach der Summe werden alle Spieler des Spiels in dieser Disziplin gereiht. Die Eignung ist der feste Wert zum Platz: ${EIGNUNG_ANKER.map(
  (a) => `Platz ${a.platz.toLocaleString("de-DE")} = ${a.wert}`,
).join(", ")}.`;

/** Ein angezeigter Wert: genaue Zahl, Bereich (Nebel, Spanne) oder unbekannt. `von`/`bis` sind nie der wahre Wert, wenn verdeckt. */
export type WertAnzeige = {
  art: "exakt" | "nebel" | "unbekannt";
  von: number | null;
  bis: number | null;
  text: string;
};

export type TerminStatus = "gespielt" | "verletzt" | "gesperrt" | "andere" | "nicht" | "offen" | "gesetzt";

export type Termin = {
  spieltag: number;
  status: TerminStatus;
  heute: boolean;
  platz: number | null;
  pp: number | null;
  /** Starter an diesem Spieltag in dieser Disziplin (alle Teams), für „Platz von N“. */
  feld: number | null;
  /** Bei „andere“: Name der anderen Disziplin dieses Spieltags. */
  andere: string | null;
  /** Bei „verletzt“: die Diagnose, falls gespeichert. */
  diagnose?: string | null;
  /** Bei „verletzt“ und „gesperrt“: der Spieltag steht noch bevor. */
  kommt?: boolean;
};

export type TragendesAttribut = {
  attribut: PlayerGeneratorAttributeKey;
  name: string;
  bereich: AchseId;
  gewicht: number;
  /** Zahl, Bereich oder „?“. */
  wertText: string;
  wert: number | null;
  beitrag: number | null;
};

export type LaufbahnZeile = {
  einsaetze: number | null;
  pp: number | null;
  ppRang: number | null;
  gold: number | null;
  silber: number | null;
  bronze: number | null;
  /** Platz 2 oder 3 ohne genaue Aufteilung (Saisons vor den Platz-Zählern). */
  podium: number | null;
  top10: number | null;
  oePlatz: number | null;
  bestRang: number | null;
  /** Wie viele Einsätze die Platzangaben abdecken (kann unter `einsaetze` liegen). */
  mitPlatz: number | null;
};

export type DisziplinZeile = {
  id: string;
  name: string;
  gruppe: NetzGruppeId;
  gruppeName: string;
  bereich: AchseId;
  plaetze: number | null;
  wert: WertAnzeige;
  delta: number | null;
  /** Liga-Mitte (Median der besten sechs je Kader) und Abstand dazu; unter Nebel `null`. */
  ligaMittel: number | null;
  ligaDelta: number | null;
  traegt: TragendesAttribut[];
  kader: { rang: number | null; von: number | null; stamm: boolean };
  /** Rang unter allen aktiven Spielern beider Ligen (Mockup 22.12.); `eigenRang` nur in der eigenen Liga, für den Hover. */
  liga: { rang: number | null; von: number | null; eigenRang: number | null; eigenVon: number | null; grob: string | null };
  saison: {
    termine: Termin[];
    einsaetze: number | null;
    pp: number | null;
    oePlatz: number | null;
    bester: number | null;
    /** Mittlere Feldgröße der Einsätze. */
    feld: number | null;
    ppRang: number | null;
    ppVon: number | null;
  };
  laufbahn: LaufbahnZeile;
  /** Nächster Termin, an dem der Spieler wieder kann; Ausfalltage (Verletzung, Sperre) sind übersprungen. */
  naechster: { spieltag: number; heute: boolean; gesetzt: boolean } | null;
  /** Es gibt noch Termine, aber an allen fällt der Spieler aus. */
  faelltAus: boolean;
};

export type EckeZeile = {
  id: NetzGruppeId;
  name: string;
  bereich: AchseId;
  disziplinen: string[];
  wert: WertAnzeige;
  ligaMittel: number | null;
  kaderSchnitt: number | null;
  kaderRang: number | null;
  ligaRang: number | null;
  ligaVon: number | null;
  pp: number | null;
  feldLiga: number[];
};

export type KaderEintrag = { playerId: string; name: string; wert: number; platz: number; ich: boolean };

export type DisziplinenModell = {
  zeilen: DisziplinZeile[];
  ecken: EckeZeile[];
  saisonNummer: number | null;
  verdeckt: boolean;
  /** Vergleichsfeld der Liga (beste sechs je Kader) je Disziplin für die Stufenfarbe. */
  feldLiga: Map<string, number[]>;
  /** Feld der Stärke (Schnitt aller 20), ebenfalls Liga. */
  feldSchnitt: number[];
  /** Rangliste des Kaders je Disziplin; `null` unter Nebel oder ohne Team. */
  kaderListe: ((disziplinId: string) => KaderEintrag[]) | null;
  /** Liga-Mittel der zwölf Attribute, sofern Attribute sichtbar sind (nur für den Hover). */
  attributLigaMittel: Partial<Record<PlayerGeneratorAttributeKey, number>>;
};

export type DisziplinenEingabe = {
  data: PlayerDetailDrawerData;
  gameState: GameState | null;
  nebel: boolean;
  nebelBreite: 0 | 5 | 10;
  spannen: PlayerDetailDrawerData["scoutSpannen"];
  raenge: SpielerRaenge | null;
  liga: LigaFelder | null;
  werte: Partial<Record<PlayerGeneratorAttributeKey, number | null>>;
  /** Team des Spielers ist das aktive Team des Betrachters (nur dann wird „gesetzt“ gezeigt). */
  eigen: boolean;
  /** Vertragslose Spieler haben keine Liga: dann gilt die Liga dieses Teams (das aktive Team des Betrachters). */
  bezugTeamId?: string | null;
  /** Text eines Disziplinwerts wie im Rest des Profils (`disziplinText`: Zahl, Bereich im Nebel oder Spanne). */
  wertText: (disziplinId: string, wert: number | null | undefined) => string;
};

const endlich = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const mittel = (xs: ReadonlyArray<number>) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
const rund1 = (x: number) => Math.round(x * 10) / 10;

export function seasonNummer(seasonId: string | null | undefined): number | null {
  const treffer = seasonId?.match(/(\d+)/);
  return treffer ? Number(treffer[1]) : null;
}

/** Was von einem Disziplinwert gezeigt werden darf. Unter Nebel nur Grenzen des Bereichs, bei Spannen die Spanne. */
export function wertAnzeige(
  wert: number | null | undefined,
  spanne: Spanne | undefined,
  nebel: boolean,
  breite: 0 | 5 | 10,
  text: string,
): WertAnzeige {
  const t = text === "—" ? "–" : text;
  if (spanne) return { art: spanne.von === spanne.bis ? "exakt" : "nebel", von: spanne.von, bis: spanne.bis, text: t };
  if (!endlich(wert)) return { art: "unbekannt", von: null, bis: null, text: t };
  if (nebel) {
    if (breite <= 0) return { art: "unbekannt", von: null, bis: null, text: "?" };
    const korb = nebelKorb(wert, breite);
    return { art: "nebel", von: korb.von, bis: korb.bis, text: t };
  }
  return { art: "exakt", von: wert, bis: wert, text: t };
}

/** Sortierschlüssel eines Werts: nur aus dem Gezeigten (Mitte der Spanne bzw. Untergrenze des Bereichs). */
export function wertSchluessel(wert: WertAnzeige): number | null {
  if (wert.von == null) return null;
  return wert.bis == null ? wert.von : (wert.von + wert.bis) / 2;
}

/** Nur diese Stufen kennt `grobeRangStufe`; Kurzform für die schmale Spalte. */
export function grobKurz(stufe: string): string {
  if (stufe.startsWith("Spitze")) return "Top 10 %";
  if (stufe === "obere Gruppe") return "vorn";
  if (stufe === "obere Hälfte") return "obere H.";
  if (stufe === "untere Hälfte") return "untere H.";
  return "hinten";
}

const GRUPPE_VON = new Map<string, NetzGruppe>(NETZ_GRUPPEN.flatMap((g) => g.disziplinen.map((id) => [id, g] as const)));

/** Laufbahn-Zähler → Zeile. Saisons ohne Platz-Zähler (vor dem 22.12.) lassen Silber/Bronze/Top 10 offen. */
export function laufbahnZeile(zeile: PlayerDetailDrawerData["disciplineValues"][number] | undefined): LaufbahnZeile {
  const leer: LaufbahnZeile = { einsaetze: null, pp: null, ppRang: null, gold: null, silber: null, bronze: null, podium: null, top10: null, oePlatz: null, bestRang: null, mitPlatz: null };
  if (!zeile) return leer;
  const lb = zeile.laufbahn ?? null;
  const einsaetze = zeile.allTimeAppearances ?? lb?.careerAppearances ?? null;
  const basis = { ...leer, einsaetze, pp: zeile.allTimePoints ?? null, ppRang: zeile.allTimePointsRank ?? null };
  if (!lb || lb.seasons.length === 0) return basis;
  let gold = 0;
  let silber = 0;
  let bronze = 0;
  let podium = 0;
  let top10 = 0;
  let vollstaendig = true;
  let starts = 0;
  let rangSumme = 0;
  let best: number | null = null;
  for (const saison of lb.seasons) {
    const z = saison.counters;
    const siege = z.siege ?? 0;
    gold += siege;
    if (z.top50 != null) {
      silber += z.silber ?? 0;
      bronze += z.bronze ?? 0;
      top10 += z.top10 ?? 0;
    } else {
      vollstaendig = false;
      podium += Math.max(0, (z.podien ?? 0) - siege);
    }
    starts += z.starts ?? 0;
    rangSumme += z.rangSumme ?? 0;
    if (z.bestRang != null) best = best == null ? z.bestRang : Math.min(best, z.bestRang);
  }
  return {
    ...basis,
    gold,
    silber: vollstaendig ? silber : null,
    bronze: vollstaendig ? bronze : null,
    podium: vollstaendig ? 0 : podium,
    top10: vollstaendig ? top10 : null,
    oePlatz: starts > 0 && rangSumme > 0 ? rund1(rangSumme / starts) : null,
    bestRang: best,
    mitPlatz: starts > 0 ? starts : null,
  };
}

/** Kader-, Liga- und Gesamtfeld der Spieler im Spiel. */
function spielerMengen(gameState: GameState, teamId: string | null, playerId: string) {
  const rosterVon = new Map(gameState.rosters.map((r) => [r.playerId, r.teamId] as const));
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const liga = teamId && isLeagueSplitActive(gameState) ? getLeagueOf(gameState, teamId) : null;
  const aktive = [...rosterVon.keys()].filter((id) => spielerVon.has(id));
  const ligaIds = aktive.filter((id) => !liga || getLeagueOf(gameState, rosterVon.get(id)!) === liga);
  const kaderIds = teamId ? aktive.filter((id) => rosterVon.get(id) === teamId || id === playerId) : [];
  return { rosterVon, spielerVon, aktiveIds: aktive, ligaIds, kaderIds };
}

export function baueDisziplinenModell(eingabe: DisziplinenEingabe): DisziplinenModell {
  const { data, gameState, nebel, nebelBreite, spannen, raenge, liga, werte, eigen, wertText, bezugTeamId } = eingabe;
  const teamId = data.teamId ?? null;
  const zeileVon = new Map(data.disciplineValues.map((z) => [z.id, z] as const));
  const nameVon = new Map<string, string>();
  for (const d of gameState?.disciplines ?? []) nameVon.set(d.id, d.name);
  for (const z of data.disciplineValues) nameVon.set(z.id, z.label);

  const ids = NETZ_GRUPPEN.flatMap((g) => g.disziplinen);

  /* ---- Vergleichsfelder der Liga: die besten sechs je Kader (verdeckt ohne ihn selbst: sonst verschöbe sein wahrer Wert die Farbgrenzen) ---- */
  const feldStand = gameState && nebel ? { ...gameState, players: gameState.players.filter((p) => p.id !== data.playerId) } : gameState;
  const feldBezug = teamId ?? bezugTeamId ?? null;
  const spielerImFeld = new Map((feldStand?.players ?? []).map((p) => [p.id, p] as const));
  const ligaFeld = (wert: (p: Player) => number | null) =>
    feldStand
      ? ligaFeldJeKader(feldStand, feldBezug ?? "", (id) => {
          const p = spielerImFeld.get(id);
          return p ? wert(p) : null;
        })
      : [];
  const feldLiga = new Map<string, number[]>(ids.map((id) => [id, ligaFeld((p) => eignungVon(p, id))] as const));
  const feldSchnitt = ligaFeld((p) => {
    const werte = ids.map((id) => eignungVon(p, id)).filter(endlich);
    return werte.length === ids.length ? werte.reduce((summe, w) => summe + w, 0) / werte.length : null;
  });

  const mengen = gameState ? spielerMengen(gameState, teamId, data.playerId) : null;

  /* ---- Spielplan, Spieltage der laufenden Saison ---- */
  const ledger = gameState ? buildSeasonPointsLedger(gameState).pointEntries : [];
  const meine = ledger.filter((e) => e.playerId === data.playerId && e.matchdayId);
  const feldJeSpieltag = new Map<string, number>();
  const ppSpielerJeDisziplin = new Map<string, Set<string>>();
  for (const e of ledger) {
    const key = `${e.matchdayId}::${e.disciplineId}`;
    feldJeSpieltag.set(key, (feldJeSpieltag.get(key) ?? 0) + 1);
    let menge = ppSpielerJeDisziplin.get(e.disciplineId);
    if (!menge) ppSpielerJeDisziplin.set(e.disciplineId, (menge = new Set()));
    menge.add(e.playerId);
  }
  const gespielteTage = new Set(ledger.map((e) => e.matchdayId).filter(Boolean) as string[]);
  const plan = gameState ? [...getSeasonDisciplineSchedule(gameState)].sort((a, b) => a.matchdayIndex - b.matchdayIndex) : [];
  const aktuell = gameState?.season.currentMatchday ?? 1;
  const saisonId = gameState?.season.id ?? null;
  const gesetzt = new Set<string>();
  if (eigen && gameState && teamId && !nebel) {
    for (const entwurf of gameState.seasonState.lineupDrafts ?? []) {
      if (entwurf.teamId !== teamId || entwurf.seasonId !== saisonId) continue;
      for (const eintrag of entwurf.entries) {
        if (eintrag.playerId === data.playerId) gesetzt.add(`${entwurf.matchdayId}::${eintrag.disciplineId}`);
      }
    }
  }
  // Ausfälle wie im Reiter Leistung: Verletzung über `matchdaysMissed`, Sperre über das Kartenkonto.
  const verletzungAn = (spieltag: number) =>
    saisonId ? verletzungFuerSpieltag(data.injuryHistoryRows, saisonId, spieltag, (id) => spieltagNummer(id) ?? 0) : null;
  const sperren = (gameState?.seasonState.kartenKonto?.sperren ?? []).filter((s) => s.spielerId === data.playerId && s.sperreSaisonId === saisonId);
  const ausfallAn = (spieltag: number, matchdayId: string): Pick<Termin, "status" | "diagnose"> | null => {
    const verletzung = verletzungAn(spieltag);
    if (verletzung) return { status: "verletzt", diagnose: verletzung.diagnose ?? null };
    return sperren.some((s) => s.sperreMatchdayId === matchdayId) ? { status: "gesperrt" } : null;
  };

  /* ---- Kader-Stamm und Plätze ---- */
  const kaderRangVon = (id: string) => (nebel ? null : raenge?.disziplinen.get(id)?.kaderRang);
  const rolle: RolleStart | null = gameState ? baueRolleStart(gameState, data.playerId, ids, kaderRangVon) : null;
  const rolleVon = new Map((rolle?.disziplinen ?? []).map((r) => [r.disziplinId, r] as const));

  const zeilen: DisziplinZeile[] = ids.map((id) => {
    const zeile = zeileVon.get(id);
    const gruppe = GRUPPE_VON.get(id)!;
    const spanne = spannen?.disziplinen[id];
    const wert = wertAnzeige(zeile?.value, spanne, nebel, nebelBreite, zeile || spanne ? wertText(id, zeile?.value) : "?");
    const ligaMittel = nebel ? null : medianWert(liga?.disziplinen.get(id) ?? []);
    const delta = nebel ? null : zeile?.disciplineDelta ?? null;

    /* Getragen von: verdeckt nach Gewicht (offen), sonst nach Beitrag. */
    const beitraege = beitraegeJeAttribut(id, nebel ? {} : werte, matrixStandFuer(gameState));
    const attributStats = new Map(data.attributeStats.map((s) => [s.key, s] as const));
    const attribute: TragendesAttribut[] = beitraege.map((b) => {
      const stat = attributStats.get(b.attribut);
      const exakt = !nebel && b.wert != null;
      // Unter Spannen steht ein bekanntes Attribut als Wert oder Bereich, sonst „?“.
      const wertT = exakt ? String(Math.round(b.wert!)) : nebel ? stat?.rangeLabel ?? (stat?.value != null ? String(Math.round(stat.value)) : "?") : "–";
      return {
        attribut: b.attribut,
        name: ATTRIBUT_LABEL[b.attribut],
        bereich: achseVonAttribut(b.attribut),
        gewicht: b.gewicht,
        wertText: wertT,
        wert: exakt ? b.wert : null,
        beitrag: exakt ? b.beitrag : null,
      };
    });
    const traegt = nebel ? attribute : [...attribute].sort((a, b) => (b.beitrag ?? -1) - (a.beitrag ?? -1));

    const rang = raenge?.disziplinen.get(id);
    const r = rolleVon.get(id);
    const vertragslos = raenge?.vertragslos ?? false;
    const grobRang = nebel && rang ? grobeRangStufe(vertragslos ? rang.freiAktivRang : rang.aktivRang, vertragslos ? rang.aktivVon + 1 : rang.aktivVon) : null;

    /* Termine */
    const vorkommen: Array<{ tag: number; matchdayId: string; andere: string | null }> = [];
    for (const eintrag of plan) {
      const slots = [eintrag.discipline1, eintrag.discipline2];
      const slot = slots.findIndex((s) => s?.disciplineId === id);
      if (slot < 0) continue;
      vorkommen.push({ tag: eintrag.matchdayIndex, matchdayId: eintrag.matchdayId, andere: slots[slot === 0 ? 1 : 0]?.disciplineId ?? null });
    }
    const termine: Termin[] = vorkommen.map((v) => {
          const einsatz = meine.find((e) => e.matchdayId === v.matchdayId && e.disciplineId === id);
          const vorbei = gespielteTage.has(v.matchdayId) || v.tag < aktuell;
          const basis: Termin = { spieltag: v.tag, status: "offen", heute: !vorbei && v.tag === aktuell, platz: null, pp: null, feld: null, andere: null };
          if (einsatz) {
            return {
              ...basis,
              status: "gespielt",
              heute: false,
              platz: einsatz.rankInDiscipline ?? null,
              pp: rund1(einsatz.points),
              feld: feldJeSpieltag.get(`${v.matchdayId}::${id}`) ?? null,
            };
          }
          const ausfall = ausfallAn(v.tag, v.matchdayId);
          if (ausfall) return { ...basis, ...ausfall, kommt: !vorbei };
          if (vorbei) {
            const sonst = meine.find((e) => e.matchdayId === v.matchdayId);
            if (sonst) return { ...basis, status: "andere", andere: nameVon.get(sonst.disciplineId) ?? sonst.disciplineId };
            return { ...basis, status: "nicht" };
          }
          return gesetzt.has(`${v.matchdayId}::${id}`) ? { ...basis, status: "gesetzt" } : basis;
        });
    const gespielt = termine.filter((t) => t.status === "gespielt");
    const plaetzeSaison = gespielt.map((t) => t.platz).filter(endlich);
    const felder = gespielt.map((t) => t.feld).filter(endlich);

    const kommende = vorkommen.filter((v) => !gespielteTage.has(v.matchdayId) && v.tag >= aktuell);
    const offen = kommende.find((v) => !ausfallAn(v.tag, v.matchdayId)) ?? null;

    return {
      id,
      name: nameVon.get(id) ?? id,
      gruppe: gruppe.id,
      gruppeName: gruppe.name,
      bereich: ECKE_BEREICH[gruppe.id],
      plaetze: r?.plaetze ?? zeile?.playerCount ?? null,
      wert,
      delta,
      ligaMittel,
      ligaDelta: ligaMittel != null && wert.art === "exakt" && wert.von != null ? rund1(wert.von - ligaMittel) : null,
      traegt,
      kader: {
        rang: nebel ? null : rang?.kaderRang ?? null,
        von: nebel ? null : rang?.kaderVon ?? null,
        stamm: !nebel && Boolean(r?.stamm),
      },
      liga: {
        rang: nebel ? null : (vertragslos ? rang?.freiAktivRang : rang?.aktivRang) ?? null,
        von: nebel ? null : rang?.aktivVon ?? null,
        eigenRang: nebel || vertragslos ? null : rang?.ligaRang ?? null,
        eigenVon: nebel || vertragslos ? null : rang?.ligaVon ?? null,
        grob: grobRang,
      },
      saison: {
        termine,
        einsaetze: gespielt.length,
        pp: gespielt.length ? rund1(gespielt.reduce((s, t) => s + (t.pp ?? 0), 0)) : null,
        oePlatz: plaetzeSaison.length ? rund1(mittel(plaetzeSaison)!) : null,
        bester: plaetzeSaison.length ? Math.min(...plaetzeSaison) : null,
        feld: felder.length ? Math.round(mittel(felder)!) : null,
        ppRang: !gespielt.length ? null : zeile?.seasonPointsRank ?? null,
        ppVon: ppSpielerJeDisziplin.get(id)?.size ?? null,
      },
      laufbahn: laufbahnZeile(zeile),
      naechster: offen ? { spieltag: offen.tag, heute: offen.tag === aktuell, gesetzt: gesetzt.has(`${offen.matchdayId}::${id}`) } : null,
      faelltAus: !offen && kommende.length > 0,
    } satisfies DisziplinZeile;
  });

  /* ---- Ecken ---- */
  const netzFelder = feldStand ? baueNetzFelder(feldStand, feldBezug) : null;
  const zeilenVon = new Map(zeilen.map((z) => [z.id, z] as const));
  const ecken: EckeZeile[] = NETZ_GRUPPEN.map((gruppe) => {
    const wertZeile = (id: string) => zeileVon.get(id)?.value;
    let von: number | null = null;
    let bis: number | null = null;
    let art: WertAnzeige["art"] = "unbekannt";
    if (spannen) {
      const u = gruppenWert(gruppe, (id) => spannen.disziplinen[id]?.von);
      const o = gruppenWert(gruppe, (id) => spannen.disziplinen[id]?.bis);
      if (u != null && o != null) {
        von = Math.round(u);
        bis = Math.round(o);
        art = von === bis ? "exakt" : "nebel";
      }
    } else if (nebel) {
      const u = nebelBreite > 0 ? eckWert(gruppe, wertZeile, nebelBreite as 5 | 10) : null;
      if (u != null) {
        von = u;
        bis = Math.min(100, u + nebelBreite - 1);
        art = "nebel";
      }
    } else {
      const w = gruppenWert(gruppe, wertZeile);
      if (w != null) {
        von = bis = w;
        art = "exakt";
      }
    }
    const text = von == null ? "?" : art === "exakt" ? von.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : `${Math.floor(von)}–${Math.round(bis!)}`;
    const eigenWert = art === "exakt" ? von : null;
    const wertVon = (id: string) => {
      const p: Player | undefined = mengen?.spielerVon.get(id);
      return p ? gruppenWert(gruppe, (d) => eignungVon(p, d)) : null;
    };
    const kaderWerte = !nebel && mengen ? mengen.kaderIds.map(wertVon).filter(endlich) : [];
    const ppEintraege = gruppe.disziplinen.map((id) => zeilenVon.get(id)?.saison.pp ?? 0);
    const ligaAndere = mengen ? mengen.aktiveIds.filter((id) => id !== data.playerId) : [];
    return {
      id: gruppe.id,
      name: gruppe.name,
      bereich: ECKE_BEREICH[gruppe.id],
      disziplinen: [...gruppe.disziplinen],
      wert: { art, von, bis, text },
      ligaMittel: nebel ? null : medianWert(netzFelder?.liga.get(gruppe.id) ?? []),
      kaderSchnitt: !nebel && kaderWerte.length ? mittel(kaderWerte) : null,
      kaderRang: !nebel && teamId && mengen && eigenWert != null ? hypothetischerRang(eigenWert, mengen.kaderIds.filter((id) => id !== data.playerId), wertVon) : null,
      ligaRang: !nebel && teamId && mengen && eigenWert != null ? hypothetischerRang(eigenWert, ligaAndere, wertVon) : null,
      ligaVon: !nebel && teamId && mengen ? ligaAndere.length + 1 : null,
      pp: rund1(ppEintraege.reduce((s, x) => s + x, 0)),
      feldLiga: netzFelder?.liga.get(gruppe.id) ?? [],
    };
  });

  /* ---- Kaderliste ---- */
  const kaderListe =
    !nebel && gameState && teamId && mengen
      ? (disziplinId: string): KaderEintrag[] => {
          const eigenWert = zeileVon.get(disziplinId)?.value ?? null;
          return mengen.kaderIds
            .map((id) => {
              const p = mengen.spielerVon.get(id);
              const w = id === data.playerId ? eigenWert : p ? eignungVon(p, disziplinId) : null;
              return { playerId: id, name: p?.name ?? id, wert: w, ich: id === data.playerId };
            })
            .filter((e): e is { playerId: string; name: string; wert: number; ich: boolean } => endlich(e.wert))
            .sort((a, b) => b.wert - a.wert || a.name.localeCompare(b.name, "de"))
            .map((e, i) => ({ ...e, platz: i + 1 }));
        }
      : null;

  /* ---- Attribut-Mitte der Liga (nur zum Hover) ---- */
  const attributLigaMittel: DisziplinenModell["attributLigaMittel"] = {};
  if (!nebel && mengen) {
    const summen = new Map<string, { s: number; n: number }>();
    for (const id of mengen.ligaIds) {
      const stats = mengen.spielerVon.get(id)?.attributeSheetStats as Record<string, unknown> | undefined;
      if (!stats) continue;
      for (const [k, v] of Object.entries(stats)) {
        if (!endlich(v)) continue;
        const e = summen.get(k) ?? { s: 0, n: 0 };
        e.s += v;
        e.n += 1;
        summen.set(k, e);
      }
    }
    // Im Browser tragen nur wenige Spieler Attributbögen; unter einem Viertel der Liga wäre das kein Liga-Schnitt.
    for (const [k, e] of summen) if (e.n >= mengen.ligaIds.length / 4) attributLigaMittel[k as PlayerGeneratorAttributeKey] = e.s / e.n;
  }

  return {
    zeilen,
    ecken,
    saisonNummer: seasonNummer(saisonId),
    verdeckt: nebel,
    feldLiga,
    feldSchnitt,
    kaderListe,
    attributLigaMittel,
  };
}

/* ------------------------------------------------------------------ Sortieren */

export type SortSchluessel =
  | "name" | "gruppe" | "plaetze" | "wert" | "delta" | "ligaDelta" | "traegt"
  | "kader" | "liga"
  | "einsaetze" | "pp" | "oePlatz" | "bester" | "ppRang"
  | "lbEinsaetze" | "lbPp" | "lbMedaillen" | "lbTop10" | "lbOePlatz"
  | "naechster";

/** Spalten, bei denen kleiner besser ist: die erste Richtung zeigt das Beste oben. */
const KLEIN_ZUERST: ReadonlySet<SortSchluessel> = new Set(["name", "gruppe", "traegt", "kader", "liga", "oePlatz", "bester", "ppRang", "lbOePlatz", "naechster"]);
const GROB_ORDNUNG = ["Spitze (Top 10 %)", "obere Gruppe", "obere Hälfte", "untere Hälfte", "hintere Gruppe"];

export function sortWert(z: DisziplinZeile, k: SortSchluessel): number | string | null {
  switch (k) {
    case "name": return z.name;
    case "gruppe": return z.gruppeName;
    case "plaetze": return z.plaetze;
    case "wert": return wertSchluessel(z.wert);
    case "delta": return z.delta;
    case "ligaDelta": return z.ligaDelta;
    case "traegt": return z.traegt[0]?.name ?? null;
    case "kader": return z.kader.rang;
    case "liga": return z.liga.rang ?? (z.liga.grob ? GROB_ORDNUNG.indexOf(z.liga.grob) + 1 : null);
    case "einsaetze": return z.saison.einsaetze;
    case "pp": return z.saison.pp;
    case "oePlatz": return z.saison.oePlatz;
    case "bester": return z.saison.bester;
    case "ppRang": return z.saison.ppRang;
    case "lbEinsaetze": return z.laufbahn.einsaetze;
    case "lbPp": return z.laufbahn.pp;
    case "lbMedaillen": return z.laufbahn.gold == null ? null : z.laufbahn.gold * 1_000_000 + (z.laufbahn.silber ?? z.laufbahn.podium ?? 0) * 1000 + (z.laufbahn.bronze ?? 0);
    case "lbTop10": return z.laufbahn.top10;
    case "lbOePlatz": return z.laufbahn.oePlatz;
    case "naechster": return z.naechster?.spieltag ?? null;
  }
}

/** `umgekehrt` dreht die Standardrichtung; fehlende Werte stehen immer unten, Gleichstand nach Name. */
export function sortiereZeilen(zeilen: readonly DisziplinZeile[], k: SortSchluessel, umgekehrt = false): DisziplinZeile[] {
  const richtung = (KLEIN_ZUERST.has(k) ? 1 : -1) * (umgekehrt ? -1 : 1);
  return [...zeilen].sort((a, b) => {
    const x = sortWert(a, k);
    const y = sortWert(b, k);
    if (x == null || y == null) return x == null && y == null ? a.name.localeCompare(b.name, "de") : x == null ? 1 : -1;
    const d = typeof x === "string" ? x.localeCompare(String(y), "de") : x - (y as number);
    return d !== 0 ? d * richtung : a.name.localeCompare(b.name, "de");
  });
}

export function startSortRichtungKleinZuerst(k: SortSchluessel): boolean {
  return KLEIN_ZUERST.has(k);
}

/* ------------------------------------------------------------------ Zusammenfassung (Kopf und Fußzeile) */

export type Zusammenfassung = {
  beste: DisziplinZeile | null;
  stamm: DisziplinZeile[];
  nummerEins: number;
  /** Schnitt der Eignungen als Zahl bzw. Bereich; nur, wenn alle 20 bekannt sind. */
  oeWert: WertAnzeige;
  oeLiga: number | null;
  oeKader: number | null;
  oeDelta: number | null;
  oeLigaDelta: number | null;
  oeLigaRang: number | null;
  staerksteEcke: EckeZeile | null;
  schwaechsteEcke: EckeZeile | null;
  top50: DisziplinZeile[] | null;
  ligaVon: number | null;
  bestritten: DisziplinZeile[];
  saisonPp: number | null;
  einsaetze: number;
  oePlatzSaison: number | null;
  besterSaison: number | null;
  laufbahn: { einsaetze: number | null; pp: number | null; gold: number | null; silber: number | null; bronze: number | null; podium: number | null; top10: number | null; oePlatz: number | null; mitMedaille: DisziplinZeile[] };
};

export function fasseZusammen(modell: DisziplinenModell): Zusammenfassung {
  const { zeilen, ecken } = modell;
  const nachWert = sortiereZeilen(zeilen, "wert");
  const bekannt = zeilen.filter((z) => z.wert.von != null);
  const alle = bekannt.length === zeilen.length && zeilen.length > 0;
  const von = alle ? mittel(bekannt.map((z) => z.wert.von!))! : null;
  const bis = alle ? mittel(bekannt.map((z) => z.wert.bis ?? z.wert.von!))! : null;
  const exakt = alle && zeilen.every((z) => z.wert.art === "exakt");
  const oeText = von == null ? "–" : exakt ? von.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : `${Math.round(von)}–${Math.round(bis!)}`;
  const zahlen = (f: (z: DisziplinZeile) => number | null) => zeilen.map(f).filter(endlich);
  const summe = (xs: number[]) => (xs.length ? rund1(xs.reduce((s, x) => s + x, 0)) : null);
  const eckenBekannt = ecken.filter((e) => wertSchluessel(e.wert) != null);
  const eckenSortiert = [...eckenBekannt].sort((a, b) => wertSchluessel(b.wert)! - wertSchluessel(a.wert)!);
  const kader = ecken.map((e) => e.kaderSchnitt).filter(endlich);
  const mitRang = zeilen.filter((z) => z.liga.rang != null);
  const gewichtet = (paare: Array<[number, number]>) => {
    const n = paare.reduce((s, [, c]) => s + c, 0);
    return n ? rund1(paare.reduce((s, [p, c]) => s + p * c, 0) / n) : null;
  };
  const saisonPlaetze = zeilen.filter((z) => z.saison.oePlatz != null).map((z) => [z.saison.oePlatz!, z.saison.einsaetze ?? 1] as [number, number]);
  const bester = zahlen((z) => z.saison.bester);
  const lbPlaetze = zeilen.filter((z) => z.laufbahn.oePlatz != null).map((z) => [z.laufbahn.oePlatz!, z.laufbahn.mitPlatz ?? 1] as [number, number]);
  const lbGold = zahlen((z) => z.laufbahn.gold);
  const lbUnvollstaendig = zeilen.some((z) => z.laufbahn.gold != null && z.laufbahn.silber == null);
  return {
    beste: nachWert.find((z) => z.wert.von != null) ?? null,
    stamm: nachWert.filter((z) => z.kader.stamm),
    nummerEins: zeilen.filter((z) => z.kader.rang === 1).length,
    oeWert: { art: von == null ? "unbekannt" : exakt ? "exakt" : "nebel", von, bis, text: oeText },
    oeLiga: modell.verdeckt ? null : mittel(zahlen((z) => z.ligaMittel)),
    oeKader: kader.length ? mittel(kader) : null,
    oeDelta: summe(zahlen((z) => z.delta)) == null ? null : rund1(mittel(zahlen((z) => z.delta))!),
    oeLigaDelta: zahlen((z) => z.ligaDelta).length === zeilen.length ? rund1(mittel(zahlen((z) => z.ligaDelta))!) : null,
    oeLigaRang: mitRang.length ? Math.round(mittel(mitRang.map((z) => z.liga.rang!))!) : null,
    staerksteEcke: eckenSortiert[0] ?? null,
    // Die schwächste Ecke steht erst fest, wenn alle bekannt sind: im Nebel sind meist nur die besten Werte zu sehen.
    schwaechsteEcke: eckenSortiert.length > 1 && eckenSortiert.length === ecken.length ? eckenSortiert[eckenSortiert.length - 1]! : null,
    top50: modell.verdeckt || !mitRang.length ? null : sortiereZeilen(mitRang.filter((z) => z.liga.rang! <= 50), "liga"),
    ligaVon: mitRang.length ? Math.max(...mitRang.map((z) => z.liga.von ?? 0)) : null,
    bestritten: sortiereZeilen(zeilen.filter((z) => (z.saison.einsaetze ?? 0) > 0), "pp"),
    saisonPp: summe(zahlen((z) => z.saison.pp)),
    einsaetze: zahlen((z) => z.saison.einsaetze).reduce((s, x) => s + x, 0),
    oePlatzSaison: gewichtet(saisonPlaetze),
    besterSaison: bester.length ? Math.min(...bester) : null,
    laufbahn: {
      einsaetze: summe(zahlen((z) => z.laufbahn.einsaetze)),
      pp: summe(zahlen((z) => z.laufbahn.pp)),
      gold: lbGold.length ? lbGold.reduce((s, x) => s + x, 0) : null,
      silber: lbUnvollstaendig ? null : summe(zahlen((z) => z.laufbahn.silber)),
      bronze: lbUnvollstaendig ? null : summe(zahlen((z) => z.laufbahn.bronze)),
      podium: lbUnvollstaendig ? summe(zahlen((z) => z.laufbahn.podium)) : null,
      top10: lbUnvollstaendig ? null : summe(zahlen((z) => z.laufbahn.top10)),
      oePlatz: gewichtet(lbPlaetze),
      mitMedaille: zeilen.filter((z) => (z.laufbahn.gold ?? 0) + (z.laufbahn.silber ?? 0) + (z.laufbahn.bronze ?? 0) + (z.laufbahn.podium ?? 0) > 0),
    },
  };
}
