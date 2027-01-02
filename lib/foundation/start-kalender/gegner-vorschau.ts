/**
 * GEGNERVORSCHAU auf der Startseite (27.12.; Chris: „Nächster Spieltag ist gegen die. Das ist das Team, das ist der Star. Da musst du
 * aufpassen.“). Rein, ohne Bildschirm, nur Anzeige.
 *
 * Star: der erwartete Starter des Tagesgegners, der in seiner Disziplin im Liga-Vergleich am weitesten vorne steht, gerechnet nur
 * aus dem, was man sehen kann (Scouting-Mitte, sonst die offene Disziplinwertung).
 *
 * Keine zweite Rechnung: Namen und Spannen kommen aus `schaetzeGegnerAufstellung` (dieselbe Schätzung wie auf der Taktik-Seite,
 * also nur das, was das eigene Scouting hergibt), die Ränge aus der Kaderstärke je Disziplin (dieselben wie in der
 * Disziplin-Leiste des Teamprofils; „wer ist stärker“ sagt der Kader, nicht die bisherigen Punkte).
 */
import { managerCharakterFuer, type ManagerCharakter } from "@/lib/ai/manager-charakter";
import type { GameState } from "@/lib/data/olyDataTypes";
import { optimaleZuteilung } from "@/lib/lineups/einsatzliste-anzeige";
import { getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";
import { slotsJeEinsatz } from "@/lib/foundation/siegpunkte-je-einsatz";
import type { SpieltagsKarte } from "@/lib/foundation/startseite-modern";
import { verletzteIdsVon } from "@/lib/foundation/team-seite-modell";
import { buildTeamDisciplineRankRowsFromGameState } from "@/lib/foundation/team-discipline-rank-engine";
import { schaetzeGegnerAufstellung, type GegnerSchaetzung, type GegnerSeite } from "@/lib/lineups/gegner-schaetzung";
import { kiDuellAktivFuer } from "@/lib/resolve/ki-duell";
import { scoutFremdSichtFuer } from "@/lib/scouting/scout-fremd";
import { getEffectiveScoutingLevel } from "@/lib/scouting/facility-scout-pipeline-service";
import { spanneMitte } from "@/lib/scouting/scout-spanne";
import { getLeagueOf, getLeagueTeamIds } from "@/lib/season/league-split";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";
import { getOpponentOf } from "@/lib/season/season-fixture-schedule";
import { verletzungsAngabeFuer } from "@/lib/verletzung/verletzungs-anzeige";

/** Ab so vielen Plätzen Abstand gilt eine Seite als klar stärker (bzw. schwächer). */
export const GEGNER_RANG_ABSTAND = 3;
/** Vierergruppe und Staffel: so viele Gegner stehen einzeln da, der Rest wird nur gezählt. */
export const GEGNER_FELD_MAX = 3;

export type VorschauUrteil = "chance" | "gefahr" | "offen";

export type VorschauSpieler = {
  playerId: string;
  name: string;
  /** Sichtbare Spanne (Scouting), `null` wenn nicht erkennbar. */
  spanne: { min: number; max: number } | null;
  /** Woher die Schätzung stammt: eigene Scouting-Stufe zu ihm (0 bis 5) und ob ihr Einsatzmuster erkannt ist (sonst Prognose). */
  scoutStufe?: number;
  muster?: boolean;
  /** Nur im Feld (Vierergruppe, Staffel): für welches Team er startet. */
  teamName?: string;
};

export type VorschauDisziplin = {
  disciplineId: string;
  name: string;
  art: "duell" | "vierer";
  /** Rang 1 ist der beste; in der eigenen Liga, ohne Liga-Split unter allen. */
  rangEigen: number | null;
  rangGegner: number | null;
  urteil: VorschauUrteil | null;
  /** Duell: die erwartete Aufstellung des Gegners. Feld: je Gegner sein stärkster erwarteter Starter. */
  namen: VorschauSpieler[];
  /** Feld: die stärksten Gegner nach Rang, höchstens `GEGNER_FELD_MAX`. */
  feld: Array<{ teamId: string; teamName: string; rang: number | null }>;
  /** Feld: Gegner insgesamt (ohne eigenes Team). */
  feldGroesse: number;
  /** Aus dem eigenen Kader: alle, die heute antreten können, der Stärkste zuerst (Disziplinwertung, dieselbe Zahl wie in der Schätzung). */
  eigene: Array<{ playerId: string; name: string; wert: number }>;
  /** Vorschlag, solange die Disziplin nicht aufgestellt ist: die beste Verteilung über beide Disziplinen, jeder nur einmal. */
  bester: { playerId: string; name: string; wert: number } | null;
};

export type GegnerVorschau = {
  gegnerTeamId: string;
  gegnerName: string;
  disziplinen: VorschauDisziplin[];
  /** Der gefährlichste erwartete Starter DES TAGESGEGNERS: bester geschätzter Liga-Platz in seiner Disziplin. */
  star: (VorschauSpieler & { disziplinName: string; ligaPlatz: number }) | null;
  /** Wie ihr Manager tickt (`managerCharakterFuer`), `null` bei Mitspielern und ohne die Regel `kiDuell`. */
  manager: ManagerCharakter | null;
  verletzte: Array<{ playerId: string; name: string; angabe: string }>;
  /** Grobe Treffsicherheit der Namen, `null` ohne Schätzung. */
  treffsicherheitPct: number | null;
  /** Kaum gescoutet: die Namen sind nur eine Vermutung. */
  vermutung: boolean;
};

const mitte = (s: { min: number; max: number } | null) => (s ? (s.min + s.max) / 2 : -1);

export function vorschauUrteil(rangEigen: number | null, rangGegner: number | null): VorschauUrteil | null {
  if (rangEigen == null || rangGegner == null) return null;
  if (rangGegner - rangEigen >= GEGNER_RANG_ABSTAND) return "chance";
  if (rangEigen - rangGegner >= GEGNER_RANG_ABSTAND) return "gefahr";
  return "offen";
}

export function baueGegnerVorschau(input: {
  gameState: GameState;
  teamId: string;
  matchdayId: string;
  /** Die Karten des nächsten Spieltags (Startseite): sagen, welche Disziplin eine Vierergruppe ist und wer darin steht. */
  karten?: ReadonlyArray<Pick<SpieltagsKarte, "disciplineId" | "art" | "gruppe">>;
}): GegnerVorschau | null {
  const { gameState, teamId, matchdayId } = input;
  const gegnerId = getOpponentOf(gameState, teamId, matchdayId);
  if (!gegnerId) return null;
  const teamName = (id: string) => gameState.teams.find((t) => t.teamId === id)?.name ?? id;
  const spielerName = (id: string) => gameState.players.find((p) => p.id === id)?.name ?? id;

  let plan: ReturnType<typeof getSeasonDisciplineScheduleEntry> = null;
  try {
    plan = getSeasonDisciplineScheduleEntry(gameState, matchdayId);
  } catch {
    // unvollständiger Spielplan: dann eben ohne Disziplinen
  }
  const seiten = (["d1", "d2"] as const).flatMap((seite) => {
    const disciplineId = (seite === "d1" ? plan?.discipline1 : plan?.discipline2)?.disciplineId ?? null;
    const slotCount = disciplineId ? (slotsJeEinsatz(gameState, matchdayId, disciplineId) ?? 0) : 0;
    return disciplineId && slotCount > 0 ? [{ seite: seite as GegnerSeite, disciplineId, slotCount }] : [];
  });

  const schaetze = (gegnerTeamId: string, nur?: (typeof seiten)[number]): GegnerSchaetzung | null => {
    try {
      return schaetzeGegnerAufstellung({
        gameState,
        eigenesTeamId: teamId,
        seasonId: gameState.season.id,
        matchdayId,
        seiten: nur ? [nur] : seiten,
        gegnerTeamId,
      });
    } catch {
      return null;
    }
  };
  const duell = seiten.length > 0 ? schaetze(gegnerId) : null;

  // Kader-Rang wie in der Disziplin-Leiste: in der eigenen Liga, gegen ein Team der anderen Liga beide unter allen.
  const feldArt = getLeagueOf(gameState, teamId) === getLeagueOf(gameState, gegnerId) ? "scoped" : "combined";
  const raenge = new Map(buildTeamDisciplineRankRowsFromGameState(gameState, gameState.disciplines, feldArt).map((z) => [z.teamId, z.disciplineRanks] as const));
  const rang = (id: string, disciplineId: string) => raenge.get(id)?.[disciplineId] ?? null;

  const namenAus = (schaetzung: GegnerSchaetzung | null, seite: GegnerSeite): VorschauSpieler[] =>
    schaetzung?.status === "geschaetzt"
      ? (schaetzung.seiten[seite]?.slots ?? []).flatMap((slot) =>
          slot.spielerId && slot.spielerName
            ? [{ playerId: slot.spielerId, name: slot.spielerName, spanne: slot.spanne, scoutStufe: getEffectiveScoutingLevel(gameState, teamId, slot.spielerId), muster: schaetzung.quelle === "ki-muster" }]
            : [],
        )
      : [];

  // Kandidaten für den Star: nur Spieler des Tagesgegners, auch dort, wo er in einer Vierergruppe steht.
  const kandidaten: Array<VorschauSpieler & { disziplinName: string; disciplineId: string }> = [];
  const eigenKader = gameState.rosters.filter((r) => r.teamId === teamId).flatMap((r) => gameState.players.filter((p) => p.id === r.playerId));
  const eigeneIn = (disciplineId: string) =>
    eigenKader
      .flatMap((p) => {
        const wert = p.disciplineRatings?.[disciplineId];
        if (typeof wert !== "number" || getPlayerAvailabilityView(gameState, p.id, teamId, matchdayId).isUnavailable) return [];
        return [{ playerId: p.id, name: p.name, wert }];
      })
      .sort((a, b) => b.wert - a.wert || a.name.localeCompare(b.name, "de"));
  // Beste Verteilung deiner Leute auf die noch offenen Seiten (dieselbe Zuteilung wie das Gold der Einsatzliste): jeder nur einmal,
  // zusammen am stärksten. Wer schon aufgestellt ist, steht nicht mehr zur Wahl.
  const gesetzt = (gameState.seasonState.lineupDrafts ?? []).find((d) => d.teamId === teamId && d.seasonId === gameState.season.id && d.matchdayId === matchdayId)?.entries ?? [];
  const gesetzteIds = new Set(gesetzt.map((e) => e.playerId));
  const offen = seiten.filter((s) => !gesetzt.some((e) => e.disciplineSide === s.seite));
  const slotKeys = offen.flatMap(({ seite, slotCount }) => Array.from({ length: slotCount }, (_, i) => `${seite}-${i}`));
  const freie = [...new Set(offen.flatMap((s) => eigeneIn(s.disciplineId).map((e) => e.playerId)))].filter((id) => !gesetzteIds.has(id));
  const wertVon = new Map(offen.map((s) => [s.seite, new Map(eigeneIn(s.disciplineId).map((e) => [e.playerId, e] as const))] as const));
  const zuteilung = optimaleZuteilung({
    slotKeys,
    slotWerteJeSpieler: freie.map((id) => [id, slotKeys.map((slotKey) => ({ slotKey, projectedScore: wertVon.get(slotKey.slice(0, 2) as GegnerSeite)?.get(id)?.wert ?? null }))] as const),
    nameVon: spielerName,
  });
  const besterIn = (seite: GegnerSeite) =>
    slotKeys
      .filter((k) => k.startsWith(seite))
      .flatMap((k) => {
        const id = zuteilung.jeSlot.get(k)?.id;
        const e = id ? wertVon.get(seite)?.get(id) : undefined;
        return e ? [e] : [];
      })
      .sort((a, b) => b.wert - a.wert)[0] ?? null;
  const disziplinen = seiten.map((eintrag): VorschauDisziplin => {
    const { seite, disciplineId } = eintrag;
    const name = gameState.disciplines.find((d) => d.id === disciplineId)?.name ?? disciplineId;
    const eigen = rang(teamId, disciplineId);
    const karte = input.karten?.find((k) => k.disciplineId === disciplineId);
    if (karte?.art === "vierer") {
      const andere = karte.gruppe
        .filter((m) => m.teamId !== teamId)
        .map((m) => ({ teamId: m.teamId, teamName: m.name, rang: rang(m.teamId, disciplineId) }))
        .sort((a, b) => (a.rang ?? 999) - (b.rang ?? 999) || a.teamName.localeCompare(b.teamName, "de"));
      const vorne = andere.slice(0, GEGNER_FELD_MAX);
      kandidaten.push(...namenAus(schaetze(gegnerId, eintrag), seite).map((n) => ({ ...n, disziplinName: name, disciplineId })));
      const namen = vorne.flatMap((g) => {
        const bester = namenAus(schaetze(g.teamId, eintrag), seite).sort((a, b) => mitte(b.spanne) - mitte(a.spanne))[0];
        return bester ? [{ ...bester, teamName: g.teamName }] : [];
      });
      return { disciplineId, name, art: "vierer", rangEigen: eigen, rangGegner: null, urteil: null, namen, feld: vorne, feldGroesse: andere.length, eigene: eigeneIn(disciplineId), bester: besterIn(seite) };
    }
    const sie = rang(gegnerId, disciplineId);
    kandidaten.push(...namenAus(duell, seite).map((n) => ({ ...n, disziplinName: name, disciplineId })));
    return {
      disciplineId,
      name,
      art: "duell",
      rangEigen: eigen,
      rangGegner: sie,
      urteil: vorschauUrteil(eigen, sie),
      namen: namenAus(duell, seite),
      feld: [],
      feldGroesse: 0,
      eigene: eigeneIn(disciplineId),
      bester: besterIn(seite),
    };
  });

  // Vergleichsfeld: alle Kader der Liga des Gegners (ohne Liga-Split alle), je Spieler nur der sichtbare Wert.
  const liga = getLeagueOf(gameState, gegnerId);
  const ligaTeams = new Set(liga ? getLeagueTeamIds(gameState, liga) : gameState.teams.map((t) => t.teamId));
  const spielerNachId = new Map(gameState.players.map((p) => [p.id, p]));
  const feldWerte = new Map<string, Array<{ playerId: string; wert: number }>>();
  const werteIn = (disciplineId: string) => {
    let werte = feldWerte.get(disciplineId);
    if (!werte) {
      werte = gameState.rosters.flatMap((r) => {
        const spieler = ligaTeams.has(r.teamId) ? spielerNachId.get(r.playerId) : undefined;
        if (!spieler) return [];
        const sicht = scoutFremdSichtFuer(gameState, teamId, spieler);
        const spanne = sicht?.disziplinen[disciplineId];
        const wert = sicht ? (spanne ? spanneMitte(spanne) : null) : spieler.disciplineRatings?.[disciplineId];
        return typeof wert === "number" ? [{ playerId: spieler.id, wert }] : [];
      });
      feldWerte.set(disciplineId, werte);
    }
    return werte;
  };
  const gefahr = kandidaten
    .filter((n) => n.spanne)
    .map((n) => ({ ...n, ligaPlatz: 1 + werteIn(n.disciplineId).filter((x) => x.playerId !== n.playerId && x.wert > mitte(n.spanne)).length }))
    .sort((a, b) => a.ligaPlatz - b.ligaPlatz || mitte(b.spanne) - mitte(a.spanne) || a.name.localeCompare(b.name, "de"))[0];
  const star = gefahr ?? null;

  // Manager-Charakter nur, wo er auch wirkt: KI-geführter Gegner in einem Spiel mit der Regel `kiDuell`.
  const mensch =
    (gameState.seasonState.teamControlSettings?.[gegnerId]?.controlMode ??
      (gameState.teams.find((t) => t.teamId === gegnerId)?.humanControlled ? "manual" : "ai")) === "manual";
  const manager = !mensch && kiDuellAktivFuer(gameState, matchdayId) ? managerCharakterFuer(gameState, gegnerId) : null;

  // Verletzte nur für den laufenden Spieltag: was in drei Wochen ist, weiß heute niemand.
  const verletztIds = matchdayId === gameState.matchdayState?.matchdayId ? verletzteIdsVon(gameState) : new Set<string>();
  const verletzte = gameState.rosters
    .filter((r) => r.teamId === gegnerId && verletztIds.has(r.playerId))
    .map((r) => ({ playerId: r.playerId, name: spielerName(r.playerId), angabe: verletzungsAngabeFuer(gameState, r.playerId)?.restText ?? "verletzt" }));

  const geschaetzt = duell?.status === "geschaetzt" ? duell : null;
  return {
    gegnerTeamId: gegnerId,
    gegnerName: teamName(gegnerId),
    disziplinen,
    star,
    manager,
    verletzte,
    treffsicherheitPct: geschaetzt?.treffsicherheitPct ?? null,
    vermutung: geschaetzt != null && geschaetzt.stufe <= 1,
  };
}
