/**
 * DIE RECHNUNG HINTER DEM ZUWACHS (Chris, 22.12.: "mit dem Hover darueber muss zumindest mal erkennbar sein, warum ... der Spieler so viel bekommt").
 *
 *   (Training + Leistung + Grundentwicklung) x Alter x Lerntempo x Potenzial - Grenzen - Abbau = Zuwachs
 *
 * Reine Anzeige zur Wachstumsformel (`wachstums-formel.ts`), in Attributpunkten (12 = 1 Staerke). Die Mengen kommen aus derselben Rechnung wie die Buchung:
 *  - Prognose: je Spieltag aus `berechneSpieltagsZuwachs` / `fuehreTagZusammen` (`saison-entwicklung-prognose.ts`).
 *  - Gebuchte Spieltage: aus dem Trainingsverlauf, die Faktoren je Tag mit `wachstumsFaktorenFuer` zum Stand vor diesem Tag.
 * "Grenzen" ist, was Tempo- und Obergrenze von der Menge nach den Faktoren wegnehmen (nur in der Prognose getrennt bekannt; gebuchte Tage enthalten sie schon).
 * Schreibt nichts, aendert keine Buchung.
 */
import type { GameState, Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { alterVonSpieler, lebenslaufFuerSpieler } from "@/lib/alter/lebenslauf";
import { staerkeSkalaFuer } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { attributSkalaFaktorFuer, gesamtwertAufNeueSkala } from "@/lib/resolve/attribut-skala";
import { potenzialUnsicherFuer } from "@/lib/resolve/potenzial-unsicher";
import { resolvePlayerPotentialRecordForProgression } from "@/lib/scouting/player-potential-ceiling-service";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";
import { resolveSeasonTotalMatchdaysForProgression } from "@/lib/training/organic-season-progression";
import { WACHSTUMS_FORMEL } from "@/lib/training/wachstums-formel";
import { alterAnzeigeFuerSpieler } from "@/lib/alter/alter-anzeige";
import { LERN_SPITZE } from "@/lib/alter/alter-wissen";
import { mvsKlassenRaenge, wachstumsFaktorenFuer } from "@/lib/training/wachstums-formel-tag";
import { leistungJeSpielFuer } from "@/lib/resolve/leistung-je-spiel";
import { SPIEL_GUETE } from "@/lib/training/leistung-je-spiel-guete";

type Werte = Partial<Record<PlayerGeneratorAttributeName, number>>;

/** Summen ueber ein Fenster von Spieltagen, alle in Attributpunkten. */
export type RechnungsSumme = {
  /** Mengen VOR Alter, Lerntempo und Potenzial. */
  training: number;
  leistung: number;
  grund: number;
  /** Dieselben Mengen NACH den Faktoren (Summe je Tag: Menge x Faktoren des Tages). */
  nachFaktoren: number;
  /** Was davon wirklich ankommt (nach Tempo- und Obergrenzen). */
  angekommen: number;
  /** Altersabbau und uebriger Abbau (>= 0). */
  abbau: number;
};

export const leereRechnungsSumme = (): RechnungsSumme => ({ training: 0, leistung: 0, grund: 0, nachFaktoren: 0, angekommen: 0, abbau: 0 });

export function addiereRechnung(a: RechnungsSumme, b: RechnungsSumme): RechnungsSumme {
  return {
    training: a.training + b.training,
    leistung: a.leistung + b.leistung,
    grund: a.grund + b.grund,
    nachFaktoren: a.nachFaktoren + b.nachFaktoren,
    angekommen: a.angekommen + b.angekommen,
    abbau: a.abbau + b.abbau,
  };
}

const summe = (werte: Werte | undefined) => Object.values(werte ?? {}).reduce<number>((a, b) => a + (b ?? 0), 0);

/** Grundentwicklung eines Spieltags vor den Faktoren (dieselbe Menge wie `sockelTag`). */
function grundJeTag(gameState: GameState): number {
  return (attributSkalaFaktorFuer(gameState) * WACHSTUMS_FORMEL.sockel) / Math.max(1, resolveSeasonTotalMatchdaysForProgression(gameState));
}

export type GebuchterSpieltagRechnung = {
  spieltagId: string;
  training: number;
  leistung: number;
  grund: number;
  faktor: number;
  /** Zuwachs je Attribut aus Training, Grundentwicklung (anteilig) und Leistung, nach den Faktoren. */
  jeAttribut: { training: Werte; grund: Werte; leistung: Werte; abbau: Werte };
};

/** Unsicheres Potenzial: kleinste Potenzialbremse, durch die ein gebuchter Tag fuer die Anzeige geteilt wird. */
export const RECHNUNG_BREMSE_MIN = 0.25;

/**
 * Die schon gebuchten Spieltage der laufenden Saison, Tag fuer Tag zerlegt. Der Faktor eines Tages haengt am Stand VOR dem Tag (Potenzialbremse), den wir aus
 * dem Saisonstart und dem Verlauf zurueckrechnen. Offene (halb gewertete) Tage zaehlen nicht.
 */
export function gebuchteSpieltageRechnung(gameState: GameState, player: Player): GebuchterSpieltagRechnung[] {
  const akku = player.seasonTrainingAccumulator;
  if (!akku || akku.seasonId !== gameState.season.id || !akku.startAttribute) return [];
  const stand: Werte = { ...(akku.startAttribute as Werte) };
  const grundTag = grundJeTag(gameState);
  const tage: GebuchterSpieltagRechnung[] = [];
  for (const eintrag of akku.verlauf ?? []) {
    if (eintrag.o) continue;
    if (eintrag.s === "t") {
      const faktoren = wachstumsFaktorenFuer(gameState, player, stand, eintrag.m);
      // UNSICHERES POTENZIAL: gebucht ist mit dem verborgenen Wert, hier steht nur die Schaetzung. Bremst die (fast) ganz, waehrend doch
      // etwas ankam, verriete das Zurueckteilen den wahren Wert (Faktor ueber der Schaetzung, riesige Mengen) -> Untergrenze.
      const faktor = faktoren && potenzialUnsicherFuer(gameState) === "neu"
        ? faktoren.alter * faktoren.ansehen * Math.max(faktoren.potenzial, RECHNUNG_BREMSE_MIN)
        : faktoren?.gesamt;
      if (faktor != null) {
        const z = (eintrag.z ?? {}) as Werte;
        const p = (eintrag.p ?? {}) as Werte;
        const zSumme = summe(z);
        const roh = faktor > 1e-6 ? zSumme / faktor : 0;
        const grund = Math.min(grundTag, roh);
        const anteilGrund = roh > 0 ? grund / roh : 0;
        const jeGrund: Werte = {};
        const jeTraining: Werte = {};
        for (const a of PROGRESSION_ATTRIBUTE_ORDER) {
          if (!z[a]) continue;
          jeGrund[a] = z[a]! * anteilGrund;
          jeTraining[a] = z[a]! * (1 - anteilGrund);
        }
        tage.push({
          spieltagId: eintrag.m,
          training: roh - grund,
          grund,
          leistung: faktor > 1e-6 ? summe(p) / faktor : 0,
          faktor,
          jeAttribut: { training: jeTraining, grund: jeGrund, leistung: p, abbau: (eintrag.a ?? {}) as Werte },
        });
      }
    }
    for (const a of PROGRESSION_ATTRIBUTE_ORDER) {
      const delta = ((eintrag.z as Werte | undefined)?.[a] ?? 0) + ((eintrag.p as Werte | undefined)?.[a] ?? 0) - ((eintrag.a as Werte | undefined)?.[a] ?? 0);
      if (delta && typeof stand[a] === "number") stand[a] = stand[a]! + delta;
    }
  }
  return tage;
}

export function summeGebuchterTage(tage: readonly GebuchterSpieltagRechnung[]): RechnungsSumme {
  return tage.reduce<RechnungsSumme>((acc, tag) => {
    const nach = summe(tag.jeAttribut.training) + summe(tag.jeAttribut.grund) + summe(tag.jeAttribut.leistung);
    return addiereRechnung(acc, { training: tag.training, leistung: tag.leistung, grund: tag.grund, nachFaktoren: nach, angekommen: nach, abbau: summe(tag.jeAttribut.abbau) });
  }, leereRechnungsSumme());
}

export type LerntempoTyp = keyof typeof WACHSTUMS_FORMEL.lerntempo;

export type WachstumsRechnung = {
  training: number;
  leistung: number;
  grund: number;
  /** Alterskurve ohne Lerntempo. */
  alter: number;
  lerntempo: number;
  /** Potenzialbremse, ueber die Saison nach Menge gemittelt. */
  potenzial: number;
  /** Potenzialbremse am heutigen Stand. */
  potenzialHeute: number;
  /** Liga-Ansehen als Faktor (1 = ohne). */
  ansehen?: number;
  /** Was Tempo- und Obergrenzen wegnehmen (<= 0, selten > 0 durch Rundung). */
  grenze: number;
  abbau: number;
  /** Zuwachs der Saison in Attributpunkten (gebucht plus Prognose). */
  zuwachs: number;
  gebucht: number;
  /** Alles, was nicht aus Training, Leistung, Grundentwicklung und Abbau kommt (z. B. Ereignisse); 0, wenn nichts. */
  sonstiges: number;
  alterJahre: number;
  /** Verlaufswort, erst wenn man es weiss ("vermutlich Spätzünder", "Frühblüher"); sonst `null`. */
  verlaufWort: string | null;
  lerntempoTyp: LerntempoTyp;
  /** Staerke (Schnitt der Zwoelf) und Potenzial auf derselben Skala wie die Bremse; `null`, wenn kein Potenzial bekannt ist. */
  staerke: number;
  potenzialWert: number | null;
  /** Staerke wie in der Anzeige (Skala der Welt) vom Saisonstart bis zum Saisonende; ohne Anker der Attribut-Schnitt. */
  staerkeSaison: { von: number; bis: number };
  /** Gebuchte Einsaetze dieser Saison. */
  einsaetze: number;
  gebuchteSpieltage: number;
  /** Rang nach Market Value Score in der Marktwert-Klasse; `null` ohne Rang. */
  rang: { rang: number; von: number } | null;
  /** Stempel `leistungJeSpiel`: Schnitt der gebuchten Einsatzwerte (100 = Mitte des Felds, `null` ohne Einsatz); `undefined` ohne Regel. */
  einsatzWert?: number | null;
};

function einsatzWertSchnitt(verlauf: ReadonlyArray<{ y?: Record<string, number> }> | undefined): number | null {
  const werte = (verlauf ?? []).flatMap((e) => Object.values(e.y ?? {}));
  return werte.length ? Math.round((100 * werte.reduce((a, y) => a + 1 + y, 0)) / werte.length / SPIEL_GUETE.skala) : null;
}

/**
 * Die Rechnung einer Saison (gebucht plus Prognose). `prognose` sind die Summen der Prognose bis Saisonende, `zuwachsSaison` die Zahl, die die Seite als
 * „Netto Saison" zeigt; der Unterschied (selten) steht als "sonstiges" da. `null`, wenn die Wachstumsformel nicht gilt.
 */
export function baueWachstumsRechnung(input: { gameState: GameState; player: Player; prognose: RechnungsSumme | null; zuwachsSaison?: number | null }): WachstumsRechnung | null {
  const { gameState, player, prognose } = input;
  if (!prognose) return null;
  const faktoren = wachstumsFaktorenFuer(gameState, player);
  const alterJahre = alterVonSpieler(gameState, player.id);
  if (!faktoren || alterJahre == null) return null;
  const verlaufBekannt = alterAnzeigeFuerSpieler(gameState, player.id, true, null).worte.verlauf?.wort ?? null;
  const lauf = lebenslaufFuerSpieler(gameState, player.id);
  const tage = gebuchteSpieltageRechnung(gameState, player);
  const gebuchtSumme = summeGebuchterTage(tage);
  const s = addiereRechnung(gebuchtSumme, prognose);
  const mengen = s.training + s.leistung + s.grund;
  // `faktoren.alter` enthaelt das Lerntempo schon.
  const potenzial = mengen > 1e-6 && faktoren.alter > 1e-6 ? s.nachFaktoren / (faktoren.alter * faktoren.ansehen * mengen) : faktoren.potenzial;
  const netto = s.angekommen - s.abbau;
  const zuwachs = input.zuwachsSaison ?? netto;
  const rest = zuwachs - netto;
  const record = resolvePlayerPotentialRecordForProgression({ gameState, player });
  const stats = (player.attributeSheetStats ?? {}) as unknown as Werte;
  const akku = player.seasonTrainingAccumulator?.seasonId === gameState.season.id ? player.seasonTrainingAccumulator : null;
  const startSchnitt = gesamtwertAusAttributen((akku?.startAttribute as Werte | undefined) ?? stats);
  const skala = staerkeSkalaFuer(gameState)?.relativ ?? ((roh: number) => roh);
  return {
    training: s.training,
    leistung: s.leistung,
    grund: s.grund,
    alter: faktoren.alterKurve,
    lerntempo: faktoren.lerntempo,
    potenzial,
    potenzialHeute: faktoren.potenzial,
    ansehen: faktoren.ansehen,
    grenze: s.angekommen - s.nachFaktoren,
    abbau: s.abbau,
    zuwachs,
    gebucht: gebuchtSumme.angekommen - gebuchtSumme.abbau,
    sonstiges: Math.abs(rest) >= 0.05 ? rest : 0,
    alterJahre,
    verlaufWort: verlaufBekannt === "Klassischer Verlauf" || verlaufBekannt === "Entwicklung noch unklar" ? null : verlaufBekannt,
    lerntempoTyp: (lauf?.entwicklung && lauf.entwicklung in WACHSTUMS_FORMEL.lerntempo ? lauf.entwicklung : "normal") as LerntempoTyp,
    staerke: gesamtwertAusAttributen(stats),
    potenzialWert: typeof record?.hiddenPotentialScore === "number" ? gesamtwertAufNeueSkala(gameState, record.hiddenPotentialScore) : null,
    staerkeSaison: { von: skala(startSchnitt), bis: skala(startSchnitt + zuwachs / 12) },
    einsaetze: (akku?.verlauf ?? []).filter(
      (e) => e.s === "t" && !e.o && e.y && Object.keys(e.y).length > 0,
    ).length,
    gebuchteSpieltage: tage.length,
    rang: mvsKlassenRaenge(gameState).get(player.id) ?? null,
    ...(leistungJeSpielFuer(gameState) === "neu" ? { einsatzWert: einsatzWertSchnitt(akku?.verlauf) } : {}),
  };
}

export const LERNTEMPO_WORT: Record<LerntempoTyp, string> = {
  wunder: "Wunderkind",
  blitz: "Blitz",
  schnell: "lernt schnell",
  normal: "normales Tempo",
  langsam: "lernt langsam",
  stockend: "stockend",
};

/** Ein kurzer Grund zum heutigen Altersfaktor, z. B. „19 Jahre, bestes Lernalter". `verlaufWort` nur, wenn es schon bekannt ist (`alter-wissen.ts`). */
export function alterGrund(alterJahre: number, faktor: number, verlaufWort?: string | null): string {
  const anteil = faktor / LERN_SPITZE;
  const wort = anteil >= 0.9 ? "bestes Lernalter" : anteil >= 0.6 ? "gutes Lernalter" : anteil >= 0.2 ? "lernt langsamer" : "lernt kaum noch";
  return `${alterJahre} Jahre, ${wort}${verlaufWort ? ` · ${verlaufWort}` : ""}`;
}

/** Ein kurzer Grund zur Potenzialbremse. */
export function potenzialGrund(staerke: number, potenzialWert: number | null, faktor?: number): string {
  if (potenzialWert == null) return "Potenzial unbekannt";
  const luft = potenzialWert - staerke;
  const text = (Math.round(Math.max(0, luft) * 10) / 10).toLocaleString("de-DE", { maximumFractionDigits: 1 });
  if (luft <= 0.05) return "am Potenzial";
  const frei = faktor != null ? faktor >= 0.995 : luft >= WACHSTUMS_FORMEL.potenzialSpanne;
  return `Luft ${text} (Schnitt) · ${frei ? "keine Bremse" : "bremst schon"}`;
}
