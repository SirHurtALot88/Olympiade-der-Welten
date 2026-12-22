/**
 * KAEUFER_EINSTIEG (Stempel `kaeuferEinstieg`, Doku `docs/regeln/kaeufer-einstieg.md`): ein KI-Klub steigt etwa zum Richtpreis ein und geht nur in der Verhandlung nach oben.
 *
 * Seine Grenze ueber dem Richtpreis wird weich gebremst: aus dem Ueberschuss u (Grenze / Richtpreis - 1) wird k x ln(1 + u / k). Kleine Aufschlaege bleiben fast ganz, grosse
 * werden immer staerker gedaempft, eine feste Obergrenze gibt es nicht. k ist groesser, wenn er den Spieler dringend braucht (eines seiner ersten Ziele).
 * Stars (Marktwert-Stufe ab `starStufe`) bleiben unveraendert; bei Konkurrenz ruft der Aufrufer diese Funktion gar nicht. Rein.
 */
import type { KiGebot } from "@/lib/data/olyDataTypes";
import { KB_EIFER_ALLEIN, kbGebot } from "@/lib/ai/kaeufer-gebot-kern";

export const EINSTIEG = {
  bremseNormal: 0.6,
  bremseDringend: 1.5,
  /** So viele seiner ersten Ziele gelten als dringend. */
  dringendBis: 2,
  starStufe: 7,
} as const;

/** `grenze` mit weich gebremstem Anteil ueber dem Richtpreis; an oder unter dem Richtpreis unveraendert. */
export function weicheBremse(grenze: number, richtpreis: number, k: number): number {
  if (!(richtpreis > 0) || !(grenze > richtpreis) || !(k > 0)) return grenze;
  const ueber = grenze / richtpreis - 1;
  return Math.round(richtpreis * (1 + k * Math.log(1 + ueber / k)) * 100) / 100;
}

/** Das Gebot eines Klubs ohne Konkurrenz: Eroeffnung nah am Richtpreis (auch kein „klar ueber Marktwert“ mehr), Grenze gebremst. Stars bleiben wie sie sind. */
export function einstiegsGebot(gebot: KiGebot, lage: { rang: number; stufe: number | null | undefined; wissensgrad: number }): KiGebot {
  if ((lage.stufe ?? 0) >= EINSTIEG.starStufe) return gebot;
  const k = lage.rang >= 0 && lage.rang < EINSTIEG.dringendBis ? EINSTIEG.bremseDringend : EINSTIEG.bremseNormal;
  const grenze = Math.max(gebot.richtpreis, weicheBremse(gebot.zahlungsbereitschaft, gebot.richtpreis, k));
  const betrag = Math.min(gebot.betrag, kbGebot(gebot.richtpreis, grenze, KB_EIFER_ALLEIN, lage.wissensgrad));
  const { ueberWert: _weg, lernGrenze, ...rest } = gebot;
  // Der tiefe Einstieg darf nicht am Abstand scheitern: bis zu seiner Grenze nennt der Verkaeufer die Forderung, statt abzubrechen (`lernGrenze`, siehe angebot-vorgang.ts).
  const lern = Math.max(grenze, lernGrenze != null ? weicheBremse(lernGrenze, gebot.richtpreis, k) : 0);
  return { ...rest, betrag, zahlungsbereitschaft: grenze, lernGrenze: lern };
}

/** NORMALPREIS: im letzten Vertragsjahr zahlt ein Klub kaum mehr als die Vertragslage hergibt, der Spieler kaeme ja bald abloesefrei. */
export const LETZTES_JAHR = { aufschlagDringend: 0.15, bremse: 0.01 } as const;

/** Grenze, Gebot und Nachlegen eines Klubs bei auslaufendem Vertrag: an den Grundpreis herangebremst, mit kleinem Aufschlag nur bei Dringlichkeit oder Konkurrenz. */
export function letztesJahrGebot(gebot: KiGebot, lage: { grundpreis: number; dringend: boolean }): KiGebot {
  const marke = lage.grundpreis * (lage.dringend ? 1 + LETZTES_JAHR.aufschlagDringend : 1);
  if (!(marke > 0)) return gebot;
  const grenze = weicheBremse(gebot.zahlungsbereitschaft, marke, LETZTES_JAHR.bremse);
  const { ueberWert: _weg, lernGrenze, ...rest } = gebot;
  return { ...rest, betrag: Math.min(gebot.betrag, grenze), zahlungsbereitschaft: grenze, lernGrenze: Math.max(grenze, weicheBremse(lernGrenze ?? grenze, marke, LETZTES_JAHR.bremse)) };
}
