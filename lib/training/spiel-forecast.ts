/**
 * SPIEL-FORECAST (Chris, 25.12.): „geht das mit ner art forecast, basierend auf dem was er evtl schon geleistet hat + wo er potentiell noch eingesetzt wird?“
 *
 * REINE ANZEIGE: nichts hier schreibt in den Spielstand, die Buchung liest diese Datei nicht.
 *
 * Je restlichem Spieltag und je Spieler des Klubs: steht er in einer der zwei Disziplinen (gesetzte Aufstellung, sonst der beste
 * Vorschlag nach Eignung und Verletzungsrisiko), und wie müde geht er hinein und heraus. Dieselben Aufrufe wie die Buchung
 * (`projectMatchdayInjuryRisk`, `calculatePlayerRecovery`, Pause nach der Saisonmitte, Trainingsschicht), nur in die Zukunft.
 * Daraus kommen die erwartete Leistung je Einsatz („Spiel“) und die Erschöpfung für das Training.
 *
 * Grenzen: künftige Verletzungen und Wechsel im Kader sind unbekannt; die Platzstufe ist „mittel“.
 */
import { altersTrainingFaktorFuer } from "@/lib/verletzung/alters-training-risiko";
import type { GameState, Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { KI_KRAEFTE } from "@/lib/ai/ki-kraefte-schonen";
import { getRecoveryTrainingFatigueReductionPct, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { belastungsRegelFuer } from "@/lib/fatigue/belastung-regel-stempel";
import { getInjuryRiskPercent } from "@/lib/fatigue/fatigue-calibration";
import {
  calculatePlayerRecovery,
  getPlayerActiveRecoveryCredit,
  getPlayerGesamtFatigue,
  getPlayerTrainingFatigueShare,
  isBelastungsPauseNachSpieltag,
  projectMatchdayInjuryRisk,
} from "@/lib/fatigue/fatigue-injury-service";
import { optimaleZuteilung } from "@/lib/lineups/einsatzliste-anzeige";
import { verletzungsQuoteWirksam } from "@/lib/resolve/verletzungs-quote";
import { bestimmeAusfallSpielerFuerSpieltag } from "@/lib/training/spieltag-training";
import { resolveSeasonTotalMatchdays } from "@/lib/training/matchday-training-accumulator";
import { FATIGUE_LOAD_BY_MODE } from "@/lib/training/training-mode-presentation";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";
import { kaderSymmetrieFaktorFuer } from "@/lib/resolve/kader-symmetrie";
import { kaderTrainingFaktorFuer } from "@/lib/resolve/kader-training";
import { wachstumsQuelleFuer } from "@/lib/resolve/wachstums-bremse";
import { entwicklungsParameter, entwicklungsParameterFuer, leistungsFaktor } from "@/lib/training/entwicklung-neu";
import { istDiligent, mittleresZJeEinsatz, skalierePositiv, verteileLeistung } from "@/lib/training/entwicklung-tag";
import { gueteFaktor } from "@/lib/training/wachstums-formel";
import { erwarteteSpielGuete } from "@/lib/training/leistung-je-spiel-guete";
import { leistungFormelFuerTag, mvsKlassenRaenge } from "@/lib/training/wachstums-formel-tag";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

export type ForecastEinsatz = {
  disziplinId: string;
  seite: "d1" | "d2";
  /** Aus der gesetzten Aufstellung oder aus dem Vorschlag. */
  quelle: "aufstellung" | "vorschlag";
};

export type ForecastTag = {
  matchdayId: string;
  /** Spieltag-Nummer in der Saison (1-basiert). */
  nummer: number;
  /** Verletzt: kein Einsatz, kein Training. */
  ausfall: boolean;
  einsatz: ForecastEinsatz | null;
  /** Die zwei Disziplinen des Tages mit Platz im Kader nach Eignung (1 = Bester) und Zahl der Plätze. */
  disziplinen: Array<{ disziplinId: string; seite: "d1" | "d2"; kaderRang: number; plaetze: number }>;
  /** Match-Konto NACH dem Spieltag (ohne Trainingsschicht). */
  konto: number;
  /** Trainingsschicht VOR dem Training dieses Tages. */
  schichtVorher: number;
  /** Gesamte Erschöpfung nach dem Spieltag (Konto + Trainingsschicht). */
  erschoepfung: number;
};

export type KaderForecast = Map<string, ForecastTag[]>;

const klemme = (wert: number) => Math.max(0, Math.min(100, Number(wert.toFixed(2))));
const modusVon = (player: Player): PlayerTrainingMode =>
  player.trainingMode === "leicht" || player.trainingMode === "hart" ? player.trainingMode : "mittel";

const cache = new WeakMap<GameState, Map<string, KaderForecast>>();

function eignungVon(player: Player, disziplinId: string): number {
  const wert = player.disciplineRatings?.[disziplinId];
  return typeof wert === "number" && Number.isFinite(wert) ? wert : 0;
}

/**
 * Forecast für den ganzen Klub (die Aufstellung hängt an allen). `modi` überschreibt die Trainingsstufe einzelner Spieler („was wäre bei Hart“).
 * Je Spielstand und Stufen-Stand einmal gerechnet.
 */
export function kaderSpielForecast(
  gameState: GameState,
  teamId: string,
  modi?: Readonly<Record<string, PlayerTrainingMode>>,
): KaderForecast {
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kader = gameState.rosters.filter((r) => r.teamId === teamId).map((r) => spieler.get(r.playerId)).filter((p): p is Player => Boolean(p));
  // Nur echte Abweichungen zählen, damit die Übersicht (alle mit ihrer Stufe) eine Rechnung teilt.
  const abweichend = Object.entries(modi ?? {})
    .filter(([id, m]) => { const p = spieler.get(id); return p && modusVon(p) !== m; })
    .sort(([a], [b]) => a.localeCompare(b));
  const schluessel = `${teamId}|${abweichend.map(([id, m]) => `${id}:${m}`).join(",")}`;
  let jeState = cache.get(gameState);
  if (!jeState) cache.set(gameState, (jeState = new Map()));
  const gemerkt = jeState.get(schluessel);
  if (gemerkt) return gemerkt;
  const ergebnis = rechne(gameState, teamId, kader, new Map(abweichend));
  jeState.set(schluessel, ergebnis);
  return ergebnis;
}

function rechne(gameState: GameState, teamId: string, kader: Player[], modi: Map<string, PlayerTrainingMode>): KaderForecast {
  const ergebnis: KaderForecast = new Map(kader.map((p) => [p.id, [] as ForecastTag[]]));
  const ids = gameState.season?.matchdayIds ?? [];
  const aktuell = gameState.matchdayState?.matchdayId ?? ids[0] ?? null;
  const fenster = ids.slice(aktuell ? Math.max(0, ids.indexOf(aktuell)) : 0);
  if (kader.length === 0 || fenster.length === 0) return ergebnis;

  const seasonId = gameState.season.id;
  const spieltageGesamt = resolveSeasonTotalMatchdays(gameState);
  const rehaFaktor = Math.max(0, Math.min(1, 1 - getRecoveryTrainingFatigueReductionPct(getTeamFacilityState(gameState, teamId)) / 100));
  const regel = belastungsRegelFuer(gameState);
  const quote = verletzungsQuoteWirksam(gameState, aktuell);
  const modus = new Map(kader.map((p) => [p.id, modi.get(p.id) ?? modusVon(p)] as const));
  const erholung = new Map<PlayerTrainingMode, { aktiv: number; bank: number; verletzt: number }>();
  for (const m of new Set(modus.values())) {
    const r = calculatePlayerRecovery(gameState, teamId, m);
    erholung.set(m, { aktiv: getPlayerActiveRecoveryCredit(gameState, teamId, m), bank: r.normalRecovery, verletzt: r.injuryRecovery });
  }
  const stand = new Map(
    kader.map((p) => {
      const schicht = getPlayerTrainingFatigueShare(p, seasonId);
      const eintrag: { konto: number; schicht: number } = { konto: klemme(getPlayerGesamtFatigue(gameState, p, teamId) - schicht), schicht };
      return [p.id, eintrag] as const;
    }),
  );
  const plan = new Map(
    (gameState.seasonState?.disciplineSchedule ?? []).filter((e) => e.seasonId === seasonId).map((e) => [e.matchdayId, e] as const),
  );
  const entwuerfe = new Map<string, NonNullable<GameState["seasonState"]["lineupDrafts"]>[number]>();
  for (const d of gameState.seasonState?.lineupDrafts ?? []) {
    if (d.teamId !== teamId || d.seasonId !== seasonId) continue;
    const alt = entwuerfe.get(d.matchdayId);
    if (!alt || d.updatedAt > alt.updatedAt) entwuerfe.set(d.matchdayId, d);
  }

  for (const matchdayId of fenster) {
    const ausfall = bestimmeAusfallSpielerFuerSpieltag(gameState, matchdayId);
    const tag = plan.get(matchdayId);
    const seiten = ([["d1", tag?.discipline1], ["d2", tag?.discipline2]] as const).flatMap(([seite, d]) =>
      d?.disciplineId ? [{ seite, disziplinId: d.disciplineId, plaetze: Math.max(0, Math.floor(d.playerCount ?? 0)) }] : [],
    );
    const verfuegbar = kader.filter((p) => !ausfall.has(p.id));
    // Projektion je Spieler: mit welcher Erschöpfung er in den Verletzungswurf ginge, wenn er antritt.
    const nachEinsatz = new Map(
      verfuegbar.map((p) => {
        const e = erholung.get(modus.get(p.id)!)!;
        return [
          p.id,
          projectMatchdayInjuryRisk({
            player: p as Pick<Player, "traitsPositive" | "traitsNegative">,
            currentFatigue: stand.get(p.id)!.konto,
            intensity: "normal",
            activeRecovery: e.aktiv,
            regel,
            slot: regel === "v2" ? { stufe: "medium", resistenz: null } : null,
            quote,
          }).fatigueBeforeRoll,
        ] as const;
      }),
    );

    const einsatz = new Map<string, ForecastEinsatz>();
    const belegt = new Map<string, number>();
    for (const eintrag of entwuerfe.get(matchdayId)?.entries ?? []) {
      const seite = seiten.find((s) => s.disziplinId === eintrag.disciplineId && s.seite === eintrag.disciplineSide);
      if (!seite || !nachEinsatz.has(eintrag.playerId) || einsatz.has(eintrag.playerId)) continue;
      einsatz.set(eintrag.playerId, { disziplinId: seite.disziplinId, seite: seite.seite, quelle: "aufstellung" });
      belegt.set(seite.seite, (belegt.get(seite.seite) ?? 0) + 1);
    }

    // Offene Plätze: beste Besetzung nach Eignung minus Verletzungsrisiko (ein Spieler je Spieltag höchstens einmal).
    const offen = seiten.flatMap((s) =>
      Array.from({ length: Math.max(0, s.plaetze - (belegt.get(s.seite) ?? 0)) }, (_, i) => ({ key: `${s.seite}#${i}`, seite: s })),
    );
    if (offen.length > 0) {
      const werte: Array<[string, Array<{ slotKey: string; projectedScore: number | null }>]> = verfuegbar
        .filter((p) => !einsatz.has(p.id))
        .map((p) => {
          const risiko = getInjuryRiskPercent(klemme(nachEinsatz.get(p.id)! + stand.get(p.id)!.schicht), quote) * altersTrainingFaktorFuer(gameState, p, modus.get(p.id)) * KI_KRAEFTE.punkteJeRisikoProzent;
          return [p.id, offen.map((o) => ({ slotKey: o.key, projectedScore: Math.max(0.01, eignungVon(p, o.seite.disziplinId) - risiko) }))];
        });
      const zuteilung = optimaleZuteilung({ slotKeys: offen.map((o) => o.key), slotWerteJeSpieler: werte, nameVon: (id) => id });
      for (const o of offen) {
        const id = zuteilung.jeSlot.get(o.key)?.id;
        if (id) einsatz.set(id, { disziplinId: o.seite.disziplinId, seite: o.seite.seite, quelle: "vorschlag" });
      }
    }

    const nummer = ids.indexOf(matchdayId) + 1;
    const pause = isBelastungsPauseNachSpieltag(gameState, matchdayId);
    for (const p of kader) {
      const s = stand.get(p.id)!;
      const m = modus.get(p.id)!;
      const e = erholung.get(m)!;
      const verletzt = ausfall.has(p.id);
      const da = einsatz.get(p.id) ?? null;
      if (verletzt) s.konto = klemme(s.konto - e.verletzt);
      else if (da) s.konto = nachEinsatz.get(p.id)!;
      else s.konto = klemme(s.konto - e.bank);
      const schichtVorher = s.schicht;
      if (!verletzt) s.schicht = Number((s.schicht + (FATIGUE_LOAD_BY_MODE[m] / spieltageGesamt) * rehaFaktor).toFixed(2));
      ergebnis.get(p.id)!.push({
        matchdayId,
        nummer,
        ausfall: verletzt,
        einsatz: da,
        disziplinen: seiten.map((seite) => {
          const meine = eignungVon(p, seite.disziplinId);
          return {
            disziplinId: seite.disziplinId,
            seite: seite.seite,
            plaetze: seite.plaetze,
            kaderRang: 1 + kader.filter((q) => q.id !== p.id && eignungVon(q, seite.disziplinId) > meine).length,
          };
        }),
        konto: s.konto,
        schichtVorher,
        erschoepfung: klemme(s.konto + s.schicht),
      });
      if (pause) s.konto = klemme(s.konto - e.bank);
    }
  }
  return ergebnis;
}

/** Die Tage eines Spielers (leer ohne Klub). */
export function spielForecastTage(gameState: GameState, playerId: string, modus?: PlayerTrainingMode): ForecastTag[] | null {
  const teamId = gameState.rosters.find((r) => r.playerId === playerId)?.teamId;
  if (!teamId) return null;
  return kaderSpielForecast(gameState, teamId, modus ? { [playerId]: modus } : undefined).get(playerId) ?? null;
}

/**
 * Erwartete Güte eines Einsatzes (nur Wachstumsformel): der heutige Rang in der Marktwert-Klasse; ohne Rang (Saisonbeginn) die mittlere Güte
 * der Vorsaison, ohne beides durchschnittlich (1).
 */
function erwarteteGuete(gameState: GameState, player: Player): number {
  const jeSpiel = erwarteteSpielGuete(gameState, player);
  if (jeSpiel != null) return jeSpiel;
  const rang = mvsKlassenRaenge(gameState).get(player.id);
  if (rang) return gueteFaktor(rang.rang, rang.von);
  const vorsaison = mittleresZJeEinsatz(player.leistungsErwartung);
  return vorsaison != null ? Math.max(0, 1 + vorsaison) : 1;
}

/** Erwartete Leistungseinheit je Einsatz (alte Regel, mit Vorzeichen): diese Saison, gemischt mit der Vorsaison. */
function erwarteteEinheit(gameState: GameState, player: Player): number {
  const akku = player.seasonTrainingAccumulator;
  const einheiten = (akku && akku.seasonId === gameState.season.id ? (akku.verlauf ?? []) : []).flatMap((e) => Object.values(e.y ?? {}));
  const vorsaison = mittleresZJeEinsatz(player.leistungsErwartung);
  const gewicht = vorsaison != null ? entwicklungsParameter().erwartungGewichtTage : 0;
  const nenner = einheiten.length + gewicht;
  return nenner > 0 ? (einheiten.reduce((a, b) => a + b, 0) + gewicht * (vorsaison ?? 0)) / nenner : 0;
}

/**
 * Erwartete Leistung (je Attribut) EINES Einsatztages mit dem Stand `player` (schon projizierte Attribute). `bisher` = Spieltage der Saison
 * mit Einsatz vor diesem Tag (gebucht und geschätzt), wie die Buchung sie für die 15-Einsätze-Grenze zählt.
 */
export function erwarteteEinsatzLeistung(input: {
  gameState: GameState;
  player: Player;
  disziplinId: string;
  matchdayId: string;
  bisher: ReadonlyArray<{ m: string; s: string; y?: Record<string, number> }>;
}): ForecastAttribute {
  const { gameState, player, disziplinId, matchdayId } = input;
  const formel = leistungFormelFuerTag(gameState, player, input.bisher, matchdayId);
  if (formel) {
    const menge = formel.basis * erwarteteGuete(gameState, player);
    return menge > 0 ? verteileLeistung(new Map([[disziplinId, menge]]), matrixStandFuer(gameState)) : {};
  }
  const einheit = erwarteteEinheit(gameState, player);
  if (einheit === 0) return {};
  const faktor = leistungsFaktor(istDiligent(player), entwicklungsParameterFuer(gameState));
  return skalierePositiv(
    verteileLeistung(new Map([[disziplinId, einheit]]), matrixStandFuer(gameState), faktor),
    kaderTrainingFaktorFuer(gameState, player.id, matchdayId) * wachstumsQuelleFuer(gameState, "leistung", matchdayId),
    kaderSymmetrieFaktorFuer(gameState, player.id, matchdayId) * wachstumsQuelleFuer(gameState, "leistung", matchdayId),
  );
}

export type ForecastAttribute = Partial<Record<PlayerGeneratorAttributeName, number>>;
