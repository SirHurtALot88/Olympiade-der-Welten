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
import { entwicklungAlterStufeFuer, entwicklungNeuFuer } from "@/lib/resolve/entwicklung-regel";
import { attributSkalaFaktorFuer } from "@/lib/resolve/attribut-skala";
import { saisonZuwachsDeckelFuer } from "@/lib/resolve/saison-zuwachs-deckel";
import { abbauBremseFuer } from "@/lib/resolve/abbau-bremse";
import { wachstumsZielFuer } from "@/lib/resolve/wachstums-bremse";
import { kurvenFaktor } from "@/lib/training/wachstums-kurve";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";
import { entwicklungsParameterFuer } from "@/lib/training/entwicklung-neu";
import { alterSaisonFuer, deckelNachAlterFuer } from "@/lib/training/entwicklung-alter-tag";

/** "neu7": Platzhalter fuer "kein Deckel" (Summe und Attribute sind praktisch nie so hoch). */
const KEIN_DECKEL_NEU7 = 9999;
import { ALTERSABBAU_BODEN, bremseFaktorNeu7, istNeu7Plus } from "@/lib/training/entwicklung-alter";

/** "neu8": weicher Boden fuer Spieler im Abbau, die Minus-Bremse beginnt bei 60 und faellt erst bei 120 auf 0 (statt hart -21 bis -35); der Abbau selbst ist schon weich gedeckelt (`altersAbbauSaisonNetto`). */
const MINUS_BREMSE_ABBAU_NEU8 = { saisonMinusStart: 60, saisonMinusMax: 120 } as const;
/** Stempel `abbauBremse` (Chris, 26.12.: "Hoechstens etwa 5 je Attribut"): dieselbe weiche Bremse, halb so weit (Summe der zwoelf Attribute). */
const MINUS_BREMSE_ABBAU_SANFT = { saisonMinusStart: 30, saisonMinusMax: 60 } as const;
/** Derselbe Stempel, zusaetzlich je einzelnem Attribut (26.12.): weiche Bremse ab 5, bei 10 Netto-Minus je Saison kommt nichts mehr dazu. Was entfaellt, wird nicht umverteilt. */
const MINUS_BREMSE_JE_ATTRIBUT = { saisonMinusStart: 5, saisonMinusMax: 10, saisonMinusExponent: 2 } as const;

/** Die Grenzen der Minus-Bremse fuer Spieler im Abbau ("neu8") an diesem Spieltag, in Punkten der alten Attribut-Skala. */
function minusBremseAbbauFuer(gameState: GameState, spieltagId?: string | null) {
  return abbauBremseFuer(gameState, spieltagId ?? null) === "neu" ? MINUS_BREMSE_ABBAU_SANFT : MINUS_BREMSE_ABBAU_NEU8;
}

/**
 * Dieselbe Bremse in EINEM Schritt, fuer die Welt ohne Kader (Saisonabschluss statt Spieltagen): aus dem ungebremsten Netto-Minus der Saison wird das
 * gebremste. Entspricht dem Grenzfall vieler kleiner Spieltage mit `saisonMinusBremsFaktor` (Exponent 2). Mit der alten Grenze (Stempel "alt")
 * bleibt das Minus unveraendert, wie bisher.
 */
export function gebremstesSaisonMinusWelt(gameState: GameState, minus: number): number {
  if (abbauBremseFuer(gameState) !== "neu") return minus;
  return weichesMinus(minus, MINUS_BREMSE_ABBAU_SANFT, attributSkalaFaktorFuer(gameState));
}

/** Wie `gebremstesSaisonMinusWelt`, aber fuer EIN Attribut. */
export function gebremstesAttributMinusWelt(gameState: GameState, minus: number): number {
  if (abbauBremseFuer(gameState) !== "neu") return minus;
  return weichesMinus(minus, MINUS_BREMSE_JE_ATTRIBUT, attributSkalaFaktorFuer(gameState));
}

function weichesMinus(minus: number, grenzen: { saisonMinusStart: number; saisonMinusMax: number }, skala: number): number {
  const start = grenzen.saisonMinusStart * skala;
  const spanne = grenzen.saisonMinusMax * skala - start;
  return minus <= start ? minus : start + spanne * Math.tanh((minus - start) / spanne);
}

/**
 * Hoechstes Netto einer Saison, je Attribut und als Summe der zwoelf Attribute (Chris, 13.12.): 30 bei den Stempeln "neu", "neu2", "neu3".
 * Seit "neu4" (13.12., Korridor) haengt die Hoehe am Stempel: `saisonZuwachsMaxFuer(gameState)` (20, nur noch Sicherung).
 */
export const SAISON_ZUWACHS_MAX = 30;

/** Der Saison-Deckel DIESER Saison (aus den Entwicklungsparametern des Stempels). */
export function saisonZuwachsMaxFuer(gameState: GameState, player?: Pick<Player, "id"> & Partial<Player>): number | null {
  // "neu7": kein harter Deckel mehr, nur die weiche Bremse (`bremseFaktorNeu7`); die Anzeige nennt dann keine Zahl.
  if (player && deckelNachAlterFuer(gameState, player.id) != null && istNeu7Plus(entwicklungAlterStufeFuer(gameState))) return null;
  // "neu6": der Deckel haengt am Alter des Spielers (40 / 30 / 20); ohne Spieler oder Lebenslauf gilt der Wert der Liga.
  const nachAlter = player ? deckelNachAlterFuer(gameState, player.id) : null;
  return nachAlter ?? entwicklungsParameterFuer(gameState).saisonZuwachsMax;
}

type Werte = Partial<Record<PlayerGeneratorAttributeName, number>>;

export type SaisonRest = {
  /** Was die Summe der zwoelf Attribute in dieser Saison noch zulegen darf (kann 0 sein, nie negativ). */
  summe: number;
  /** Je Attribut dasselbe. */
  jeAttribut: Werte;
  /** Weiche Bremse (nur "neu4", 0..1): Faktor auf die Zuwaechse des Tages, der gegen den Deckel auf 0 faellt; 1 = keine Bremse. */
  faktor: number;
  /** Weiche Bremse nach unten (nur "neu5", 0..1): Faktor auf Abbau und negative Leistung des Tages, der gegen `saisonMinusMax` auf 0 faellt; fehlt/1 = keine Bremse. */
  minusFaktor?: number;
  /** Dieselbe Bremse je Attribut (nur Stempel `abbauBremse` "neu" im Abbau); es gilt der kleinere Faktor aus beiden. */
  minusFaktorJeAttribut?: Werte;
  /** Wachstumsbremse: die Abflachung je Attribut verschiebt nur noch, welche Attribute wachsen. */
  nurVerteilen?: boolean;
};

/** Bremsfaktor aus dem bisherigen Netto der Saison; 1 bis zum Start, danach 1 - x^Exponent, am Deckel 0. */
export function saisonBremsFaktor(netto: number, p: { saisonZuwachsMax: number; saisonTaperStart: number; saisonTaperExponent: number }): number {
  if (p.saisonTaperStart >= p.saisonZuwachsMax || netto <= p.saisonTaperStart) return 1;
  const x = Math.min(1, (netto - p.saisonTaperStart) / (p.saisonZuwachsMax - p.saisonTaperStart));
  return Math.max(0, 1 - Math.pow(x, p.saisonTaperExponent));
}

/** Bremsfaktor nach unten aus dem bisherigen Netto der Saison (negativ = Minus); 1 bis zum Start, danach 1 - x^Exponent, bei `saisonMinusMax` 0. */
export function saisonMinusBremsFaktor(netto: number, p: { saisonMinusStart: number; saisonMinusMax: number; saisonMinusExponent: number }): number {
  const minus = -netto;
  if (p.saisonMinusStart >= p.saisonMinusMax || minus <= p.saisonMinusStart) return 1;
  const x = Math.min(1, (minus - p.saisonMinusStart) / (p.saisonMinusMax - p.saisonMinusStart));
  return Math.max(0, 1 - Math.pow(x, p.saisonMinusExponent));
}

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
  /** Trainingshaerte des Tages (Stempel `trainingsHaerte`): verschiebt Zielhoehe und Tempo der Wachstumskurve. */
  haerte?: { modus: "leicht" | "mittel" | "hart"; muede: boolean };
}): SaisonRest | null {
  const { gameState, player } = input;
  if (!entwicklungNeuFuer(gameState)) return null;
  if (saisonZuwachsDeckelFuer(gameState, input.spieltagId ?? null) !== "neu") return null;
  const jetzt = attributeFuerDeckel(player);
  if (!jetzt) return null;
  const akku = player.seasonTrainingAccumulator;
  const gebuchterStart = akku && akku.seasonId === gameState.season?.id ? akku.startAttribute : undefined;
  const start = input.saisonStart ?? gebuchterStart ?? jetzt;
  const ligaParameter = entwicklungsParameterFuer(gameState);
  // "neu6" (Alter): Saison-Deckel nach Alter, weiche Bremse bei 60 % davon; wer im Abbau steht, hat einen eigenen Boden (-35) und seine Minus-Bremse
  // beginnt erst bei 60 % davon. Ohne Lebenslauf bleibt alles wie "neu5".
  const alter = alterSaisonFuer(gameState, player as Player);
  const stufe = entwicklungAlterStufeFuer(gameState);
  const neu7 = alter != null && istNeu7Plus(stufe);
  // ATTRIBUT-SKALA (21.12.): die festen Grenzen in Netto-Punkten wachsen mit dem Streckungsfaktor (1 bei alter Skala, dann bit-gleich).
  const skala = attributSkalaFaktorFuer(gameState);
  const parameter = neu7
    ? {
        // "neu7": kein harter Deckel (die Summe darf beliebig hoch, je Attribut nur die Obergrenze des Spielers), die weiche Bremse steht unten bei `faktor`.
        ...ligaParameter,
        saisonZuwachsMax: KEIN_DECKEL_NEU7,
        saisonTaperStart: KEIN_DECKEL_NEU7,
        ...(alter.imAbbau
          ? stufe === "neu8"
            ? {
                saisonMinusStart: minusBremseAbbauFuer(gameState, input.spieltagId).saisonMinusStart * skala,
                saisonMinusMax: minusBremseAbbauFuer(gameState, input.spieltagId).saisonMinusMax * skala,
              }
            : { saisonMinusStart: Math.round(-ALTERSABBAU_BODEN * 0.6) * skala, saisonMinusMax: -ALTERSABBAU_BODEN * skala }
          : {}),
      }
    : alter
    ? {
        ...ligaParameter,
        saisonZuwachsMax: alter.deckel,
        saisonTaperStart: Math.round(alter.deckel * 0.6),
        ...(alter.imAbbau ? { saisonMinusStart: Math.round(-ALTERSABBAU_BODEN * 0.6) * skala, saisonMinusMax: -ALTERSABBAU_BODEN * skala } : {}),
      }
    : ligaParameter;
  const max = parameter.saisonZuwachsMax;
  const jeAttribut: Werte = {};
  const jeAttributBremse =
    neu7 && alter.imAbbau && stufe === "neu8" && abbauBremseFuer(gameState, input.spieltagId ?? null) === "neu"
      ? {
          saisonMinusStart: MINUS_BREMSE_JE_ATTRIBUT.saisonMinusStart * skala,
          saisonMinusMax: MINUS_BREMSE_JE_ATTRIBUT.saisonMinusMax * skala,
          saisonMinusExponent: MINUS_BREMSE_JE_ATTRIBUT.saisonMinusExponent,
        }
      : null;
  const minusFaktorJeAttribut: Werte = {};
  let bisher = 0;
  for (const a of PROGRESSION_ATTRIBUTE_ORDER) {
    const delta = (jetzt[a] as number) - (start[a] ?? (jetzt[a] as number));
    bisher += delta;
    jeAttribut[a] = r3(Math.max(0, max - delta));
    if (jeAttributBremse) minusFaktorJeAttribut[a] = r3(saisonMinusBremsFaktor(delta, jeAttributBremse));
  }
  // Wachstumsbremse (22.12.): mit Stempel bremst die Wachstumskurve statt der neu8-Bremse.
  const ziel = neu7 && alter ? wachstumsZielFuer(gameState, { playerId: (player as Player).id, alter: alter.alter, saisonStart: start, haerte: input.haerte }, input.spieltagId ?? null) : undefined;
  const faktor = ziel != null ? kurvenFaktor(bisher / skala, ziel) : neu7 && alter ? bremseFaktorNeu7(bisher / skala, alter.alter, stufe === "neu8" ? "neu8" : "neu7") : saisonBremsFaktor(bisher, parameter);
  return { summe: r3(Math.max(0, max - bisher)), jeAttribut, faktor: r3(faktor), nurVerteilen: ziel != null, minusFaktor: r3(saisonMinusBremsFaktor(bisher, parameter)), ...(jeAttributBremse ? { minusFaktorJeAttribut } : {}) };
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
  const bremse = rest.faktor ?? 1;
  for (const [a, w0] of Object.entries(zuwachs) as Array<[PlayerGeneratorAttributeName, number]>) {
    // Die Wachstumskurve darf auch ueber 1 liegen (Aufholen); alle anderen Bremsen bleiben <= 1.
    const w = bremse !== 1 ? r3(w0 * bremse) : w0;
    if (w !== w0) geaendert = true;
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
