/**
 * ENTWICKLUNGSSEITE IM SPIELERPROFIL (Chris, 22.12.; Entwurf `docs/design/profilseiten-22-12.md` §5): alle Zahlen des Reiters an einer Stelle, React-frei.
 * Reine Anzeige aus denselben Funktionen wie die Buchung (`prognostiziereSaisonEntwicklung`, `baueWachstumsRechnung`); schreibt nichts in den Spielstand.
 * Fremde Spieler bekommen keine Quellen, keine Bremse, keine Prognose (nur das, was das Profil sonst auch zeigt: Werte/Spannen und Worte).
 */
import type { GameState, Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { ACHSEN, ATTRIBUT_LABEL, type AchseId } from "@/lib/foundation/spielerprofil-modell";
import { staerkeSkalaFuer } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";
import { gueteFaktor, WACHSTUMS_FORMEL } from "@/lib/training/wachstums-formel";
import { gueteAusSpiel } from "@/lib/training/leistung-je-spiel-guete";
import { leistungJeSpielFuer } from "@/lib/resolve/leistung-je-spiel";
import { leistungErwartungFormelJeTag, wachstumsFaktorenFuer } from "@/lib/training/wachstums-formel-tag";
import { entwicklungNeuFuer } from "@/lib/resolve/entwicklung-regel";
import { trainingsVorliebenAktivFuer } from "@/lib/resolve/trainings-vorlieben";
import { vorliebeArt } from "@/lib/training/trainings-vorlieben";
import { disziplinName } from "@/lib/scouting/scout-auftraege-ansicht";
import { ertragsFaktor } from "@/lib/training/entwicklung-neu";
import { getAttributeGrowthMultiplier } from "@/lib/scouting/player-attribute-ceiling-service";
import { resolveSeasonTotalMatchdaysForProgression } from "@/lib/training/organic-season-progression";
import { prognostiziereSaisonEntwicklung, type SaisonEntwicklungsPrognose } from "@/lib/training/saison-entwicklung-prognose";
import { baueTrainingsZielKontext, bestimmeAusfallSpielerFuerSpieltag, bestimmeTrainingsZiel } from "@/lib/training/spieltag-training";
import { baueWachstumsRechnung, gebuchteSpieltageRechnung, type WachstumsRechnung } from "@/lib/training/wachstums-rechnung";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";
import { getTrainingModePresentation } from "@/lib/training/training-mode-presentation";

type Werte = Partial<Record<PlayerGeneratorAttributeName, number>>;

export type AttributZeile = {
  key: PlayerGeneratorAttributeName;
  label: string;
  achse: AchseId;
  start: number | null;
  jetzt: number | null;
  /** Verdeckter Wert nur als Spanne aus dem Scouting (dieselbe wie im Überblick). */
  jetztSpanne: [number, number] | null;
  delta: number | null;
  training: number | null;
  leistung: number | null;
  /** Grundentwicklung (Formel) bzw. Abbau (alte Regel). */
  dritte: number | null;
  abbau: number | null;
  decke: number | null;
  deckeSpanne: [number, number] | null;
  luft: number | null;
  /** Anteil des Trainingszuwachses, der an der Obergrenze ankommt (1 = frei). */
  bremse: number | null;
  ende: number | null;
};

export type VerlaufSaeule = {
  nummer: number;
  /** `null` = an dem Tag nicht trainiert (verletzt). */
  training: number | null;
  leistung: number;
  dritte: number;
  abbau: number;
  /** Attribut-Schnitt nach dem Tag. */
  staerke: number | null;
  prognose: boolean;
  heute: boolean;
};

export type WasWaereZeile = { id: string; name: string; erklaerung: string; gesamt: number; training: number; leistung: number; dritte: number; abbau: number; laeuft: boolean };

export type DisziplinZeile = { id: string; name: string; start: number; jetzt: number; delta: number; rangStart: number | null; rangJetzt: number | null };

export type EntwicklungsModell = {
  eigen: boolean;
  /** Gilt die Wachstumsformel? Dann gibt es Grundentwicklung, Faktoren und die neue Potenzialbremse. */
  formel: boolean;
  attribute: AttributZeile[];
  rechnung: WachstumsRechnung | null;
  /** Alte Regel: nur die Mengen (Attributpunkte, gebucht plus Prognose). */
  alt: { training: number; leistung: number; abbau: number; netto: number } | null;
  trainingGrund: string;
  zielName: string | null;
  vorliebe: -1 | 0 | 1;
  einsaetze: number;
  gebuchteSpieltage: number;
  staerkeStart: number | null;
  staerkeJetzt: number | null;
  staerkeEnde: number | null;
  /** Attribut-Schnitt auf die Skala der Stärke (wie im Profilkopf); ohne Anker der Rohwert. */
  relativ: (roh: number) => number;
  verlauf: VerlaufSaeule[];
  wasWaere: WasWaereZeile[];
  /** Der letzte Spieltag ist gewertet: „Was wäre, wenn“ hätte nur noch gleiche Fälle und wird ausgeblendet. */
  saisonVorbei: boolean;
  disziplinen: DisziplinZeile[];
};

const schnitt = (werte: ReadonlyArray<number | null | undefined>): number | null => {
  const ok = werte.filter((w): w is number => typeof w === "number" && Number.isFinite(w));
  return ok.length === PROGRESSION_ATTRIBUTE_ORDER.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null;
};
const summe = (werte: Werte | undefined) => Object.values(werte ?? {}).reduce<number>((a, b) => a + (b ?? 0), 0);

type Grundlage = { player: Player; ziel: NonNullable<ReturnType<typeof bestimmeTrainingsZiel>>; modus: "leicht" | "mittel" | "hart" };

function grundlage(gameState: GameState, playerId: string): Grundlage | null {
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player) return null;
  const matchdayId = gameState.matchdayState?.matchdayId ?? null;
  const ausfall = matchdayId ? bestimmeAusfallSpielerFuerSpieltag(gameState, matchdayId) : new Set<string>();
  const ziel = bestimmeTrainingsZiel(baueTrainingsZielKontext(gameState, matchdayId, ausfall), player);
  if (!ziel) return null;
  const modus = player.trainingMode === "leicht" || player.trainingMode === "hart" ? player.trainingMode : "mittel";
  return { player, ziel, modus };
}

/** Gebuchte Spieltage dieser Saison je Quelle, in Attributpunkten nach allen Faktoren. */
type Gebucht = { training: number; leistung: number; grund: number; abbau: number };

/** Der Rest der Saison ab heute mit anderem Modus oder anderer Einsatzannahme; ohne beides genau die Prognose der Seite. */
function gedankenspiel(gameState: GameState, g: Grundlage, modus: Grundlage["modus"], annahme?: { quote?: number; guete?: number }): SaisonEntwicklungsPrognose | null {
  const leistungAnnahme = annahme ? (leistungErwartungFormelJeTag(gameState, g.player, annahme) ?? undefined) : undefined;
  return prognostiziereSaisonEntwicklung({ gameState, player: { ...g.player, trainingMode: modus }, ziel: g.ziel.ziel, quelle: g.ziel.quelle, modus, leistungAnnahme });
}

/** Wenig Einsatz im Gedankenspiel: so viele Einsätze auf die ganze Saison gerechnet. */
export const WENIG_EINSAETZE = 3;

function baueWasWaere(gameState: GameState, g: Grundlage, formel: boolean, start: number | null, gebucht: Gebucht): WasWaereZeile[] {
  if (start == null) return [];
  const tage = Math.max(1, resolveSeasonTotalMatchdaysForProgression(gameState));
  const viel = WACHSTUMS_FORMEL.einsaetzeVoll / tage;
  const wenig = WENIG_EINSAETZE / tage;
  const vielText = `ab heute viel Einsatz (wie ${WACHSTUMS_FORMEL.einsaetzeVoll} in der Saison)`;
  const wenigText = `ab heute wenig Einsatz (wie ${WENIG_EINSAETZE} in der Saison)`;
  const jeSpiel = leistungJeSpielFuer(gameState) === "neu";
  const faelle: Array<{ id: string; name: string; erklaerung: string; modus: Grundlage["modus"]; annahme?: { quote?: number; guete?: number } }> = formel
    ? [
        { id: "jetzt", name: "So wie jetzt", erklaerung: `${getTrainingModePresentation(g.modus).label}es Training, Einsätze wie bisher erwartet. Dieselbe Rechnung wie oben.`, modus: g.modus },
        { id: "vh", name: "Viel · hart", erklaerung: `Hartes Training, ${vielText}`, modus: "hart", annahme: { quote: viel } },
        { id: "vm", name: "Viel · mittel", erklaerung: `Mittleres Training, ${vielText}`, modus: "mittel", annahme: { quote: viel } },
        { id: "vl", name: "Viel · leicht", erklaerung: `Leichtes Training, ${vielText}`, modus: "leicht", annahme: { quote: viel } },
        { id: "wh", name: "Wenig · hart", erklaerung: `Hartes Training, ${wenigText}`, modus: "hart", annahme: { quote: wenig } },
        { id: "wl", name: "Wenig · leicht", erklaerung: `Leichtes Training, ${wenigText}`, modus: "leicht", annahme: { quote: wenig } },
        { id: "st", name: "Starke Leistung", erklaerung: `Mittleres Training, ${vielText}, ${jeSpiel ? "lauter starke Spiele" : "bester Rang seiner Klasse"}`, modus: "mittel", annahme: { quote: viel, guete: jeSpiel ? gueteAusSpiel(10, 100) : gueteFaktor(1, 50) } },
        { id: "sw", name: "Schwache Leistung", erklaerung: `Mittleres Training, ${vielText}, ${jeSpiel ? "lauter schwache Spiele" : "letzter Rang seiner Klasse"}`, modus: "mittel", annahme: { quote: viel, guete: jeSpiel ? gueteAusSpiel(90, 100) : gueteFaktor(50, 50) } },
      ]
    : (["hart", "mittel", "leicht"] as const).map((modus) => ({ id: modus, name: getTrainingModePresentation(modus).label, erklaerung: "Ab heute, Einsätze wie erwartet", modus }));
  const laufend = formel ? "jetzt" : g.modus;
  const zeilen: WasWaereZeile[] = [];
  for (const fall of faelle) {
    const p = gedankenspiel(gameState, g, fall.modus, fall.annahme);
    if (!p) continue;
    const nachher = (p.spielerNachher.attributeSheetStats ?? {}) as unknown as Werte;
    const ende = schnitt(PROGRESSION_ATTRIBUTE_ORDER.map((a) => nachher[a]));
    if (ende == null) continue;
    const roh = p.rechnung;
    const anteilGrund = formel && roh && roh.training + roh.grund > 1e-6 ? roh.grund / (roh.training + roh.grund) : 0;
    zeilen.push({
      id: fall.id,
      name: fall.name,
      erklaerung: fall.erklaerung,
      gesamt: ende - start,
      training: (gebucht.training + p.trainingSumme * (1 - anteilGrund)) / 12,
      leistung: (gebucht.leistung + p.leistungSumme) / 12,
      dritte: (gebucht.grund + p.trainingSumme * anteilGrund) / 12,
      abbau: (gebucht.abbau + p.abbauSumme) / 12,
      laeuft: fall.id === laufend,
    });
  }
  return zeilen;
}

function baueDisziplinen(gameState: GameState, player: Player): DisziplinZeile[] {
  const start = player.seasonTrainingAccumulator?.seasonId === gameState.season.id ? player.seasonTrainingAccumulator.startDisziplinwerte : null;
  const teamId = gameState.rosters.find((r) => r.playerId === player.id)?.teamId;
  if (!teamId) return [];
  const kaderIds = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const kader = gameState.players.filter((p) => kaderIds.has(p.id));
  const platz = (id: string, wert: (p: Player) => number | undefined): number | null => {
    const eigen = wert(player);
    if (eigen == null) return null;
    return 1 + kader.filter((p) => p.id !== player.id && (wert(p) ?? -1) > eigen).length;
  };
  const startVon = (p: Player, id: string) => (p.seasonTrainingAccumulator?.seasonId === gameState.season.id ? p.seasonTrainingAccumulator.startDisziplinwerte?.[id] : undefined) ?? p.disciplineRatings?.[id];
  const zeilen: DisziplinZeile[] = [];
  for (const id of officialDisciplineWeightOrder) {
    const jetzt = player.disciplineRatings?.[id];
    if (typeof jetzt !== "number") continue;
    const vorher = start?.[id] ?? jetzt;
    zeilen.push({ id, name: disziplinName(gameState, id), start: vorher, jetzt, delta: jetzt - vorher, rangStart: platz(id, (p) => startVon(p, id)), rangJetzt: platz(id, (p) => p.disciplineRatings?.[id]) });
  }
  return zeilen.sort((a, b) => b.delta - a.delta || b.jetzt - a.jetzt).slice(0, 7);
}

export function baueEntwicklungsModell(input: {
  gameState: GameState;
  data: PlayerDetailDrawerData;
  /** Nur eigene Spieler bekommen Quellen, Bremse und Prognose. */
  eigen: boolean;
}): EntwicklungsModell {
  const { gameState, data, eigen } = input;
  const spieler = gameState.players.find((p) => p.id === data.playerId) ?? null;
  const formel = spieler != null && wachstumsFaktorenFuer(gameState, spieler) != null;
  const g = eigen ? grundlage(gameState, data.playerId) : null;
  const prognose = g ? prognostiziereSaisonEntwicklung({ gameState, player: g.player, ziel: g.ziel.ziel, quelle: g.ziel.quelle, modus: g.modus }) : null;
  const akku = spieler?.seasonTrainingAccumulator?.seasonId === gameState.season.id ? spieler.seasonTrainingAccumulator : null;
  const buchungen = (akku?.verlauf ?? []).filter((e) => e.s === "t" && !e.o);
  const formelTage = formel && spieler && eigen ? gebuchteSpieltageRechnung(gameState, spieler) : [];
  const endStats = (prognose?.spielerNachher.attributeSheetStats ?? {}) as unknown as Werte;
  const entNeu = entwicklungNeuFuer(gameState);
  const stats = new Map(data.attributeStats.map((z) => [z.key as string, z] as const));
  const decken = new Map(data.attributeCeilingPreview.map((z) => [z.attribute as string, z] as const));

  const jeQuelle = (a: PlayerGeneratorAttributeName) => {
    if (formel) {
      let t = 0, l = 0, gr = 0, ab = 0;
      for (const tag of formelTage) {
        t += tag.jeAttribut.training[a] ?? 0;
        l += tag.jeAttribut.leistung[a] ?? 0;
        gr += tag.jeAttribut.grund[a] ?? 0;
        ab += tag.jeAttribut.abbau[a] ?? 0;
      }
      return { training: t, leistung: l, dritte: gr, abbau: ab };
    }
    let t = 0, l = 0, ab = 0;
    for (const e of buchungen) {
      t += (e.z as Werte | undefined)?.[a] ?? 0;
      l += (e.p as Werte | undefined)?.[a] ?? 0;
      ab += (e.a as Werte | undefined)?.[a] ?? 0;
    }
    return { training: t, leistung: l, dritte: ab, abbau: ab };
  };

  const attribute: AttributZeile[] = ACHSEN.flatMap((achse) =>
    achse.attribute.map((key) => {
      const k = key as PlayerGeneratorAttributeName;
      const stat = stats.get(k);
      const grenze = decken.get(k);
      const jetzt = typeof stat?.value === "number" && Number.isFinite(stat.value) ? stat.value : null;
      const start = eigen ? (data.saisonStartAttribute?.[k] ?? (buchungen.length === 0 ? jetzt : null)) : null;
      const delta = jetzt != null && start != null ? jetzt - start : null;
      const quelle = eigen && buchungen.length > 0 ? jeQuelle(k) : null;
      const bereich = jetzt == null ? stat?.rangeLabel?.match(/^\s*(\d+)\s*[–-]\s*(\d+)/) : null;
      const jetztSpanne: [number, number] | null = bereich ? [Number(bereich[1]), Number(bereich[2])] : null;
      const spanne: [number, number] | null = grenze && !grenze.ceilingRevealed && grenze.ceilingMin != null && grenze.ceilingMax != null ? [grenze.ceilingMin, grenze.ceilingMax] : null;
      const decke = grenze && !spanne && typeof grenze.ceiling === "number" ? grenze.ceiling : null;
      const luft = eigen && decke != null && jetzt != null ? Math.max(0, decke - jetzt) : null;
      const bremse = luft == null ? null : entNeu ? ertragsFaktor(luft) : getAttributeGrowthMultiplier(luft <= 0 ? "capped" : luft <= 3 ? "closing" : "open");
      const ende = eigen && typeof endStats[k] === "number" ? endStats[k]! : null;
      return {
        key: k,
        label: ATTRIBUT_LABEL[key],
        achse: achse.id,
        start,
        jetzt,
        jetztSpanne,
        delta,
        training: quelle?.training ?? null,
        leistung: quelle?.leistung ?? null,
        dritte: quelle?.dritte ?? null,
        abbau: quelle?.abbau ?? null,
        decke,
        deckeSpanne: spanne,
        luft,
        bremse,
        ende,
      };
    }),
  );

  const staerkeStart = schnitt(attribute.map((a) => a.start));
  const staerkeJetzt = schnitt(attribute.map((a) => a.jetzt));
  const staerkeEnde = schnitt(attribute.map((a) => a.ende));

  const rechnung =
    formel && g && prognose
      ? baueWachstumsRechnung({
          gameState,
          player: g.player,
          prognose: prognose.rechnung,
          zuwachsSaison: staerkeEnde != null && staerkeStart != null ? (staerkeEnde - staerkeStart) * 12 : null,
        })
      : null;
  const gebuchtAlt = buchungen.reduce((acc, e) => ({ t: acc.t + summe(e.z as Werte), l: acc.l + summe(e.p as Werte), a: acc.a + summe(e.a as Werte) }), { t: 0, l: 0, a: 0 });
  const alt =
    !formel && prognose
      ? {
          training: gebuchtAlt.t + prognose.trainingSumme,
          leistung: gebuchtAlt.l + prognose.leistungSumme,
          abbau: gebuchtAlt.a + prognose.abbauSumme,
          netto: gebuchtAlt.t + gebuchtAlt.l - gebuchtAlt.a + prognose.nettoSumme,
        }
      : null;

  // Verlauf: gebuchte Spieltage einzeln, der Rest der Saison als Schnitt der Prognose (nur eigene Spieler).
  const verlauf: VerlaufSaeule[] = [];
  if (eigen && akku) {
    const ids = gameState.season.matchdayIds ?? [];
    const aktuell = gameState.matchdayState?.matchdayId ?? null;
    const heuteIndex = aktuell ? ids.indexOf(aktuell) : 0;
    let stand = staerkeStart;
    const offen = Math.max(0, ids.length - Math.max(0, heuteIndex));
    const jeTag = prognose && prognose.spieltageTrainiert > 0 ? prognose.spieltageTrainiert : 0;
    const anteilGrund = prognose?.rechnung && prognose.rechnung.training + prognose.rechnung.grund > 1e-6 ? prognose.rechnung.grund / (prognose.rechnung.training + prognose.rechnung.grund) : 0;
    ids.forEach((id, i) => {
      const eintrag = buchungen.find((e) => e.m === id);
      const zukunft = i >= Math.max(0, heuteIndex) && !eintrag;
      if (eintrag) {
        const tag = formelTage.find((t) => t.spieltagId === id);
        const t = tag ? summe(tag.jeAttribut.training) : summe(eintrag.z as Werte);
        const gr = tag ? summe(tag.jeAttribut.grund) : 0;
        const l = summe(eintrag.p as Werte);
        const a = summe(eintrag.a as Werte);
        if (stand != null) stand += (t + gr + l - a) / 12;
        verlauf.push({ nummer: i + 1, training: t / 12, leistung: l / 12, dritte: gr / 12, abbau: a / 12, staerke: stand, prognose: false, heute: false });
      } else if (zukunft && prognose && jeTag > 0 && offen > 0) {
        const t = (prognose.trainingSumme * (1 - anteilGrund)) / jeTag;
        const gr = (prognose.trainingSumme * anteilGrund) / jeTag;
        const l = prognose.leistungSumme / jeTag;
        const a = prognose.abbauSumme / jeTag;
        if (stand != null && i - Math.max(0, heuteIndex) < jeTag) stand += (t + gr + l - a) / 12;
        verlauf.push({ nummer: i + 1, training: t / 12, leistung: l / 12, dritte: gr / 12, abbau: a / 12, staerke: stand, prognose: true, heute: i === heuteIndex });
      } else {
        verlauf.push({ nummer: i + 1, training: null, leistung: 0, dritte: 0, abbau: 0, staerke: stand, prognose: zukunft, heute: i === heuteIndex });
      }
    });
  }

  const gebucht: Gebucht = formel
    ? formelTage.reduce<Gebucht>(
        (acc, tag) => ({ training: acc.training + summe(tag.jeAttribut.training), leistung: acc.leistung + summe(tag.jeAttribut.leistung), grund: acc.grund + summe(tag.jeAttribut.grund), abbau: acc.abbau + summe(tag.jeAttribut.abbau) }),
        { training: 0, leistung: 0, grund: 0, abbau: 0 },
      )
    : { training: gebuchtAlt.t, leistung: gebuchtAlt.l, grund: 0, abbau: gebuchtAlt.a };
  const skala = staerkeSkalaFuer(gameState);

  const vorliebe = g && trainingsVorliebenAktivFuer(gameState) ? vorliebeArt(g.player, g.ziel.ziel.disziplinId, gameState.season.id) : 0;

  return {
    eigen,
    formel,
    attribute,
    rechnung,
    alt,
    trainingGrund: g
      ? `Ziel ${disziplinName(gameState, g.ziel.ziel.disziplinId)} · ${getTrainingModePresentation(g.modus).label}${vorliebe === 1 ? " · Liebling" : vorliebe === -1 ? " · ungeliebt" : ""}`
      : "kein Ziel gesetzt",
    zielName: g ? disziplinName(gameState, g.ziel.ziel.disziplinId) : null,
    vorliebe,
    einsaetze: buchungen.filter((e) => e.y && Object.keys(e.y).length > 0).length,
    gebuchteSpieltage: buchungen.length,
    staerkeStart,
    staerkeJetzt,
    staerkeEnde,
    relativ: skala?.relativ ?? ((roh: number) => roh),
    verlauf,
    saisonVorbei: gameState.matchdayState?.status === "resolved" && gameState.matchdayState.matchdayId === gameState.season.matchdayIds?.at(-1),
    wasWaere: g ? baueWasWaere(gameState, g, formel, staerkeStart, gebucht) : [],
    disziplinen: eigen && spieler ? baueDisziplinen(gameState, spieler) : [],
  };
}
