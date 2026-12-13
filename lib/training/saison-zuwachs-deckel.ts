/**
 * SAISON-DECKEL DER ENTWICKLUNG (13.12., Regel `saisonZuwachsDeckel`, `lib/resolve/saison-zuwachs-deckel.ts`).
 *
 * Chris, 13.12.: „kein spieler verbesssert sich >30 in einer season!“ Gemeint ist die Zahl, die die Trainingsseite als „Netto Saison“
 * zeigt: Training + Leistung - Abbau seit Saisonbeginn, Summe der zwoelf Attribute. Der Deckel gilt fuer diese Summe UND fuer jedes
 * einzelne Attribut (ein Attribut mit +35 bei Summe +30 waere dieselbe Ueberschreitung, nur hinter dem Abbau der anderen versteckt).
 *
 * EINE Rechnung fuer Buchung, Prognose, Heatmap und Transparenz: `saisonRestFuer` liefert den Rest, der der Saison noch bleibt
 * (Deckel minus bisheriges Netto, Start = `seasonTrainingAccumulator.startAttribute`, in Projektionen der Stand zu Beginn der Projektion).
 * `berechneSpieltagsZuwachs` kappt damit das Training des Tages, `fuehreTagZusammen` den Tag aus Training, Leistung und Abbau.
 * Nur wo der Deckel greift, aendert sich ueberhaupt etwas; wer unter 30 bleibt, rechnet bit-gleich wie zuvor (Messung: docs/design/entwicklung-balance-22-11.md, Abschnitt 11).
 */
import type { GameState, Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { entwicklungNeuFuer } from "@/lib/resolve/entwicklung-regel";
import { saisonZuwachsDeckelFuer } from "@/lib/resolve/saison-zuwachs-deckel";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";

/** Hoechstes Netto einer Saison, je Attribut und als Summe der zwoelf Attribute (Chris, 13.12.). */
export const SAISON_ZUWACHS_MAX = 30;

type Werte = Partial<Record<PlayerGeneratorAttributeName, number>>;

export type SaisonRest = {
  /** Was die Summe der zwoelf Attribute in dieser Saison noch zulegen darf (kann 0 sein, nie negativ). */
  summe: number;
  /** Je Attribut dasselbe. */
  jeAttribut: Werte;
};

function r3(wert: number): number {
  return Math.round(wert * 1000) / 1000;
}

/** Die zwoelf Attribute des Spielers als Zahlen, `null` ohne vollen Bogen. */
export function attributeFuerDeckel(player: Pick<Player, "attributeSheetStats">): Werte | null {
  const stats = player.attributeSheetStats;
  if (!stats) return null;
  const werte: Werte = {};
  for (const a of PROGRESSION_ATTRIBUTE_ORDER) {
    const w = stats[a];
    if (typeof w !== "number" || !Number.isFinite(w)) return null;
    werte[a] = w;
  }
  return werte;
}

/**
 * Rest des Saison-Deckels, `null` wenn der Deckel nicht gilt (Stempel "alt" oder Entwicklung nicht "neu*") oder der Bogen fehlt.
 * `saisonStart` ueberschreibt den Start (Projektionen: Stand vor dem ersten projizierten Spieltag), sonst gilt der gebuchte
 * `startAttribute` der Saison, ohne ihn (noch kein Spieltag gebucht) der aktuelle Stand.
 */
export function saisonRestFuer(input: {
  gameState: GameState;
  player: Pick<Player, "attributeSheetStats" | "seasonTrainingAccumulator">;
  spieltagId?: string | null;
  saisonStart?: Werte | null;
}): SaisonRest | null {
  const { gameState, player } = input;
  if (!entwicklungNeuFuer(gameState)) return null;
  if (saisonZuwachsDeckelFuer(gameState, input.spieltagId ?? null) !== "neu") return null;
  const jetzt = attributeFuerDeckel(player);
  if (!jetzt) return null;
  const akku = player.seasonTrainingAccumulator;
  const gebuchterStart = akku && akku.seasonId === gameState.season?.id ? akku.startAttribute : undefined;
  const start = input.saisonStart ?? gebuchterStart ?? jetzt;
  const jeAttribut: Werte = {};
  let bisher = 0;
  for (const a of PROGRESSION_ATTRIBUTE_ORDER) {
    const delta = (jetzt[a] as number) - (start[a] ?? (jetzt[a] as number));
    bisher += delta;
    jeAttribut[a] = r3(Math.max(0, SAISON_ZUWACHS_MAX - delta));
  }
  return { summe: r3(Math.max(0, SAISON_ZUWACHS_MAX - bisher)), jeAttribut };
}

/**
 * Kappt einen reinen Trainingszuwachs (>= 0) auf den Rest: erst je Attribut, dann die Summe (alle Attribute gleichmaessig herunter).
 * Gibt die Eingabe unveraendert zurueck, wenn nichts greift.
 */
export function kappeZuwachsAufRest(zuwachs: Werte, rest: SaisonRest | null): Werte {
  if (!rest) return zuwachs;
  const neu: Werte = {};
  let summe = 0;
  let geaendert = false;
  for (const [a, w] of Object.entries(zuwachs) as Array<[PlayerGeneratorAttributeName, number]>) {
    const grenze = rest.jeAttribut[a] ?? Infinity;
    const wert = Math.min(w, grenze);
    if (wert !== w) geaendert = true;
    if (wert > 0) neu[a] = wert;
    summe += wert;
  }
  if (summe > rest.summe) {
    const f = summe > 0 ? rest.summe / summe : 0;
    for (const a of Object.keys(neu) as PlayerGeneratorAttributeName[]) {
      const wert = r3((neu[a] as number) * f);
      if (wert > 0) neu[a] = wert;
      else delete neu[a];
    }
    geaendert = true;
  }
  return geaendert ? neu : zuwachs;
}

/**
 * Was der Spieler in dieser Saison schon gebucht hat: Netto seit dem ersten gebuchten Spieltag, Summe der zwoelf Attribute
 * (0 vor dem ersten gebuchten Spieltag). Die Netto-Spalte der Trainingsseite zeigt „bisher + bis Saisonende“ (Chris, 13.12.).
 */
export function nettoSeitSaisonstart(gameState: Pick<GameState, "season">, player: Pick<Player, "attributeSheetStats" | "seasonTrainingAccumulator">): number {
  const akku = player.seasonTrainingAccumulator;
  const start = akku && akku.seasonId === gameState.season?.id ? akku.startAttribute : undefined;
  const jetzt = attributeFuerDeckel(player);
  if (!start || !jetzt) return 0;
  let summe = 0;
  for (const a of PROGRESSION_ATTRIBUTE_ORDER) summe += (jetzt[a] as number) - (start[a] ?? (jetzt[a] as number));
  return r3(summe);
}
