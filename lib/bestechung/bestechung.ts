/**
 * BESTECHUNG: die reine Rechnung (Regel `bestechung`, Doku `docs/regeln/bestechung.md`). Wer besticht, wann, fuer wie viel, mit welchem Ausgang.
 *
 * Rein und deterministisch: kein Spielstand, keine Prozessvariable, kein Motor-Zufall. Gleiche Eingabe, gleiches Ergebnis (gezeigt = gebucht).
 * Geld, Karten, Sperre und Wirkung im Bild bauen spaetere Schritte; hier wird nichts gebucht.
 *
 * ALLE ZAHLEN SIND UNGEMESSENE VORSCHLAEGE aus dem von Chris freigegebenen Konzept vom 30.12.
 */
import { DIRTY_SPORT_DISZIPLINEN } from "@/lib/resolve/dirty-sport";
import { schiriWurf, type SchiriCharakter } from "@/lib/resolve/schiri-kern";

export const BESTECHUNG = {
  /** Kandidat ist, wer "Betruegerisch" ist oder hoechstens so fair. */
  fairnessBis: 35,
  /** Je Team und Spieltag, nach einer Niederlage bzw. sonst (im Mittel 8 %). */
  chanceNachNiederlage: 0.09,
  chanceSonst: 0.07,
  maxJeSaison: 2,
  /** Preis: Anteil des Jahresgehalts in C, mit Unter- und Obergrenze. */
  preisAnteil: 0.2,
  preisMinC: 0.3,
  preisMaxC: 3,
  /** Hat die Disziplin Unterbrechungen, faellt so oft die Bestechung erst im Spiel (ueber alle Disziplinen rund ein Drittel). */
  imSpielAnteil: 0.75,
  /** Im Spiel sehen alle zu: so oft fliegt ein angenommener Beutel dort sofort auf. */
  imSpielGesehen: 0.15,
  /** Gewirkt, aber einen Spieltag spaeter kommt es heraus. */
  spaeterAuffliegen: 0.15,
  /** Der Schiri nimmt nicht und meldet es: unbestechlich bzw. nur wenig bestechlich (unter `wenigBis`). */
  meldetUnbestechlich: 0.5,
  meldetWenig: 0.15,
  wenigBis: 0.5,
  /** Mittleres Schiri-Gewicht (0,2 + Bestechlichkeit) ueber den Schiri-Pool: kaeufliche Schiris locken, im Mittel bleibt die Chance gleich. */
  schiriGewichtMittel: 0.41,
} as const;

/** Disziplinen mit Schiri oder Jury im Bild. */
export const BESTECHUNG_DISZIPLINEN: ReadonlySet<string> = new Set(["tdm", "time-trial", ...DIRTY_SPORT_DISZIPLINEN]);
/** Disziplinen mit Unterbrechungen: nur dort kann mitten im Spiel bestochen werden. */
export const BESTECHUNG_MIT_UNTERBRECHUNG: ReadonlySet<string> = new Set(["basketball", "football", "hockey", "speed-schach", "climbing"]);
/** Climbing (Mauersturm): Schiris stehen erst ab so vielen je Team auf den Burgen. */
export const CLIMBING_SCHIRI_AB_TEAMGROESSE = 3;

export type BestechungsSpieler = {
  id: string;
  /** Fairness und Ehrgeiz 1 bis 100 (`persoenlichkeitVon`). */
  fairness: number;
  ehrgeiz: number;
  /** Eigenschaft "Cheater". */
  betruegerisch: boolean;
  /** Jahresgehalt in C. */
  gehaltC: number;
  /** Was die frueheren Antworten des Managers mit der Neigung gemacht haben (1 = nichts). */
  neigung?: number;
};

export type BestechungsGelegenheit = {
  disziplinId: string;
  schiri: Pick<SchiriCharakter, "id" | "bestechlichkeit">;
  /** Die aufgestellten Spieler des Teams in dieser Disziplin. */
  spieler: readonly BestechungsSpieler[];
  /** Das Team ist in diesem Duell Aussenseiter. */
  aussenseiter?: boolean;
};

export type BestechungsAusgang = "wirkt" | "geld-weg" | "auffliegt";

export type Bestechungsfall = {
  spielerId: string;
  disziplinId: string;
  schiriId: string;
  zeitpunkt: "vorher" | "im-spiel";
  /** Preis in Hundertstel C (wie die Kartenstrafen). */
  preisCent: number;
  ausgang: BestechungsAusgang;
  /** Gewirkt, fliegt aber erst am naechsten Spieltag auf. */
  spaeterAufgeflogen: boolean;
};

export function istBestechungsKandidat(s: Pick<BestechungsSpieler, "fairness" | "betruegerisch">): boolean {
  return s.betruegerisch || s.fairness <= BESTECHUNG.fairnessBis;
}

export function bestechungsPreisCent(gehaltC: number): number {
  const c = Math.max(BESTECHUNG.preisMinC, Math.min(BESTECHUNG.preisMaxC, (Number.isFinite(gehaltC) ? gehaltC : 0) * BESTECHUNG.preisAnteil));
  return Math.round(c * 100);
}

export type BestechungsEingabe = {
  /** Je Spielstand stabil. */
  saat: string;
  teamId: string;
  seasonId: string;
  matchdayId: string;
  /** Faelle dieses Teams in dieser Saison. */
  bisherInSaison: number;
  zuletztVerloren: boolean;
  /** Teilnehmer je Team (fuer die Burg-Regel im Climbing). */
  teamGroesse?: (disziplinId: string) => number;
  gelegenheiten: readonly BestechungsGelegenheit[];
};

/** Hoechstens ein Fall je Team und Spieltag, sonst `null`. */
export function rechneBestechung(e: BestechungsEingabe): Bestechungsfall | null {
  if (e.bisherInSaison >= BESTECHUNG.maxJeSaison) return null;
  const wurf = (was: string) => schiriWurf(e.saat, `bestechung|${e.teamId}|${e.seasonId}|${e.matchdayId}|${was}`);

  const moeglich = e.gelegenheiten
    .filter((g) => BESTECHUNG_DISZIPLINEN.has(g.disziplinId))
    .filter((g) => g.disziplinId !== "climbing" || !e.teamGroesse || e.teamGroesse(g.disziplinId) >= CLIMBING_SCHIRI_AB_TEAMGROESSE)
    .flatMap((g) => g.spieler.filter(istBestechungsKandidat).map((s) => ({ g, s })));
  if (!moeglich.length) return null;

  const neigung = (s: BestechungsSpieler) => Math.max(0, s.neigung ?? 1);
  const lockung = (m: (typeof moeglich)[number]) => neigung(m.s) * (0.2 + m.g.schiri.bestechlichkeit);
  const mittlereLockung = moeglich.reduce((sum, m) => sum + lockung(m), 0) / moeglich.length / BESTECHUNG.schiriGewichtMittel;
  if (wurf("ob") >= (e.zuletztVerloren ? BESTECHUNG.chanceNachNiederlage : BESTECHUNG.chanceSonst) * mittlereLockung) return null;

  // Wer und wo: Ehrgeizige, Aussenseiter und kaeufliche Schiris zuerst.
  const gewichte = moeglich.map((m) => lockung(m) * (1 + Math.max(0, m.s.ehrgeiz - 50) / 50) * (m.g.aussenseiter ? 1.5 : 1));
  let rest = wurf("wer") * gewichte.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < moeglich.length - 1 && rest >= gewichte[i]!) rest -= gewichte[i++]!;
  const { g, s } = moeglich[i]!;

  const zeitpunkt = BESTECHUNG_MIT_UNTERBRECHUNG.has(g.disziplinId) && wurf("wann") < BESTECHUNG.imSpielAnteil ? "im-spiel" : "vorher";
  const b = g.schiri.bestechlichkeit;
  let ausgang: BestechungsAusgang;
  let spaeter = false;
  if (wurf("nimmt") < b) {
    if (zeitpunkt === "im-spiel" && wurf("gesehen") < BESTECHUNG.imSpielGesehen) ausgang = "auffliegt";
    else {
      ausgang = "wirkt";
      spaeter = wurf("spaeter") < BESTECHUNG.spaeterAuffliegen;
    }
  } else {
    const meldet = b <= 0 ? BESTECHUNG.meldetUnbestechlich : b < BESTECHUNG.wenigBis ? BESTECHUNG.meldetWenig : 0;
    ausgang = wurf("meldet") < meldet ? "auffliegt" : "geld-weg";
  }

  return {
    spielerId: s.id,
    disziplinId: g.disziplinId,
    schiriId: g.schiri.id,
    zeitpunkt,
    preisCent: bestechungsPreisCent(s.gehaltC),
    ausgang,
    spaeterAufgeflogen: spaeter,
  };
}
