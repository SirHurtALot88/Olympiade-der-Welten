/**
 * SAISON-PROGNOSE DER ENTWICKLUNG (07.12.): was die Buchung bis Saisonende auf die Attribute legt, Spieltag fuer Spieltag.
 *
 * Chris, 07.12.: „hier stimmt was nicht ... das soll so nicht sein!" und „man trainiert doch attribute und nicht direkt die
 * eignung". Zwei Anzeigen rechneten anders als die Buchung:
 *  - die Netto-Spalte der Trainingsseite kam aus der alten Saisonend-Rechnung (`buildOrganicSeasonProgression`) mit dem
 *    KLASSENPROFIL statt der Ziel-Disziplin, die je Spieltag gebucht wird;
 *  - „Eignung bis Saisonende" legte nur den Trainingszuwachs T auf die Attribute, ohne den Abbau A (Regel neu2: rund 10 Punkte
 *    je Saison), und machte daraus ueber den Ligarang einen viel zu grossen Eignungssprung.
 *
 * Hier steht EINE Rechnung fuer beide, und es ist die der Buchung (`matchday-training-accumulator.ts`): je Spieltag
 * `berechneSpieltagsZuwachs` (T und A, Ligafaktor, Guete, Vorlieben) und `fuehreTagZusammen` (Decke, Boden, Leistung). Die Leistung L ist
 * eine ERWARTUNG (Schnitt der gebuchten Spieltage, gemischt mit der Erwartung aus der Vorsaison wie in der Saisonend-Prognose; ohne beides
 * 0), weil die echten PP der kommenden Spieltage niemand kennt. Verletzte Spieltage: kein T, kein L, kein A (wie gebucht).
 * Nichts hier schreibt in den Spielstand.
 */
import { ausfallFuerVorschau } from "@/lib/verletzung/verletzungs-anzeige";
import { wachstumsQuelleFuer } from "@/lib/resolve/wachstums-bremse";
import { leistungErwartungFormelJeTag, wachstumsFaktorenFuer } from "@/lib/training/wachstums-formel-tag";
import { leereRechnungsSumme, type RechnungsSumme } from "@/lib/training/wachstums-rechnung";
import { kaderTrainingFaktorFuer } from "@/lib/resolve/kader-training";
import { kaderSymmetrieFaktorFuer } from "@/lib/resolve/kader-symmetrie";
import type { GameState, Player, PlayerGeneratorAttributeName, PlayerTrainingsZiel } from "@/lib/data/olyDataTypes";
import { entwicklungNeuFuer } from "@/lib/resolve/entwicklung-regel";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";
import { entwicklungsParameter, entwicklungsParameterFuer } from "@/lib/training/entwicklung-neu";
import { fuehreTagZusammen, leistungsErwartungJeTag, type AttributWerte } from "@/lib/training/entwicklung-tag";
import { berechneSpieltagsZuwachs, bestimmeAusfallSpielerFuerSpieltag, hatVollenAttributbogen } from "@/lib/training/spieltag-training";
import type { TrainingsGuete } from "@/lib/training/trainings-guete";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";
import { erwarteteEinsatzLeistung, spielForecastTage } from "@/lib/training/spiel-forecast";
import { addiereTagesQuellen, leereQuellen, type TagesQuellen, type ZuwachsQuellen } from "@/lib/training/zuwachs-quellen";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

export type SaisonEntwicklungsPrognose = {
  modus: PlayerTrainingMode;
  /** Spieltage im Fenster, davon trainiert / verletzt. */
  spieltageImFenster: number;
  spieltageTrainiert: number;
  spieltageVerletzt: number;
  /** Je Attribut ueber das Fenster: Training (>= 0), Leistung (Erwartung, mit Vorzeichen), Abbau (>= 0), Netto = T + L - A. */
  training: AttributWerte;
  leistung: AttributWerte;
  abbau: AttributWerte;
  netto: AttributWerte;
  trainingSumme: number;
  leistungSumme: number;
  abbauSumme: number;
  /** T + L - A, Summe ueber die zwoelf Attribute. */
  nettoSumme: number;
  /** Nur Anzeige: der Teil von `training`, der ohne Training kaeme (Grundentwicklung bzw. Entfaltung), je Attribut. */
  grund: AttributWerte;
  grundSumme: number;
  /** Erwartete Einsaetze im Fenster (Spiel-Forecast), `null` ohne Forecast (Leistung dann gleichmaessig je Spieltag). */
  einsaetze: number | null;
  /** Woher die Punkte kommen (Einsaetze, Training, Einrichtung, Anlage, Entfaltung, Alter ...), nur Anzeige; die Teile ergeben T, L und A. */
  quellen: ZuwachsQuellen;
  /** Herkunft des ersten trainierten Spieltags: Faktoren, mit denen die schon gebuchten Tage fuer die Anzeige aufgeteilt werden (nur Anzeige), `null` ohne Training. */
  referenzQuellen: TagesQuellen | null;
  /** Wachstumsformel: Mengen vor und nach den Faktoren fuer die Anzeige der Rechnung (`wachstums-rechnung.ts`); `null` ohne Formel. */
  rechnung: RechnungsSumme | null;
  /** Trainingsguete des ersten trainierten Spieltags (Wunsch-Passung, Belastung, Entfaltung), `null` ausserhalb von neu2. */
  guete: TrainingsGuete | null;
  /** Der Spieler mit den projizierten Attributen (fuer die Eignung ueber den Ligarang). */
  spielerNachher: Player;
  /** Erster Spieltag des Fensters, an dem der Spieler trainiert (Verletzte: Rueckkehr), sonst `null`. */
  ersterTrainingsSpieltag: { matchdayId: string; nummer: number } | null;
};

function r3(wert: number): number {
  return Math.round(wert * 1000) / 1000;
}

function summe(werte: AttributWerte): number {
  return r3(Object.values(werte).reduce<number>((a, b) => a + (b ?? 0), 0));
}

function addiere(ziel: AttributWerte, werte: AttributWerte, vorzeichen = 1) {
  for (const [attribute, wert] of Object.entries(werte) as Array<[PlayerGeneratorAttributeName, number]>) {
    ziel[attribute] = r3((ziel[attribute] ?? 0) + vorzeichen * wert);
  }
}

/**
 * Erwartete Leistung EINES Spieltags je Attribut: Schnitt der gebuchten Leistung dieser Saison, mit der Erwartung aus der Vorsaison
 * gemischt (`erwartungGewichtTage`), wie die Saisonend-Prognose (`restLeistung` in `organic-season-progression.ts`).
 */
export function erwarteteLeistungJeTag(gameState: GameState, player: Player): AttributWerte {
  const akku = player.seasonTrainingAccumulator;
  const verlauf = akku && akku.seasonId === gameState.season.id ? (akku.verlauf ?? []) : [];
  const gebucht = verlauf.filter((e) => e.s === "t" && !e.o);
  const erwartung = leistungErwartungFormelJeTag(gameState, player) ?? leistungsErwartungJeTag(player, matrixStandFuer(gameState), entwicklungsParameterFuer(gameState), kaderTrainingFaktorFuer(gameState, player.id) * wachstumsQuelleFuer(gameState, "leistung"), kaderSymmetrieFaktorFuer(gameState, player.id) * wachstumsQuelleFuer(gameState, "leistung"));
  const gewicht = erwartung ? entwicklungsParameter().erwartungGewichtTage : 0;
  const nenner = gebucht.length + gewicht;
  const l: AttributWerte = {};
  if (nenner <= 0) return l;
  for (const e of gebucht) addiere(l, e.p ?? {}, 1 / nenner);
  if (erwartung) addiere(l, erwartung, gewicht / nenner);
  return l;
}

function attributeVon(player: Player): AttributWerte | null {
  const stats = player.attributeSheetStats;
  if (!stats) return null;
  const werte: AttributWerte = {};
  for (const a of PROGRESSION_ATTRIBUTE_ORDER) {
    const w = stats[a];
    if (typeof w !== "number" || !Number.isFinite(w)) return null;
    werte[a] = w;
  }
  return werte;
}

/**
 * Projektion bis Saisonende (oder `spieltage` Spieltage ab dem aktuellen) mit Ziel und Modus. `null` ohne vollen Attributbogen.
 * Ohne Ziel (kein KI-Vorschlag moeglich) gibt es kein Training, Abbau und Leistung laufen trotzdem nicht: ohne gebuchten Spieltag
 * bucht auch die Engine nichts (der Spieltag braucht ein Ziel), also bleibt dann alles 0.
 */
export function prognostiziereSaisonEntwicklung(input: {
  gameState: GameState;
  player: Player;
  ziel: PlayerTrainingsZiel | null;
  quelle: "manager" | "ki";
  modus: PlayerTrainingMode;
  spieltage?: number;
  /** Gedankenspiel „Was wäre, wenn“: die ganze Saison ab Spieltag 1 statt ab heute. */
  abSaisonstart?: boolean;
  /** Gedankenspiel: angenommene Leistung je Spieltag statt der erwarteten. */
  leistungAnnahme?: AttributWerte;
}): SaisonEntwicklungsPrognose | null {
  const { gameState, modus } = input;
  if (!hatVollenAttributbogen(input.player) || !attributeVon(input.player)) return null;
  const ids = gameState.season.matchdayIds ?? [];
  const aktuell = gameState.matchdayState?.matchdayId ?? ids[0] ?? null;
  const abIndex = input.abSaisonstart || !aktuell ? 0 : Math.max(0, ids.indexOf(aktuell));
  const fenster = ids.slice(abIndex, input.spieltage != null ? abIndex + Math.max(0, Math.floor(input.spieltage)) : undefined);
  const mitEntwicklung = entwicklungNeuFuer(gameState);
  const leistungJeTag = mitEntwicklung ? (input.leistungAnnahme ?? erwarteteLeistungJeTag(gameState, input.player)) : {};

  let player = input.player;
  // Saison-Deckel (13.12.): der Start der Saison ist der gebuchte `startAttribute`, ohne gebuchten Spieltag der Stand jetzt; die Projektion
  // schreibt nicht in den Spielstand, also halten wir den Start hier fest, damit der Rest je projiziertem Spieltag schrumpft.
  const saisonStart = player.seasonTrainingAccumulator?.seasonId === gameState.season.id && player.seasonTrainingAccumulator.startAttribute
    ? player.seasonTrainingAccumulator.startAttribute
    : attributeVon(player);
  const training: AttributWerte = {};
  const leistung: AttributWerte = {};
  const abbau: AttributWerte = {};
  const quellen = leereQuellen();
  // Die erwartete Leistung oben ist mit den Faktoren am Start gerechnet; fuer die Rechnung teilen wir sie wieder heraus.
  const formelStart = wachstumsFaktorenFuer(gameState, input.player);
  const rechnung: RechnungsSumme | null = formelStart ? leereRechnungsSumme() : null;
  const leistungNach = summe(leistungJeTag);
  const leistungRoh = formelStart && formelStart.gesamt > 1e-6 ? leistungNach / formelStart.gesamt : 0;
  let trainiert = 0;
  let verletzt = 0;
  let guete: TrainingsGuete | null = null;
  let referenzQuellen: TagesQuellen | null = null;
  let ersterTrainingsSpieltag: SaisonEntwicklungsPrognose["ersterTrainingsSpieltag"] = null;
  // Spiel-Forecast (25.12.): Leistung nur an Spieltagen mit erwartetem Einsatz, Erschoepfung aus Training und Einsaetzen. Gedankenspiele
  // (ganze Saison, angenommene Leistung) rechnen wie bisher.
  const forecast = mitEntwicklung && !input.abSaisonstart && !input.leistungAnnahme ? spielForecastTage(gameState, input.player.id, modus) : null;
  const forecastJeTag = new Map((forecast ?? []).map((t) => [t.matchdayId, t] as const));
  const akku = input.player.seasonTrainingAccumulator;
  const gebuchterVerlauf = akku && akku.seasonId === gameState.season.id ? (akku.verlauf ?? []) : [];
  const einsatzVerlauf: Array<{ m: string; s: string; y?: Record<string, number> }> = [...gebuchterVerlauf];
  const grund: AttributWerte = {};
  let einsaetze = 0;
  for (const matchdayId of fenster) {
    if (ausfallFuerVorschau(gameState, matchdayId, bestimmeAusfallSpielerFuerSpieltag(gameState, matchdayId)).has(input.player.id)) {
      verletzt += 1;
      continue;
    }
    if (!ersterTrainingsSpieltag) ersterTrainingsSpieltag = { matchdayId, nummer: ids.indexOf(matchdayId) + 1 };
    if (!input.ziel) continue;
    const plan = forecastJeTag.get(matchdayId) ?? null;
    // Wie die Buchung: `player.fatigue` ist das Match-Konto, „muede“ meint Konto plus Trainingsschicht.
    const schritt = berechneSpieltagsZuwachs({
      gameState,
      player: plan ? { ...player, fatigue: plan.konto } : player,
      ziel: input.ziel,
      quelle: input.quelle,
      modus,
      saisonStart,
      ...(plan ? { erschoepfung: plan.konto + plan.schichtVorher } : {}),
    });
    if (!schritt) continue;
    trainiert += 1;
    if (trainiert === 1) {
      guete = schritt.guete;
      referenzQuellen = schritt.quellen;
    }
    const vorher = attributeVon(player)!;
    let leistungHeute = leistungJeTag;
    if (forecast) {
      leistungHeute = plan?.einsatz
        ? erwarteteEinsatzLeistung({ gameState, player, disziplinId: plan.einsatz.disziplinId, matchdayId, bisher: einsatzVerlauf })
        : {};
      if (plan?.einsatz) {
        einsaetze += 1;
        einsatzVerlauf.push({ m: matchdayId, s: "t", y: { [plan.einsatz.disziplinId]: 0 } });
      }
    }
    // Regel alt (ohne Entwicklung je Spieltag): nur der Zuwachs, genau wie die Alt-Buchung (`bucheZuwachsAufAttribute`).
    const tag = mitEntwicklung
      ? fuehreTagZusammen({ vorher, deckel: schritt.deckel, t: schritt.zuwachs, a: schritt.abbau, l: leistungHeute, saisonRest: schritt.saisonRest })
      : { t: schritt.zuwachs as AttributWerte, p: {} as AttributWerte, a: {} as AttributWerte };
    addiere(training, tag.t);
    for (const [attribute, wert] of Object.entries(tag.t) as Array<[PlayerGeneratorAttributeName, number]>) {
      grund[attribute] = r3((grund[attribute] ?? 0) + wert * (schritt.grundAnteil?.[attribute] ?? 0));
    }
    addiere(leistung, tag.p);
    addiere(abbau, tag.a);
    addiereTagesQuellen(quellen, { t: summe(tag.t), l: summe(tag.p), a: summe(tag.a) }, schritt.quellen);
    const formel = schritt.quellen.formel;
    if (rechnung && formel?.roh) {
      const faktor = formel.alter * formel.potenzial * (formel.ansehen ?? 1);
      rechnung.training += formel.roh.training;
      rechnung.grund += formel.roh.grund;
      const heuteNach = forecast ? summe(leistungHeute) : leistungNach;
      rechnung.leistung += forecast ? (formelStart && formelStart.gesamt > 1e-6 ? heuteNach / formelStart.gesamt : 0) : leistungRoh;
      rechnung.nachFaktoren += (formel.roh.training + formel.roh.grund) * faktor + heuteNach;
      rechnung.angekommen += summe(tag.t) + summe(tag.p);
      rechnung.abbau += summe(tag.a);
    }
    const stats = { ...(player.attributeSheetStats as NonNullable<Player["attributeSheetStats"]>) };
    for (const attribute of PROGRESSION_ATTRIBUTE_ORDER) {
      const delta = (tag.t[attribute] ?? 0) + (tag.p[attribute] ?? 0) - (tag.a[attribute] ?? 0);
      if (delta !== 0) stats[attribute] = Math.max(1, r3((stats[attribute] as number) + delta));
    }
    player = { ...player, attributeSheetStats: stats };
  }
  const netto: AttributWerte = {};
  addiere(netto, training);
  addiere(netto, leistung);
  addiere(netto, abbau, -1);
  return {
    modus,
    spieltageImFenster: fenster.length,
    spieltageTrainiert: trainiert,
    spieltageVerletzt: verletzt,
    training,
    leistung,
    abbau,
    netto,
    trainingSumme: summe(training),
    leistungSumme: summe(leistung),
    abbauSumme: summe(abbau),
    nettoSumme: r3(summe(training) + summe(leistung) - summe(abbau)),
    grund,
    grundSumme: summe(grund),
    einsaetze: forecast ? einsaetze : null,
    quellen,
    referenzQuellen,
    rechnung,
    guete,
    spielerNachher: player,
    ersterTrainingsSpieltag,
  };
}
